import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion';
import { useRoadmapStore } from '../store/roadmapStore';
import ProgressHUD from '../components/roadmap/ProgressHUD';
import WorldMap from '../components/roadmap/WorldMap';
import WorldModal from '../components/roadmap/WorldModal';
import WorldClearedOverlay from '../components/roadmap/WorldClearedOverlay';
import AnimatedBackground from '../components/roadmap/AnimatedBackground';
import AmbientAudio from '../components/roadmap/AmbientAudio';
import { getJourney, tracks } from '../components/roadmap/journey';
import '../components/roadmap/roadmap.css';

const Roadmap = () => {
  const worlds = useRoadmapStore(s => s.worlds);
  const completedProblems = useRoadmapStore(s => s.completedProblems);
  const completedWorlds = useRoadmapStore(s => s.completedWorlds);
  const unlockedWorlds = useRoadmapStore(s => s.unlockedWorlds);
  const questionMode = useRoadmapStore(s => s.questionMode);
  const unlockedAudioTracks = useRoadmapStore(s => s.unlockedAudioTracks);
  const selectedAudioTrack = useRoadmapStore(s => s.selectedAudioTrack);
  const isAudioMuted = useRoadmapStore(s => s.isAudioMuted);
  const loadFromServer = useRoadmapStore(s => s.loadFromServer);
  useEffect(() => { loadFromServer(); }, [loadFromServer]);

  const journey = useMemo(() => getJourney(worlds, questionMode, completedProblems, completedWorlds, unlockedWorlds),
    [worlds, questionMode, completedProblems, completedWorlds, unlockedWorlds]);
  const { stages, current } = journey;
  const [visibleId, setVisibleId] = useState(null);
  const [selectedId, select] = useState(null);
  const [victory, setVictory] = useState(null);
  const selected = stages.find(stage => stage.world.id === selectedId);
  const visible = selected ?? stages.find(stage => stage.world.id === visibleId) ?? current;
  const map = useRef(null);
  const returnFocus = useRef(null);
  useEffect(() => {
    if (selected || victory || returnFocus.current == null) return;
    map.current?.focus(returnFocus.current);
    returnFocus.current = null;
  }, [selected, victory]);
  const jump = useCallback(index => map.current?.goTo(index), []);
  const systemReduced = useReducedMotion();
  const [quiet, setQuiet] = useState(() => localStorage.getItem('roadmap:quiet') === 'true');
  const reduced = quiet || systemReduced;

  const available = useMemo(() => worlds.map(w => w.id).filter(id =>
    tracks.includes(id) && (unlockedWorlds.includes(id) || unlockedAudioTracks.includes(id))),
  [worlds, unlockedWorlds, unlockedAudioTracks]);
  const track = selectedAudioTrack || (available.includes(visible.world.id) ? visible.world.id : available.at(-1));
  useEffect(() => {
    if (selected || victory) return;
    function shortcuts(event) {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
        event.target.closest('input,textarea,select,[contenteditable],dialog')) return;
      const key = event.key.toLowerCase();
      const store = useRoadmapStore.getState();
      if (key === 'm') store.toggleAudioMute();
      const step = { arrowright: 1, n: 1, arrowleft: -1, p: -1 }[key];
      if (!step || !available.length) return;
      event.preventDefault();
      store.setSelectedAudioTrack(available[(available.indexOf(track) + step + available.length) % available.length]);
    }
    window.addEventListener('keydown', shortcuts);
    return () => window.removeEventListener('keydown', shortcuts);
  }, [available, track, selected, victory]);

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <div className="roadmap relative flex-1 min-h-0 overflow-hidden flex flex-col -mx-2.5 -mt-2.5 -mb-24 sm:-mx-4 sm:-mt-4 sm:-mb-24 md:-mx-6 md:-mt-6 md:-mb-6 lg:-mx-8 lg:-mt-8 lg:-mb-8"
        data-reduced={!!reduced} data-paused={!!(selected || victory)}>
        <AmbientAudio activeWorldId={track} isMuted={isAudioMuted} />
        <div className="journey" inert={selected || victory ? '' : undefined}>
          <ProgressHUD journey={journey} jump={jump} quiet={quiet} systemReduced={systemReduced}
            toggleMotion={() => {
              localStorage.setItem('roadmap:quiet', String(!quiet));
              setQuiet(!quiet);
            }} />
          <div className="relative flex-1 min-h-0">
            <AnimatedBackground world={visible.world} />
            <WorldMap ref={map} journey={journey} visible={visible} onChange={setVisibleId}
              onSelect={select} reduced={reduced} celebrating={!!victory} />
          </div>
        </div>
        <AnimatePresence>
          {selected && (
            <WorldModal key={selectedId} stage={selected} previous={worlds[selected.index - 1]}
              reduced={reduced} onClose={() => {
                returnFocus.current = selected.index;
                select(null);
              }}
              onCompleteWorld={world => {
                select(null);
                setVictory(world);
              }} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {victory && <WorldClearedOverlay world={victory} onClose={() => {
            returnFocus.current = current.index;
            setVictory(null);
          }} />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
};

export default Roadmap;
