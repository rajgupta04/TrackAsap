import api from '../lib/api';

// The capture worklet sends 512 samples at 16 kHz, or 32 ms per packet.
const ECHO_TAIL_MS = 220;
const INTERRUPT_FRAMES = 9;

export const cleanCaption = text => text.replace(/\[(cheerful|laughs?|excited|whisper(?:ing)?|chuckles?|sighs?)\]/gi, ' ').replace(/\s+/g, ' ').trim();
export const newTelemetry = () => ({
  state: 'idle',
  provider: null,
  amplitude: 0,
  bands: {
    low: 0,
    mid: 0,
    high: 0
  },
  speakingDurationMs: 0,
  interruptionsCount: 0,
  turnLatencyMs: 0
});

function wav(frames) {
  const size = frames.reduce((sum, frame) => sum + frame.byteLength, 0);
  const head = new ArrayBuffer(44),
    view = new DataView(head);

  function label(offset, str) {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  }
  label(0, 'RIFF');
  view.setUint32(4, size + 36, true);
  label(8, 'WAVE');
  label(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  label(36, 'data');
  view.setUint32(40, size, true);
  return new Blob([head, ...frames], {
    type: 'audio/wav'
  });
}

export class BunnyVoice {
  constructor(id, telemetry, update, onTurn) {
    this.path = '/interview/session/' + id + '/';
    this.t = telemetry;
    this.update = update;
    this.onTurn = onTurn;
    this.life = new AbortController();
    this.sources = new Set();
    this.pending = Promise.resolve();
    this.userText = '';
    this.aiText = '';
    this.turns = 0;
    this.sequence = 0;
    this.allowVoiceInterruptions = false;
    this.resumeMicAt = 0;
    this.resetInput();
  }
  resetInput() {
    this.frames = [];
    this.pre = [];
    this.recording = false;
    this.voicedRun = 0;
    this.bargeFrames = [];
  }
  setVoiceInterruptions(enabled) {
    this.allowVoiceInterruptions = enabled;
    this.bargeFrames = [];
  }
  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.holding = false;
      this.finishInput();
      this.resetInput();
      this.stopRecognition();
      if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
    }
    this.stream?.getAudioTracks().forEach(track => { track.enabled = !muted; });
  }
  status(state, provider = this.t.provider) {
    if (this.closed) return;
    if (state === this.t.state && provider === this.t.provider) return;
    if (state === 'speaking' && this.t.state !== 'speaking') {
      // Live can answer before the local silence timer fires.
      this.resetInput();
      this.stopRecognition();
    }
    Object.assign(this.t, {
      state,
      provider
    });
    this.update({
      state,
      provider
    });
  }
  post(name, data, options = {}) {
    return api.post(this.path + name, data, {
      signal: this.life.signal,
      ...options
    });
  }
  async start(opening) {
    this.opening = opening;
    this.ctx = new AudioContext();
    let resumeTimer;
    try {
      await Promise.race([
        this.ctx.resume(),
        new Promise((_, reject) => { resumeTimer = setTimeout(() => reject(Error('AudioContext blocked')), 1500); }),
      ]);
    } finally {
      clearTimeout(resumeTimer);
    }
    if (this.ctx.state !== 'running') throw Error('AudioContext suspended');
    if (this.closed) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });
    if (this.closed) {
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    this.stream = stream;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.connect(this.ctx.destination);
    this.analyse();
    // A stalled worklet load must release the mic and leave typed input available.
    await Promise.race([this.ctx.audioWorklet.addModule('/audio/bunny-capture.js'),
      new Promise((_,reject)=>{this.workletTimeout=setTimeout(()=>reject(Error('AudioWorklet timeout')),10000);})
    ]).finally(()=>clearTimeout(this.workletTimeout));
    if (this.closed) return;
    this.mic = this.ctx.createMediaStreamSource(stream);
    this.capture = new AudioWorkletNode(this.ctx, 'bunny-capture', {
      numberOfOutputs: 0
    });
    this.capture.port.onmessage = ({
      data
    }) => this.frame(data);
    this.mic.connect(this.capture);
    await this.startQuestion(opening);
  }
  async startQuestion(opening) {
    // Reuse the capture stream when the timed introduction hands off to Live.
    this.opening = opening;
    this.hasPlayed = false;
    this.resetInput();
    this.status('thinking', null);
    this.update({ caption: opening });
    const seq = this.sequence;
    let token;
    try {
      token = (await this.post('live-token', {})).data;
    } catch {
      /* Backup below. */ }
    if (this.closed || seq !== this.sequence) return;
    if (token?.provider === 'gemini_live') this.connectLive(token);
    else this.backup();
  }
  analyse() {
    const time = new Uint8Array(this.analyser.fftSize),
      freq = new Uint8Array(this.analyser.frequencyBinCount);
    const bin = hz => Math.max(1, Math.round(hz * this.analyser.fftSize / this.ctx.sampleRate));
    const average = (low, high) => {
      const from = bin(low),
        to = bin(high);
      let sum = 0;
      for (let i = from; i < to; i++) sum += freq[i];
      return sum / ((to - from) * 255);
    };
    const tick = () => {
      this.analyser.getByteTimeDomainData(time);
      this.analyser.getByteFrequencyData(freq);
      let sum = 0;
      for (const v of time) sum += ((v - 128) / 128) ** 2;
      this.t.amplitude += .4 * (Math.min(1, Math.sqrt(sum / time.length) * 5) - this.t.amplitude);
      Object.assign(this.t.bands, {
        low: average(90, 500),
        mid: average(500, 2000),
        high: average(2000, 4800)
      });
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }
  connectLive({
    model,
    token
  }) {
    const ws = this.ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(token));
    ws.binaryType = 'arraybuffer';
    this.timer = setTimeout(() => ws.close(), 6000);
    ws.onopen = () => ws.send(JSON.stringify({
      setup: {
        model
      }
    }));
    ws.onmessage = ({
      data
    }) => {
      if (this.closed || this.ws !== ws) return;
      try {
        const event = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data));
        if (event.setupComplete) {
          clearTimeout(this.timer);
          this.status('listening', 'gemini_live');
          ws.send(JSON.stringify({
            realtimeInput: {
              text: 'Say the following interview question verbatim and wait for the candidate: ' + this.opening
            }
          }));
        }
        const c = event.serverContent;
        if (!c) return;
        if (c.interrupted) {
          this.liveGenerating = false;
          if (this.t.state === 'speaking' && this.allowVoiceInterruptions) this.interrupt();
          else if (!this.sources.size && this.t.state === 'speaking') this.afterSpeech();
          this.skipOutput = false;
          this.flushLive();
        }
        this.userText += c.inputTranscription?.text || '';
        if (!this.skipOutput) this.aiText += c.outputTranscription?.text || '';
        if (c.inputTranscription || c.outputTranscription) this.update({
          caption: cleanCaption(this.aiText || this.userText)
        });
        if (!this.skipOutput)
          for (const part of c.modelTurn?.parts || []) {
            if (!part.inlineData?.mimeType?.startsWith('audio/pcm')) continue;
            const raw = Uint8Array.from(atob(part.inlineData.data), ch => ch.charCodeAt(0));
            const pcm = new Int16Array(raw.buffer),
              buffer = this.ctx.createBuffer(1, pcm.length, 24000);
            const channel = buffer.getChannelData(0);
            for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
            this.liveGenerating = true;
            this.play(buffer);
          }
        if (c.turnComplete || c.generationComplete) {
          this.liveGenerating = false;
          if (!this.sources.size && this.t.state === 'speaking') this.afterSpeech();
        }
        if (c.turnComplete) {
          this.flushLive();
          this.skipOutput = false;
          if (!this.sources.size && this.t.state !== 'reacting') this.status('listening');
        }
      } catch {
        ws.close();
      }
    };
    ws.onerror = () => ws.close();
    ws.onclose = () => {
      if (!this.closed) {
        this.flushLive();
        this.liveGenerating = false;
        this.ws = null;
        this.backup();
      }
    };
  }
  flushLive() {
    for (const [speaker, raw] of [
        ['user', this.userText],
        ['ai', this.aiText]
      ]) {
      const text = cleanCaption(raw);
      if (!text) continue;
      if (speaker === 'ai' && this.opening === text) {
        this.opening = '';
        continue;
      }
      this.commit(speaker, text);
    }
    this.userText = '';
    this.aiText = '';
  }
  commit(speaker, text, section) {
    const turn = this.onTurn(speaker, text, section);
    this.pending = this.pending.then(() => this.post('transcript', turn)).catch(() => {
      if (!this.closed) this.update({
        notice: 'Transcript sync delayed. End the interview to save local turns.'
      });
    });
  }
  backup() {
    clearTimeout(this.timer);
    if (this.t.state === 'speaking') {
      // The socket can close before the audio already scheduled has drained.
      this.status('speaking', 'groq_expressive');
      if (!this.sources.size) this.afterSpeech();
      return;
    }
    this.status('listening', 'groq_expressive');
    if (this.opening && !this.hasPlayed) {
      this.status('thinking');
      this.say(this.opening, this.sequence);
    }
  }
  play(buffer) {
    if (this.closed) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.analyser);
    this.sources.add(source);
    this.hasPlayed = true;
    this.status('speaking');
    this.measureLatency();
    const start = Math.max(this.ctx.currentTime, this.playAt || 0);
    source.onended = () => {
      this.sources.delete(source);
      source.disconnect();
      if (!this.sources.size && !this.liveGenerating && this.t.state === 'speaking') this.afterSpeech();
    };
    source.start(start);
    this.playAt = start + buffer.duration;
  }
  afterSpeech() {
    this.resetInput();
    this.resumeMicAt = performance.now() + ECHO_TAIL_MS;
    this.status('reacting');
    clearTimeout(this.reaction);
    this.reaction = setTimeout(() => {
      if (this.t.state === 'reacting') this.status('listening');
    }, ECHO_TAIL_MS);
  }
  measureLatency() {
    if (this.lastEnd) {
      this.t.turnLatencyMs += (performance.now() - this.lastEnd - this.t.turnLatencyMs) / ++this.turns;
      this.lastEnd = 0;
    }
  }
  flushAudio() {
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.sources.clear();
    this.playAt = 0;
    if (this.utterance) {
      this.utterance.onend = this.utterance.onerror = null;
      window.speechSynthesis.cancel();
      this.utterance = null;
    }
  }
  interrupt() {
    if (this.t.state === 'speaking') {
      this.t.interruptionsCount++;
      this.skipOutput = !!this.ws;
    }
    this.sequence++;
    this.liveGenerating = false;
    this.bargeFrames = [];
    this.stopRecognition();
    this.interruptedAt = performance.now();
    this.request?.abort();
    this.flushAudio();
    this.status('interrupted');
  }
  beginHold() {
    if (this.closed || this.muted || this.holding) return;
    this.interrupt();
    this.holding = true;
    this.resumeMicAt = 0;
  }
  endHold() {
    if (!this.holding) return;
    this.holding = false;
    if (this.recording) this.finishInput();
    else this.status('listening');
  }
  sendLiveFrame(frame) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({
      realtimeInput: {
        audio: {
          mimeType: 'audio/pcm;rate=16000',
          data: btoa(String.fromCharCode(...new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength)))
        }
      }
    }));
  }
  frame(frame) {
    if (this.closed || this.transitioning || this.muted || !this.t.provider || this.recognition) return;
    const live = this.t.provider === 'gemini_live';
    const playing = this.t.state === 'speaking';
    // Gate input BEFORE both the Live socket and local speech detection.
    // Browser speech synthesis bypasses our Web Audio analyser entirely.
    if (!this.holding && performance.now() < this.resumeMicAt) return;
    if (!this.holding && playing && !this.allowVoiceInterruptions) return;
    if (!this.holding && !live && this.t.state === 'thinking') return;

    let sum = 0;
    for (const n of frame) sum += (n / 32768) ** 2;
    const rms = Math.sqrt(sum / frame.length);
    if (playing && !this.holding) {
      // Headphones only. Keep the start of a deliberate interruption, but
      // never forward isolated clicks or short bursts to the server's VAD.
      if (rms < .035) {
        this.bargeFrames = [];
        return;
      }
      this.bargeFrames.push(frame);
      if (this.bargeFrames.length < INTERRUPT_FRAMES) return;
      const onset = this.bargeFrames;
      this.interrupt();
      this.recording = true;
      this.lastVoice = performance.now();
      for (const packet of onset) {
        if (live) this.sendLiveFrame(packet);
        else this.frames.push(packet);
        this.t.speakingDurationMs += packet.length / 16;
      }
      return;
    }
    if (live) this.sendLiveFrame(frame);
    const voiced = rms > .022;
    this.voicedRun = voiced ? this.voicedRun + 1 : 0;
    if (this.holding || (voiced && (this.recording || this.voicedRun >= 3))) {
      if (!this.recording) {
        this.recording = true;
        if (!live) this.frames = this.pre;
        if (!this.holding) this.t.speakingDurationMs += (this.voicedRun - 1) * frame.length / 16;
        this.pre = [];
        if (this.t.state !== 'interrupted') this.status('listening');
      }
      if (voiced) this.t.speakingDurationMs += frame.length / 16;
      if (this.t.state === 'interrupted' && performance.now() - this.interruptedAt > 170) this.status('listening');
      this.lastVoice = performance.now();
    }
    if (this.recording) {
      if (!live) this.frames.push(frame);
      if (performance.now() - this.lastVoice > 800 || this.frames.length >= 3000) this.finishInput();
    } else {
      this.pre.push(frame);
      if (this.pre.length > 5) this.pre.shift();
    }
  }
  finishInput() {
    if (!this.recording) return;
    this.recording = false;
    this.holding = false;
    this.voicedRun = 0;
    this.lastEnd = this.lastVoice;
    const frames = this.frames;
    this.frames = [];
    this.status('thinking');
    if (!this.ws && frames.length) this.answer(frames);
  }
  async answer(frames, text = '') {
    const seq = ++this.sequence;
    this.request?.abort();
    this.request = new AbortController();
    const options = {
      signal: this.request.signal
    };
    const current = () => !this.closed && seq === this.sequence;
    try {
      if (!text) {
        const form = new FormData();
        form.append('audio', wav(frames), 'answer.wav');
        const {
          data
        } = await this.post('stt', form, {
          ...options,
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }).catch(() => ({
          data: {
            fallback: true
          }
        }));
        if (!current()) return;
        text = data.text?.trim();
        if (!text) {
          this.status('listening');
          this.browserInput();
          return;
        }
      }
      this.commit('user', text);
      this.update({
        caption: text
      });
      this.status('thinking');
      // Let the server see the accepted answer before choosing a follow-up.
      await this.pending;
      if (!current()) return;
      const {
        data
      } = await this.post('next-turn', {
        candidateAnswer: text,
        clientManagedTurns: true
      }, options);
      if (!current()) return;
      if (data.introComplete) {
        this.status('listening');
        return;
      }
      this.commit('ai', data.aiResponse, data.section);
      this.update({
        caption: data.aiResponse
      });
      await this.say(data.speechText || data.aiResponse, seq);
    } catch {
      if (current()) {
        this.status('listening');
        this.update({
          notice: 'Voice request failed. Try again or type your answer.'
        });
      }
    }
  }
  browserInput() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.update({
      notice: Recognition ? 'Backup dictation is ready. Repeat your answer, or type it below.' : 'Transcription unavailable. Type your answer below.'
    });
    if (!Recognition || this.recognition) return;
    const rec = this.recognition = new Recognition();
    rec.lang = 'en-US';
    rec.onresult = e => {
      this.frames = [];
      this.recording = false;
      this.answer([], e.results[0][0].transcript);
    };
    rec.onend = () => {
      this.recognition = null;
    };
    rec.onerror = () => this.update({
      notice: 'Dictation unavailable. Type your answer below.'
    });
    try {
      rec.start();
    } catch {
      this.stopRecognition();
    }
  }
  stopRecognition() {
    if (!this.recognition) return;
    const rec = this.recognition;
    this.recognition = null;
    rec.onresult = rec.onerror = rec.onend = null;
    rec.abort();
  }
  async say(text, seq) {
    const current = () => !this.closed && this.sequence === seq;
    try {
      this.request ??= new AbortController();
      if (!this.ctx) throw Error('No audio context');
      const parts = text.match(/.{1,200}(?:\s|$)|.{1,200}/gs) || [];
      const buffers = [];
      for (const part of parts) {
        const {
          data
        } = await this.post('tts', {
          text: part.trim()
        }, {
          responseType: 'blob',
          signal: this.request.signal
        });
        if (!current()) return;
        if (!data.type.startsWith('audio/')) throw Error();
        const buffer = await this.ctx.decodeAudioData(await data.arrayBuffer());
        if (!current()) return;
        buffers.push(buffer);
      }
      // Start once all chunks are ready, so a later TTS failure cannot
      // cancel the first half and replay the entire question in another voice.
      this.status('speaking', 'groq_expressive');
      for (const buffer of buffers) this.play(buffer);
    } catch {
      if (!current()) return;
      this.flushAudio();
      this.status('speaking', 'browser_fallback');
      if (!window.speechSynthesis) {
        this.status('listening');
        return;
      }
      const u = this.utterance = new SpeechSynthesisUtterance(cleanCaption(text));
      u.lang = 'en-US';
      u.voice = speechSynthesis.getVoices().find(v => v.lang.startsWith('en') && /natural|neural/i.test(v.name)) || null;
      u.onboundary = () => { if(current())this.t.amplitude=.48; };
      u.onstart = () => this.measureLatency();
      u.onend = u.onerror = () => {
        if (current()) this.afterSpeech();
      };
      speechSynthesis.speak(u);
    }
  }
  close() {
    if (this.closed) return;
    if (this.ws) this.flushLive();
    this.t.amplitude = 0;
    this.t.state = 'idle';
    this.t.provider = null;
    this.closed = true;
    clearTimeout(this.workletTimeout);
    clearTimeout(this.reaction);
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
    this.sequence++;
    this.request?.abort();
    this.life.abort();
    this.flushAudio();
    this.ws?.close();
    this.stopRecognition();
    this.capture?.port.close();
    this.capture?.disconnect();
    this.mic?.disconnect();
    this.analyser?.disconnect();
    this.stream?.getTracks().forEach(t => t.stop());
    this.ctx?.close().catch(() => {});
  }
}
