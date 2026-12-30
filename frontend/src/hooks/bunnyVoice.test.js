import {
  afterEach,
  test,
  expect,
  vi
} from 'vitest';
import {
  BunnyVoice,
  newTelemetry
} from './bunnyVoice';
import { flushSpeechQueue } from '../utils/speechUtils';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('speech cleanup from the previous route cannot cancel the opening question', () => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  vi.stubGlobal('speechSynthesis', { cancel });
  const leavePreviousRoute = flushSpeechQueue();
  leavePreviousRoute();
  vi.advanceTimersByTime(500);
  expect(cancel).toHaveBeenCalledOnce();
});
test('VAD commits a turn, playback starts, barge-in stops the scheduled source', () => {
  const t = newTelemetry(),
    voice = new BunnyVoice('id', t, vi.fn(), vi.fn());
  const states = [t.state];
  voice.update = ({
    state
  }) => states.push(state);
  voice.status('listening', 'groq_expressive');
  voice.answer = vi.fn();
  for (let i = 0; i < 4; i++) voice.frame(new Int16Array(512).fill(6200));
  voice.finishInput();
  expect(voice.answer).toHaveBeenCalledOnce();
  const source = {
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    disconnect: vi.fn()
  };
  voice.ctx = {
    createBufferSource: () => source,
    currentTime: 0
  };
  voice.play({
    duration: 1
  });
  voice.interrupt();
  expect(source.stop).toHaveBeenCalledOnce();
  expect(t.interruptionsCount).toBe(1);
  expect(states).toEqual(['idle', 'listening', 'thinking', 'speaking', 'interrupted']);
});

function playback(provider = 'groq_expressive') {
  const voice = new BunnyVoice('id', newTelemetry(), vi.fn(), vi.fn());
  const source = { connect: vi.fn(), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn() };
  voice.ctx = { createBufferSource: () => source, currentTime: 0 };
  voice.answer = vi.fn();
  if (provider === 'gemini_live') voice.ws = { readyState: 1, send: vi.fn() };
  voice.status('listening', provider);
  voice.play({ duration: 3 });
  return { voice, source };
}

const loud = () => new Int16Array(512).fill(6200);

test.each(['groq_expressive', 'gemini_live'])('%s keeps playing through sustained speaker leakage', provider => {
  const { voice, source } = playback(provider);
  for (let i = 0; i < 60; i++) voice.frame(loud());
  expect(source.stop).not.toHaveBeenCalled();
  expect(voice.t.state).toBe('speaking');
  expect(voice.t.speakingDurationMs).toBe(0);
  expect(voice.t.interruptionsCount).toBe(0);
  expect(voice.frames).toHaveLength(0);
  if (voice.ws) expect(voice.ws.send).not.toHaveBeenCalled();
});

test('browser speech ignores feedback until playback and the echo tail end', async () => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel, getVoices: () => [] });
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
  const voice = new BunnyVoice('id', newTelemetry(), vi.fn(), vi.fn());
  voice.answer = vi.fn();
  await voice.say('What would you cache?', voice.sequence);
  for (let i = 0; i < 50; i++) voice.frame(loud());
  expect(cancel).not.toHaveBeenCalled();
  expect(voice.t.state).toBe('speaking');
  voice.utterance.onend();
  vi.advanceTimersByTime(150);
  for (let i = 0; i < 4; i++) voice.frame(loud());
  expect(voice.recording).toBe(false);
  vi.advanceTimersByTime(100);
  expect(voice.t.state).toBe('listening');
  const answer = [loud(), loud(), loud(), loud()];
  answer.forEach(packet => voice.frame(packet));
  voice.finishInput();
  expect(voice.answer).toHaveBeenCalledWith(answer);
  expect(voice.t.speakingDurationMs).toBe(128);
});

test('a brief noise while listening does not start a new answer', () => {
  const voice = new BunnyVoice('id', newTelemetry(), vi.fn(), vi.fn());
  voice.status('listening', 'browser_fallback');
  voice.frame(loud());
  voice.frame(new Int16Array(512));
  expect(voice.recording).toBe(false);
  expect(voice.t.speakingDurationMs).toBe(0);
});

test('push to talk interrupts immediately, even in speaker mode', () => {
  const { voice, source } = playback();
  voice.beginHold();
  expect(source.stop).toHaveBeenCalledOnce();
  voice.frame(loud());
  voice.endHold();
  expect(voice.answer).toHaveBeenCalledWith([loud()]);
  expect(voice.t.interruptionsCount).toBe(1);
});

test('opt-in voice interruption rejects short bursts and forwards the start of sustained speech', () => {
  const { voice, source } = playback('gemini_live');
  voice.setVoiceInterruptions(true);
  for (let i = 0; i < 3; i++) voice.frame(loud());
  voice.frame(new Int16Array(512));
  expect(voice.ws.send).not.toHaveBeenCalled();
  expect(source.stop).not.toHaveBeenCalled();
  for (let i = 0; i < 10; i++) voice.frame(loud());
  expect(source.stop).toHaveBeenCalledOnce();
  expect(voice.ws.send).toHaveBeenCalledTimes(10);
  expect(voice.t.speakingDurationMs).toBe(320);
});

test('live audio gaps and queued chunks remain protected through a transport switch', () => {
  vi.useFakeTimers();
  const { voice, source } = playback('gemini_live');
  voice.liveGenerating = true;
  source.onended();
  vi.advanceTimersByTime(400);
  voice.frame(loud());
  expect(voice.ws.send).not.toHaveBeenCalled();
  expect(voice.t.state).toBe('speaking');
  voice.play({ duration: 2 });
  voice.liveGenerating = false;
  voice.ws = null;
  voice.backup();
  expect(voice.t.state).toBe('speaking');
  expect(source.stop).not.toHaveBeenCalled();
  source.onended();
  vi.advanceTimersByTime(300);
  expect(voice.t.state).toBe('listening');
});

test('failed second TTS chunk uses browser speech once without starting the first chunk', async () => {
  const speak = vi.fn();
  vi.stubGlobal('speechSynthesis', { speak, getVoices: () => [] });
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
  const voice = new BunnyVoice('id', newTelemetry(), vi.fn(), vi.fn());
  voice.ctx = { decodeAudioData: vi.fn().mockResolvedValue({ duration: 2 }) };
  voice.post = vi.fn()
    .mockResolvedValueOnce({ data: { type: 'audio/wav', arrayBuffer: async () => new ArrayBuffer(8) } })
    .mockResolvedValueOnce({ data: { type: 'application/json' } });
  voice.play = vi.fn();
  await voice.say('One example. '.repeat(18), voice.sequence);
  expect(voice.post).toHaveBeenCalledTimes(2);
  expect(voice.play).not.toHaveBeenCalled();
  expect(speak).toHaveBeenCalledOnce();
});
