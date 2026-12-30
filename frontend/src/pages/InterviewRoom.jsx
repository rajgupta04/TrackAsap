import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  MicOff,
  PhoneOff,
  MessageSquare,
  Clock,
  CheckCircle2,
  HandMetal,
  BrainCircuit,
  LogOut,
  X,
} from 'lucide-react';
import { useInterviewStore } from '../store/interviewStore';
import useBunnyVoiceEngine from '../hooks/useBunnyVoiceEngine';
import api from '../lib/api';
import ConfirmModal from '../components/interview/ConfirmModal';
import RabbitAvatar from '../components/interview/RabbitAvatar';
import { getPanelistById } from '../utils/interviewPanelists';

import toast from 'react-hot-toast';

const InterviewRoom = () => {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const {currentSession, transcript, fetchSession} = useInterviewStore();
  const [isMuted,setIsMuted]=useState(false);
  const [allowVoiceInterruptions, setAllowVoiceInterruptions] = useState(false);
  const [captions,setCaptions]=useState(true);
  const [typed,setTyped]=useState('');
  const [opening,setOpening]=useState('');
  const [attempt,retry]=useState(0);
  const [loadError,setLoadError]=useState(false);
  const [showTranscript,setShowTranscript]=useState(true);
  const [startedAt, setStartedAt] = useState(null);
  const [introDeadline, setIntroDeadline] = useState(null);
  const [now, setNow] = useState(Date.now);
  const [switching, setSwitching] = useState(false);
  const [transitionError, setTransitionError] = useState(false);
  const transition = useRef(null);
  const elapsedSeconds = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const introSeconds = Math.max(0, Math.ceil((introDeadline - now) / 1000));
  const [isEnding,setIsEnding]=useState(false);
  const [showEndOptionsModal,setShowEndOptionsModal]=useState(false);
  const [showExitConfirmModal,setShowExitConfirmModal]=useState(false);
  const transcriptEndRef=useRef(null);
  const activePanelist = getPanelistById('bunny', currentSession?.mode);
  const voice=useBunnyVoiceEngine(sessionId,(speaker,text,section='discussion')=>{
    const turn={speaker,text,timestamp:Date.now(),section:introDeadline ? 'intro' : section,speakerName:speaker==='ai'?'Bunny':''};
    useInterviewStore.setState(s=>({transcript:[...s.transcript,turn]}));return turn;
  }, allowVoiceInterruptions);
  useEffect(()=>{
    let active=true;
    async function load(){
      const { session, serverTime } = await fetchSession(sessionId);
      if (!active) return;
      if (!session) throw Error('Session unavailable');
      let data = { ...session, serverTime };
      if (!session.transcript?.length) {
        ({ data } = await api.get('/interview/session/' + sessionId + '/initial-question'));
        if (!active) return;
        useInterviewStore.setState({ transcript: [{
          speaker: 'ai', text: data.initialQuestion, section: 'intro', timestamp: data.serverTime || Date.now()
        }] });
      }
      const time = Date.now();
      const offset = time - (data.serverTime || time);
      const deadline = data.introEndsAt && !session.technicalQuestion
        ? Date.parse(data.introEndsAt) + offset : null;
      setNow(time);
      setStartedAt(data.startedAt ? Date.parse(data.startedAt) + offset : time);
      setIntroDeadline(deadline);
      // Do not replay an expired warm-up after reloading the room.
      if (!deadline || deadline > time) {
        setOpening(session.transcript?.filter(t => t.speaker === 'ai').at(-1)?.text || data.initialQuestion);
      }
    }
    setLoadError(false);
    load().catch(() => { if (active) setLoadError(true); });
    return () => {
      active = false;
      transition.current?.abort();
      transition.current = null;
    };
  }, [sessionId, fetchSession, attempt]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!introDeadline || introSeconds || isEnding || transition.current || transitionError ||
        typed.trim() || voice.ui.starting || showEndOptionsModal || showExitConfirmModal) return;
    const engine = voice.engine.current;
    if (engine && !engine.closed && (engine.recording || engine.holding || engine.recognition ||
        ['speaking', 'thinking'].includes(engine.t.state))) return;

    const request = new AbortController();
    transition.current = request;
    if (engine) engine.transitioning = true;
    setSwitching(true);
    async function advance() {
      await engine?.pending;
      const { data } = await api.post('/interview/session/' + sessionId + '/start-questions', {}, { signal: request.signal });
      if (request.signal.aborted) return;
      if (data.remainingMs) {
        setIntroDeadline(Date.now() + data.remainingMs);
        return;
      }
      const turn = data.turn;
      useInterviewStore.setState(state => ({
        transcript: [...state.transcript, turn],
        currentSession: { ...state.currentSession, technicalQuestion: turn.text },
      }));
      setIntroDeadline(null);
      setOpening(turn.text);
      const metrics = voice.telemetry.current;
      Object.assign(metrics, { speakingDurationMs: 0, interruptionsCount: 0, turnLatencyMs: 0 });
      if (engine && !engine.closed) {
        engine.turns = 0;
        engine.lastEnd = 0;
        if (engine.stream?.active) await engine.startQuestion(turn.text);
        else engine.update({ caption: turn.text });
      }
    }
    advance().catch(() => {
      if (!request.signal.aborted) setTransitionError(true);
    }).finally(() => {
      if (engine) engine.transitioning = false;
      if (request.signal.aborted) return;
      transition.current = null;
      setSwitching(false);
    });
  }, [now, introDeadline, introSeconds, sessionId, isEnding, typed, transitionError, voice.ui.starting,
      showEndOptionsModal, showExitConfirmModal, voice.engine, voice.telemetry]);
  useEffect(()=>{transcriptEndRef.current?.scrollIntoView({behavior:'smooth'});},[transcript]);
  useEffect(()=>{
    if(!opening||!sessionId||voice.engine.current)return;
    const timer=setTimeout(()=>voice.start(opening),50);
    return ()=>clearTimeout(timer);
  },[opening,sessionId]);
  const isAISpeaking=voice.ui.state==='speaking',isCandidateSpeaking=voice.ui.state==='listening',isAIThinking=voice.ui.state==='thinking';
  const liveCaption=captions && (voice.ui.caption||opening);
  const activeSection=transcript.at(-1)?.section||'intro';
  function toggleMuteMic(){
    const e=voice.engine.current;if(!e)return;
    e.setMuted(!isMuted);
    setIsMuted(e.muted);
  }
  const handleDoneSpeakingEarly=()=>voice.engine.current?.finishInput();
  const handleEndInterview=()=>setShowEndOptionsModal(true);
  async function end(report){
    setIsEnding(true);setShowEndOptionsModal(false);setShowExitConfirmModal(false);
    transition.current?.abort();
    voice.stop();
    try {
      const transcript=useInterviewStore.getState().transcript;
      const fillerWordCount=transcript.filter(t=>t.speaker==='user' && t.section!=='intro').reduce((count,t)=>
        count+(t.text.match(/\b(um|uh|er|ah|like|basically|actually|you know|sort of|kind of)\b/gi)?.length||0),0);
      const {speakingDurationMs,interruptionsCount,turnLatencyMs}=voice.telemetry.current;
      await api.post('/interview/session/'+sessionId+'/'+(report?'evaluate':'end'),{
        transcript, voiceMetrics:{speakingDurationMs,interruptionsCount,turnLatencyMs,fillerWordCount}
      },{timeout:45000});
      navigate(report?'/interview/results/'+sessionId:'/interview');
    }catch{toast.error('Could not save the interview. Retry ending the session.');}
    finally{setIsEnding(false);}
  }
  const executeEndWithoutReport=()=>end(false),executeEndInterview=()=>end(true);
  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-dark-950 text-dark-100 flex flex-col justify-between overflow-hidden relative selection:bg-neon-green/30">
      {/* Top Header Bar */}
      <header className="min-h-16 py-2 px-3 flex-wrap gap-2 border-b border-white/10 bg-dark-900/60 backdrop-blur-md flex items-center justify-between z-20">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-neon-green animate-ping" />
          <span className="font-bold text-white text-sm sm:text-base">
            Live Technical Interview
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-dark-300 font-medium capitalize">
            {currentSession?.mode?.replace('_', ' ') || 'General SDE'}
          </span>
          <span className="text-xs font-semibold capitalize text-amber-200">{currentSession?.difficulty}</span>
          <span className="text-xs px-2 py-0.5 rounded-md bg-neon-green/10 text-neon-green font-mono uppercase font-semibold">
            {introDeadline ? 'Introductions' : voice.ui.provider==='gemini_live'?'Live Voice':voice.ui.provider==='groq_expressive'?'Expressive Backup':voice.ui.provider==='browser_fallback'?'Browser Voice':activeSection}
          </span>
        </div>

        {/* Controls: Multi-Panel Technical Board, Timer & Finish Button */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Lead AI Interviewer Badge */}
          <div className="flex items-center gap-2 bg-dark-950/80 border border-neon-green/30 px-3 py-1.5 rounded-xl text-xs shadow-sm shadow-neon-green/5">
            <span className="text-base">🐰</span>
            <span className="font-bold text-white tracking-tight">Bunny</span>
            <span className="text-[10px] text-neon-green font-mono uppercase bg-neon-green/10 px-1.5 py-0.5 rounded border border-neon-green/20">
              {activePanelist.role}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-sm text-dark-300 bg-dark-950/80 px-3 py-1.5 rounded-lg border border-white/10">
            <Clock className="w-4 h-4 text-neon-green" />
            {formatTime(elapsedSeconds)}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isEnding}
              onClick={handleEndInterview}
              className="flex items-center gap-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/40 text-xs font-bold py-2 px-3 rounded-xl transition-all shadow-sm"
              title="End interview and choose report options"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              <span>End interview</span>
            </button>

            <button
              type="button"
              disabled={isEnding}
              onClick={() => setShowExitConfirmModal(true)}
              className="flex items-center gap-1.5 bg-dark-950/80 hover:bg-white/10 text-dark-300 hover:text-white border border-white/10 text-xs font-semibold py-2 px-2.5 rounded-xl transition-all"
              title="Exit interview immediately without generating an evaluation report"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit (No Report)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Interactive Stage */}
      <div className="flex-1 flex flex-col md:flex-row items-center justify-center p-4 sm:p-8 gap-8 max-w-7xl mx-auto w-full relative z-10">
        {/* Center: Stage Visualizer & Voice Orb */}
        <div className="flex-1 flex flex-col items-center justify-center space-y-8 w-full max-w-xl">
          {introDeadline && (
            <div className="w-full max-w-md rounded-2xl border border-emerald-400/25 bg-emerald-400/5 px-4 py-3">
              <div className="flex justify-between text-sm font-semibold text-emerald-200">
                <span>Getting to know each other</span>
                <span className="font-mono">{formatTime(introSeconds)}</span>
              </div>
              <progress aria-label="Introduction progress" value={120 - Math.min(120, introSeconds)} max="120" className="w-full h-1.5 accent-emerald-400" />
              <p className="text-xs text-slate-300">{introSeconds
                ? 'This conversation is ungraded. Your first interview question comes next.'
                : switching ? 'Starting your first question…' : 'Finish your thought when you’re ready.'}</p>
              {transitionError && <button className="underline text-sm" onClick={() => setTransitionError(false)}>Retry first question</button>}
            </div>
          )}
          {/* TrackAsap Rabbit AI Avatar (Dynamic Multi-Panel Interviewer Persona) */}
          <RabbitAvatar
            isAISpeaking={isAISpeaking}
            isCandidateSpeaking={isCandidateSpeaking}
            panelist={activePanelist}
            telemetry={voice.telemetry}
          />

          <div className="text-center space-y-2 px-3">
            {!voice.ui.provider && <><p className="text-xs text-dark-300">Free-tier Gemini may retain and use interview audio and context for model training. Use a practice resume without personal details.</p>
              <button disabled={!opening||switching||voice.ui.starting} className="rounded-xl bg-neon-green text-black font-bold px-5 py-2 hover:bg-neon-green/90 transition-colors" onClick={()=>voice.start(opening)}>{voice.ui.starting?'Connecting...':'Start voice'}</button></>}
            {loadError && <button onClick={()=>retry(v=>v+1)}>Retry loading interview</button>}
            <p role="status">{voice.ui.notice}</p>
            <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(!switching&&typed.trim()){voice.submit(typed.trim());setTyped('');}}}>
              <input disabled={switching} aria-label="Typed answer" placeholder="Type an answer" className="rounded-lg bg-dark-900 px-3 py-2" value={typed} onChange={e=>setTyped(e.target.value)}/>
              <button disabled={!typed.trim()||!opening||switching}>Send</button>
            </form>
          </div>
          {/* Status Indicator */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-dark-900 border border-white/10 text-xs font-medium">
              {isAIThinking ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                  <span className="text-amber-400 font-semibold">{introDeadline ? 'Bunny is thinking…' : 'Preparing the next question…'}</span>
                </>
              ) : isAISpeaking ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-neon-green animate-ping" />
                  <span className="text-neon-green font-semibold">AI is speaking...</span>
                  <span className="text-dark-400 text-[11px]">{allowVoiceInterruptions ? 'Speak to interrupt' : 'Mic input paused · Hold to interrupt'}</span>
                </>
              ) : voice.ui.state === 'reacting' ? (
                <span className="text-dark-300">Finishing playback…</span>
              ) : isMuted ? (
                <span className="text-dark-300">Microphone muted</span>
              ) : isCandidateSpeaking ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                  <span className="text-blue-400 font-semibold">Listening to your explanation...</span>
                  <span className="text-dark-400 text-[11px] hidden sm:inline">(Speak freely — pause when done or click "Done Speaking")</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-dark-500" />
                  <span className="text-dark-300">Your turn to answer — speak whenever you're ready</span>
                </>
              )}
            </div>

            {voice.engine.current?.stream?.active && (
              <label className="flex items-center justify-center gap-2 text-xs text-dark-300 cursor-pointer py-1">
                <input type="checkbox" checked={allowVoiceInterruptions} className="accent-emerald-400"
                  onChange={event => setAllowVoiceInterruptions(event.target.checked)} />
                Allow voice interruptions (headphones recommended)
              </label>
            )}

            {liveCaption && (
              <div className="max-w-lg mx-auto px-4 py-3 bg-dark-900/90 border border-blue-500/30 rounded-2xl backdrop-blur-md shadow-lg transition-all animate-fade-in text-left">
                <div className="flex items-center justify-between gap-2 mb-1.5 border-b border-white/5 pb-1">
                  <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                    Live caption
                  </span>

                </div>
                <p className="text-xs text-blue-100 leading-relaxed max-h-24 overflow-y-auto pr-1 scrollbar-thin">
                  "{liveCaption}"
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar: Real-Time Live Transcript */}
        <div
          className={`w-full md:w-96 bg-dark-900/70 border border-white/10 rounded-2xl flex flex-col h-[480px] backdrop-blur-md overflow-hidden transition-all ${
            showTranscript ? 'block' : 'hidden md:flex opacity-30 pointer-events-none'
          }`}
        >
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-2 uppercase tracking-wider">
              <MessageSquare className="w-3.5 h-3.5 text-neon-green" />
              Live Transcript
            </span>
            <span className="text-[11px] text-dark-400 font-mono">{transcript.length} turns</span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 scrollbar-thin">
            {transcript.map((turn, i) => {
              const isAI = turn.speaker === 'ai';
              return (
                <div
                  key={i}
                  className={`flex flex-col ${isAI ? 'items-start' : 'items-end'} space-y-1`}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-dark-400 px-1 flex items-center gap-1.5">
                    {isAI ? (
                      <>
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: turn.panelistColor || '#39ff14' }}
                        />
                        <span style={{ color: turn.panelistColor || '#39ff14' }} className="font-bold">
                          {turn.speakerName || 'Bunny'}
                        </span>
                        {turn.speakerRole && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-dark-300 font-mono font-medium">
                            {turn.speakerRole}
                          </span>
                        )}
                      </>
                    ) : (
                      'You'
                    )}
                  </span>
                  <div
                    className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed ${
                      isAI
                        ? 'bg-dark-950 text-dark-100 rounded-tl-sm'
                        : 'bg-neon-green/10 border border-neon-green/30 text-white rounded-tr-sm'
                    }`}
                    style={
                      isAI
                        ? {
                            borderColor: turn.panelistColor
                              ? `${turn.panelistColor}40`
                              : 'rgba(57, 255, 20, 0.2)',
                            borderWidth: 1,
                          }
                        : undefined
                    }
                  >
                    {turn.text}
                  </div>
                </div>
              );
            })}
            <div ref={transcriptEndRef} />
          </div>
        </div>
      </div>

      {/* Bottom Control Dock */}
      <div className="h-20 border-t border-white/10 bg-dark-900/80 backdrop-blur-lg px-6 flex items-center justify-center gap-4 z-20">
        {/* Mute Button */}
        <button
          type="button"
          disabled={!voice.engine.current?.stream?.active}
          onClick={toggleMuteMic}
          className={`w-12 h-12 rounded-2xl flex items-center justify-center border transition-all ${
            isMuted
              ? 'bg-red-500/20 border-red-500/40 text-red-400'
              : 'bg-dark-950 border-white/10 text-white hover:border-white/30'
          }`}
          title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
        >
          {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-neon-green" />}
        </button>

        {/* Barge-in Button */}
        <button
          type="button"
          onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);voice.engine.current?.beginHold();}}
          onPointerUp={()=>voice.engine.current?.endHold()}
          onPointerCancel={()=>voice.engine.current?.endHold()}
          onBlur={()=>voice.engine.current?.endHold()}
          onKeyDown={event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();if(!event.repeat)voice.engine.current?.beginHold();}}}
          onKeyUp={event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();voice.engine.current?.endHold();}}}
          disabled={!voice.engine.current?.stream?.active||isMuted||switching}
          className="flex items-center gap-2 bg-dark-950 hover:bg-dark-800 disabled:opacity-40 border border-white/10 hover:border-neon-green/40 px-5 py-3 rounded-2xl text-xs font-bold text-white transition-all transform active:scale-95"
        >
          <HandMetal className="w-4 h-4 text-neon-green" />
          Hold to talk / Interrupt
        </button>

        {/* Done Speaking / Submit Answer Button */}
        {isCandidateSpeaking && (
          <button
            type="button"
            onClick={handleDoneSpeakingEarly}
            className="flex items-center gap-2 bg-neon-green/20 hover:bg-neon-green/30 border border-neon-green/60 text-neon-green px-5 py-3 rounded-2xl text-xs font-bold transition-all transform active:scale-95 animate-pulse shadow-[0_0_20px_rgba(57,255,20,0.25)]"
            title="Press Enter or click to submit your answer immediately without waiting for silence timer"
          >
            <CheckCircle2 className="w-4 h-4 text-neon-green" />
            Done Speaking ↵
          </button>
        )}

        <button aria-pressed={captions} onClick={()=>setCaptions(v=>!v)}>Captions {captions?'on':'off'}</button>
        {/* Toggle Transcript View on Mobile */}
        <button
          type="button"
          onClick={() => setShowTranscript(!showTranscript)}
          className="w-12 h-12 rounded-2xl flex items-center justify-center bg-dark-950 border border-white/10 text-white hover:border-white/30 transition-all md:hidden"
        >
          <MessageSquare className="w-5 h-5 text-dark-300" />
        </button>
      </div>

      {/* Loading Overlay during AI evaluation */}
      {isEnding && (
        <div className="fixed inset-0 z-50 bg-dark-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-fade-in">
          <div className="relative mb-6">
            <div className="w-16 h-16 border-4 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
            <BrainCircuit className="w-7 h-7 text-neon-green absolute inset-0 m-auto animate-pulse" />
          </div>
          <h3 className="text-xl font-extrabold text-white mb-2 tracking-tight">
            AI Bar Raiser Evaluating Interview
          </h3>
          <p className="text-xs sm:text-sm text-dark-300 max-w-md leading-relaxed">
            Auditing interview transcript, analyzing engineering depth, and computing objective speech delivery metrics...
          </p>
        </div>
      )}

      {/* Confirmation Modal for Quick Exit Without Report */}
      <ConfirmModal
        isOpen={showExitConfirmModal}
        onClose={() => setShowExitConfirmModal(false)}
        onConfirm={executeEndWithoutReport}
        title="Exit Without Generating Report?"
        description="Are you sure you want to exit? Your session will end immediately and you will return to the lobby without generating any AI evaluation report or scorecard."
        confirmText="Exit Without Report"
        cancelText="Continue Interview"
        variant="danger"
        icon={LogOut}
        isLoading={isEnding}
      />

      {/* Interactive Modal: End Interview with Choice of Report vs No Report */}
      <AnimatePresence>
        {showEndOptionsModal && (
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
            onClick={() => setShowEndOptionsModal(false)}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="w-full max-w-lg bg-dark-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden relative"
            >
              <div className="p-6 space-y-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-neon-green/10 border border-neon-green/30 text-neon-green flex items-center justify-center">
                      <PhoneOff className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white tracking-tight">
                        Conclude Interview Session
                      </h3>
                      <p className="text-xs text-dark-400 mt-0.5">
                        Choose how you would like to end this interview round:
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEndOptionsModal(false)}
                    className="text-dark-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  {/* Option 1: End & Generate Evaluation Report */}
                  <div
                    onClick={executeEndInterview}
                    className="cursor-pointer bg-dark-950/80 hover:bg-dark-950 border border-neon-green/30 hover:border-neon-green rounded-xl p-4 transition-all group flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="w-8 h-8 rounded-lg bg-neon-green/10 border border-neon-green/30 text-neon-green flex items-center justify-center">
                          <BrainCircuit className="w-4 h-4" />
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neon-green/10 text-neon-green border border-neon-green/30">
                          Recommended
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-white group-hover:text-neon-green transition-colors">
                        End & Generate Report
                      </h4>
                      <p className="text-[11px] text-dark-400 leading-relaxed">
                        AI evaluates your technical responses and generates a complete performance report.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isEnding}
                      className="w-full py-2 px-3 rounded-lg bg-neon-green hover:bg-neon-green/90 text-dark-950 text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      Generate Report →
                    </button>
                  </div>

                  {/* Option 2: Exit Without Generating Report */}
                  <div
                    onClick={executeEndWithoutReport}
                    className="cursor-pointer bg-dark-950/80 hover:bg-dark-950 border border-white/10 hover:border-red-500/40 rounded-xl p-4 transition-all group flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 flex items-center justify-center">
                          <LogOut className="w-4 h-4" />
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-dark-400 border border-white/10">
                          No Report
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-white group-hover:text-red-400 transition-colors">
                        Exit Without Report
                      </h4>
                      <p className="text-[11px] text-dark-400 leading-relaxed">
                        Stop audio immediately and return to lobby. No AI evaluation report will be generated.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isEnding}
                      className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-red-500/20 text-dark-300 hover:text-red-300 border border-white/10 hover:border-red-500/30 text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                    >
                      Exit (No Report)
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowEndOptionsModal(false)}
                    className="text-xs text-dark-400 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-white/5"
                  >
                    Cancel & Continue Interview
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default InterviewRoom;
