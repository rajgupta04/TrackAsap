import { memo, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Coins, Compass, Lock, Music, RotateCcw, Settings, Target, Volume2, VolumeX, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import { useRoadmapStore } from '../../store/roadmapStore';
import { getNextRank, getRankByXP } from '../../data/roadmapData';
import { modes, tracks } from './journey';
import RankBadge from './RankBadge';

const ProgressHUD = memo(function ProgressHUD({ journey, jump, quiet, toggleMotion, systemReduced }) {
  const { stages, current } = journey;
  const { totalXP, coins, questionMode, completedProblems, setQuestionMode, resetProgress, isAudioMuted,
    toggleAudioMute, selectedAudioTrack, setSelectedAudioTrack, unlockedAudioTracks, unlockTrackWithCoins } = useRoadmapStore();
  const signedIn = useAuthStore(s => s.isAuthenticated);
  const [menu, setMenu] = useState(null);
  const header = useRef(null);
  const trigger = useRef(null);
  const cleared = stages.filter(stage => stage.cleared).length;
  const highest = stages.findLastIndex(stage => stage.unlocked);
  const nextRank = getNextRank(totalXP);
  const stats = Object.keys(modes).map(key => {
    const levels = stages.flatMap(({ world }) => world.problems.filter(p => p[key]));
    const solved = levels.filter(p => completedProblems.includes(p.id)).length;
    return { key, solved, total: levels.length };
  });
  const active = stats.find(item => item.key === questionMode);

  useEffect(() => {
    if (!menu) return;
    const dismiss = e => {
      if (!header.current?.contains(e.target)) setMenu(null);
    };
    const escape = e => {
      if (e.key === 'Escape') {
        setMenu(null);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [menu]);

  const toggle = name => ({
    'aria-expanded': menu === name,
    onClick: event => {
      trigger.current = event.currentTarget;
      setMenu(menu === name ? null : name);
    },
  });
  const choose = action => {
    action();
    setMenu(null);
    trigger.current?.focus({ preventScroll: true });
  };

  return (
    <header ref={header} className="map-hud">
      <button className="map-title" {...toggle('worlds')}>
        <Compass size={30} />
        <span><strong>World map <ChevronDown size={14} /></strong>
          <small>{cleared} / {stages.length} cleared</small>
        </span>
      </button>
      <div className="map-wallet">
        <RankBadge xp={totalXP} />
        <span><Zap size={16} fill="currentColor" />{totalXP.toLocaleString()} XP</span>
        <span title="Coins"><Coins size={18} />{coins.toLocaleString()}</span>
      </div>
      <div className="map-tools">
        <button className="mode-button" title="Select question set" {...toggle('modes')}>
          <Target size={16} />{modes[questionMode]} <small>{active.solved}/{active.total}</small><ChevronDown size={14} />
        </button>
        <button title="Music tracks" {...toggle('music')}><Music size={17} /></button>
        <button title={isAudioMuted ? 'Unmute music' : 'Mute music'} onClick={toggleAudioMute}>
          {isAudioMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button title="Map settings" {...toggle('settings')}><Settings size={17} /></button>
      </div>
      {menu && (
        <div className={'map-menu ' + (menu === 'worlds' ? 'map-index' : '')}>
          {menu === 'worlds' && <>
            <strong>Travel to a world</strong>
            {stages.map(stage => (
              <button key={stage.world.id} data-active={current === stage}
                onClick={() => choose(() => jump(stage.index))}>
                {stage.index + 1}. {stage.world.name}
                {stage.cleared ? <Check size={15} /> : stage.unlocked ? <Target size={15} /> : <Lock size={13} />}
              </button>
            ))}
          </>}
          {menu === 'modes' && <>
            <strong>Question set</strong>
            {stats.map(({ key, solved, total }) => (
              <button key={key} data-active={key === questionMode} onClick={() => choose(() => setQuestionMode(key))}>
                {modes[key]} <span>{solved}/{total} · {total ? Math.round(100 * solved / total) : 0}%</span>
              </button>
            ))}
          </>}
          {menu === 'music' && <>
            <strong>Music tracks</strong>
            <button data-active={!selectedAudioTrack} onClick={() => choose(() => setSelectedAudioTrack(null))}>
              Follow the map <Compass size={14} />
            </button>
            {stages.filter(({ world }) => tracks.includes(world.id)).map(({ world, unlocked, index }) => {
              const cost = Math.max(0, index - highest) * 200;
              const available = unlocked || unlockedAudioTracks.includes(world.id);
              return available ? (
                <button key={world.id} data-active={world.id === selectedAudioTrack}
                  onClick={() => choose(() => setSelectedAudioTrack(world.id))}>{world.name}<Music size={14} /></button>
              ) : (
                <div key={world.id}>{world.name}
                  <button disabled={coins < cost} title={'Unlock track for ' + cost + ' coins'} onClick={() => {
                    unlockTrackWithCoins(world.id, cost);
                    toast.success(world.name + ' theme unlocked');
                  }}><Coins size={14} />{cost}</button>
                </div>
              );
            })}
          </>}
          {menu === 'settings' && <>
            <strong>{getRankByXP(totalXP).title} · {nextRank ? (nextRank.minXP - totalXP) + ' XP to ' + nextRank.title : 'Max rank'}</strong>
            <button onClick={toggleMotion} disabled={systemReduced} aria-pressed={quiet || !!systemReduced}>
              Reduce motion <span>{systemReduced ? 'System' : quiet ? 'On' : 'Off'}</span>
            </button>
            {!signedIn && <Link to="/register">Sign up to save progress</Link>}
            <button onClick={() => setMenu('reset')}>Reset progress <RotateCcw size={14} /></button>
          </>}
          {menu === 'reset' && <>
            <strong>Reset world and level progress?</strong>
            <p>You keep XP, coins, music, notes and code.</p>
            <button onClick={() => choose(resetProgress)}>Reset progress</button>
            <button onClick={() => setMenu('settings')}>Cancel</button>
          </>}
        </div>
      )}
    </header>
  );
});

export default ProgressHUD;
