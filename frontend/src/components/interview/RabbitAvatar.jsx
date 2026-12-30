import React, { useState, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Mic, Volume2, Box, Image as ImageIcon } from 'lucide-react';
import InterviewerAvatar from '../InterviewerAvatar';

/**
 * RabbitAvatar
 *
 * High-performance avatar card rendering Bunny, TrackAsap's Lead AI Interviewer.
 * Supports both interactive 3D WebGL Avatar (/models/rabbit.glb) and
 * high-res 2D portrait (/assets/avatar/rabbit.png) with audio-reactive animations.
 */
export default function RabbitAvatar({
  isAISpeaking = false,
  isCandidateSpeaking = false,
  telemetry,
  panelist = null,
}) {
  const [use3D, setUse3D] = useState(true);
  const portrait=React.useRef(null);
  React.useEffect(()=>{
    if(use3D||!telemetry)return;
    let frame;
    const tick=()=>{
      const {amplitude,state}=telemetry.current;
      if(portrait.current)portrait.current.style.transform=`scale(${1+.065*amplitude}) rotate(${state==='thinking'?2:amplitude}deg)`;
      frame=requestAnimationFrame(tick);
    };tick();return ()=>cancelAnimationFrame(frame);
  },[use3D,telemetry]);
  const activeColor = panelist?.color || '#39ff14';
  const glowColor = panelist?.glowColor || 'rgba(57, 255, 20, 0.45)';
  const activeName = panelist?.name || 'Bunny';
  const activeBadge = panelist?.badge || 'LEAD ARCHITECT';
  const activeEmoji = panelist?.avatarEmoji || '🐰';

  return (
    <div className="relative flex flex-col items-center justify-center w-full max-w-sm mx-auto select-none">
      {/* Background Cyberpunk Ambient Glow Rings */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {/* Speaking Panelist Glow Aura */}
        <motion.div
          className="absolute w-80 h-80 rounded-full blur-3xl pointer-events-none transition-colors duration-500"
          style={{ backgroundColor: activeColor }}
          animate={
            isAISpeaking
              ? { scale: [1, 1.45, 1], opacity: [0.35, 0.8, 0.35] }
              : isCandidateSpeaking
              ? { scale: 0.9, opacity: 0.08 }
              : { scale: 1, opacity: 0.16 }
          }
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Listening Electric-Blue Aura */}
        <motion.div
          className="absolute w-72 h-72 rounded-full bg-blue-500/30 blur-3xl pointer-events-none"
          animate={
            isCandidateSpeaking
              ? { scale: [1, 1.4, 1], opacity: [0.45, 0.9, 0.45] }
              : { scale: 0.8, opacity: 0 }
          }
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Concentric Soundwave Ripple Rings */}
        <AnimatePresence>
          {isAISpeaking && (
            <>
              {[0, 1, 2].map((ring) => (
                <motion.div
                  key={`speak-ring-${ring}`}
                  className="absolute rounded-full pointer-events-none"
                  style={{ borderColor: activeColor, borderWidth: 1 }}
                  initial={{ width: 160, height: 160, opacity: 0.9 }}
                  animate={{
                    width: [160, 300 + ring * 45],
                    height: [160, 300 + ring * 45],
                    opacity: [0.75, 0],
                  }}
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    delay: ring * 0.65,
                    ease: 'easeOut',
                  }}
                />
              ))}
            </>
          )}

          {isCandidateSpeaking && (
            <>
              {[0, 1].map((ring) => (
                <motion.div
                  key={`listen-ring-${ring}`}
                  className="absolute rounded-full border border-blue-400/50 pointer-events-none"
                  initial={{ width: 160, height: 160, opacity: 0.8 }}
                  animate={{
                    width: [160, 280 + ring * 40],
                    height: [160, 280 + ring * 40],
                    opacity: [0.65, 0],
                  }}
                  transition={{
                    duration: 1.8,
                    repeat: Infinity,
                    delay: ring * 0.5,
                    ease: 'easeOut',
                  }}
                />
              ))}
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Main Avatar Stage Card */}
      <div
        className="relative z-10 w-72 h-80 sm:w-80 sm:h-88 rounded-3xl p-3 flex flex-col items-center justify-between transition-all duration-300 backdrop-blur-2xl border"
        style={{
          borderColor: isAISpeaking
            ? activeColor
            : isCandidateSpeaking
            ? '#60a5fa'
            : 'rgba(255, 255, 255, 0.1)',
          backgroundColor: isAISpeaking || isCandidateSpeaking ? 'rgba(24, 24, 27, 0.92)' : 'rgba(24, 24, 27, 0.7)',
          boxShadow: isAISpeaking
            ? `0 0 50px ${glowColor}`
            : isCandidateSpeaking
            ? '0 0 50px rgba(96, 165, 250, 0.3)'
            : '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          transform: isAISpeaking ? 'scale(1.02)' : 'scale(1)',
        }}
      >
        {/* Top Header Badge */}
        <div className="w-full flex items-center justify-between pointer-events-auto z-20 px-1 pt-1">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-dark-950/85 border border-white/10 text-xs text-dark-200 font-medium backdrop-blur-md">
            <span className="text-sm">{activeEmoji}</span>
            <span className="font-semibold text-white tracking-tight">{activeName}</span>
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{ backgroundColor: isAISpeaking ? activeColor : isCandidateSpeaking ? '#60a5fa' : '#71717a' }}
            />
          </div>

          <div className="flex items-center gap-1.5">
            {/* 3D / 2D Toggle Switch */}
            <div className="flex items-center bg-dark-950/90 border border-white/10 rounded-full p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setUse3D(true)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full transition-all ${
                  use3D
                    ? 'bg-neon-green text-dark-950 font-bold shadow-sm'
                    : 'text-dark-400 hover:text-white'
                }`}
                title="Switch to interactive 3D Bunny model"
              >
                <Box className="w-2.5 h-2.5" />
                <span>3D</span>
              </button>
              <button
                type="button"
                onClick={() => setUse3D(false)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full transition-all ${
                  !use3D
                    ? 'bg-neon-green text-dark-950 font-bold shadow-sm'
                    : 'text-dark-400 hover:text-white'
                }`}
                title="Switch to 2D portrait"
              >
                <ImageIcon className="w-2.5 h-2.5" />
                <span>2D</span>
              </button>
            </div>

            <span
              className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full border transition-colors duration-300"
              style={{
                color: activeColor,
                borderColor: `${activeColor}40`,
                backgroundColor: `${activeColor}15`,
              }}
            >
              {activeBadge}
            </span>
          </div>
        </div>

        {/* Mascot Character Container: 3D Canvas or 2D Portrait */}
        <div className="relative w-full flex-1 flex items-center justify-center my-1 overflow-hidden rounded-2xl">
          {use3D ? (
            <div className="w-full h-full flex items-center justify-center">
              <Suspense
                fallback={
                  <div className="flex flex-col items-center justify-center gap-2 text-dark-400 text-xs py-8">
                    <div className="w-6 h-6 border-2 border-neon-green/40 border-t-neon-green rounded-full animate-spin" />
                    <span>Loading 3D Bunny...</span>
                  </div>
                }
              >
                <InterviewerAvatar
                  height="230px"
                  telemetry={telemetry}
                />
              </Suspense>
            </div>
          ) : (
            <motion.div
              className="relative w-48 h-56 flex items-center justify-center"
              animate={
                isAISpeaking
                  ? { y: [0, -6, 0], scale: [1, 1.03, 1] }
                  : isCandidateSpeaking
                  ? { y: [0, -3, 0] }
                  : { y: [0, -4, 0] }
              }
              transition={{
                duration: isAISpeaking ? 1.0 : isCandidateSpeaking ? 1.8 : 3.0,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            >
              <img ref={portrait}
                src="/assets/avatar/rabbit.png"
                alt="TrackAsap Mascot Bunny"
                className="w-full h-full object-contain transition-all duration-300 select-none"
                style={{
                  filter: isAISpeaking
                    ? `drop-shadow(0 0 30px ${glowColor})`
                    : isCandidateSpeaking
                    ? 'drop-shadow(0 0 25px rgba(96, 165, 250, 0.5))'
                    : 'drop-shadow(0 0 20px rgba(0, 0, 0, 0.7))',
                }}
              />
            </motion.div>
          )}
        </div>

        {/* Bottom Speaking / Listening Pill */}
        <div className="w-auto flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-dark-950/90 border border-white/10 text-xs backdrop-blur-md shadow-lg z-20 mb-1">
          {isAISpeaking ? (
            <>
              <Volume2 className="w-3.5 h-3.5 animate-pulse" style={{ color: activeColor }} />
              <span className="font-semibold tracking-wide" style={{ color: activeColor }}>
                Bunny is speaking...
              </span>
            </>
          ) : isCandidateSpeaking ? (
            <>
              <Mic className="w-3.5 h-3.5 text-blue-400 animate-bounce" />
              <span className="text-blue-400 font-semibold tracking-wide">Listening to you...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-dark-400" />
              <span className="text-dark-300 font-medium">Ready</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
