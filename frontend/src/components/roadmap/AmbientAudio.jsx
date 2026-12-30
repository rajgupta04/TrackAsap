import { useEffect, useRef, useState } from 'react';
import { Howl } from 'howler';

// Audio track config per world ID — lazy loaded on first enter or interaction
const WORLD_AUDIO = {
  arrays:         { src: '/assets/audio/arrays_kingdom.mp3',   volume: 0.35 },
  'two-pointers': { src: '/assets/audio/two_pointer_bridge.mp3', volume: 0.3 },
  'sliding-window': { src: '/assets/audio/sliding_window_forest.mp3', volume: 0.35 },
  stacks:         { src: '/assets/audio/stack_queue_cave.mp3', volume: 0.3 },
  'binary-search': { src: '/assets/audio/binary_search_mountain.mp3', volume: 0.35 },
  'linked-lists': { src: '/assets/audio/linked_list_river.mp3', volume: 0.3 },
  trees:          { src: '/assets/audio/tree_kingdom.mp3',     volume: 0.35 },
  heaps:          { src: '/assets/audio/heap_castle.mp3',      volume: 0.3 },
  graphs:         { src: '/assets/audio/graph_island.mp3',     volume: 0.35 },
  dp:             { src: '/assets/audio/dp_temple.mp3',        volume: 0.35 },
  advanced:       { src: '/assets/audio/crystal_citadel.mp3', volume: 0.4 },
};

const FADE_DURATION = 1500; // ms cross‑fade

const AmbientAudio = ({ activeWorldId, isMuted }) => {
  const playingTrack = useRef(null);
  const fading = useRef(null);
  const [hasStarted, setHasStarted] = useState(false);

  // Let a quick fling settle before downloading and decoding a new track.
  const [settledTrack, setSettledTrack] = useState(activeWorldId);
  useEffect(() => {
    const timer = setTimeout(() => setSettledTrack(activeWorldId), 220);
    return () => clearTimeout(timer);
  }, [activeWorldId]);

  // Listen for first user interaction (click/touch) to unlock audio playback
  useEffect(() => {
    if (hasStarted) return;
    const enableAudio = () => {
      setHasStarted(true);
    };
    window.addEventListener('click', enableAudio, { once: true });
    window.addEventListener('touchstart', enableAudio, { once: true });
    return () => {
      window.removeEventListener('click', enableAudio);
      window.removeEventListener('touchstart', enableAudio);
    };
  }, [hasStarted]);

  // Bound decoded audio to the current track and its fading predecessor.
  useEffect(() => {
    if (!hasStarted) return;
    const cfg = WORLD_AUDIO[settledTrack];
    if (isMuted || !cfg) {
      fading.current?.unload();
      fading.current = null;
      playingTrack.current?.sound.pause();
      return;
    }

    let timer;
    if (playingTrack.current?.id !== settledTrack) {
      fading.current?.unload();
      const old = playingTrack.current?.sound;
      if (old?.playing()) {
        fading.current = old;
        old.fade(old.volume(), 0, FADE_DURATION);
        timer = setTimeout(() => {
          old.unload();
          fading.current = null;
        }, FADE_DURATION + 100);
      } else {
        fading.current = null;
        old?.unload();
      }
      playingTrack.current = {
        id: settledTrack,
        sound: new Howl({ src: [cfg.src], loop: true, volume: 0 }),
      };
    }
    const { sound } = playingTrack.current;
    const start = () => {
      if (!sound.playing()) sound.play();
      sound.fade(sound.volume(), cfg.volume, FADE_DURATION);
    };
    if (sound.state() === 'loaded') start();
    else sound.once('load', start);
    return () => {
      clearTimeout(timer);
      sound.off('load', start);
    };
  }, [settledTrack, hasStarted, isMuted]);

  useEffect(() => () => {
    playingTrack.current?.sound.unload();
    fading.current?.unload();
    playingTrack.current = null;
    fading.current = null;
  }, []);

  return null; // Purely functional component
};

export default AmbientAudio;
