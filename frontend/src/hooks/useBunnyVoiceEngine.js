import {
  useEffect,
  useRef,
  useState
} from 'react';
import {
  BunnyVoice,
  newTelemetry
} from './bunnyVoice';

export default function useBunnyVoiceEngine(sessionId, onTurn, allowVoiceInterruptions = false) {
  const telemetry = useRef(newTelemetry()),
    engine = useRef(null),
    callback = useRef(onTurn);
  callback.current = onTurn;
  useEffect(() => {
    engine.current?.setVoiceInterruptions(allowVoiceInterruptions);
  }, [allowVoiceInterruptions]);
  const [ui, setUI] = useState({
    state: 'idle',
    provider: null,
    notice: '',
    caption: ''
  });
  const update = patch => setUI(old => ({
    ...old,
    ...patch
  }));

  function stop() {
    engine.current?.close();
    engine.current = null;
  }
  useEffect(() => {
    const hide = () => {
      stop();
      setUI({
        state: 'idle',
        provider: null,
        notice: '',
        caption: ''
      });
    };
    window.addEventListener('pagehide', hide);
    return () => {
      hide();
      window.removeEventListener('pagehide', hide);
    };
  }, [sessionId]);
  async function start(opening) {
    if (engine.current && !engine.current.closed && (engine.current.ctx || ui.starting)) return;
    engine.current?.close();
    const e = new BunnyVoice(sessionId, telemetry.current, update, (...args) => callback.current(...args));
    e.setVoiceInterruptions(allowVoiceInterruptions);
    engine.current = e;
    update({
      starting: true,
      notice: ''
    });
    try {
      await e.start(opening);
    } catch (err) {
      if (!e.closed) {
        e.close();
        const audioBlocked = /AudioContext/i.test(err?.message || '');
        update({
          provider: null,
          state: 'idle',
          notice: audioBlocked
            ? 'Click "Start voice" to enable Bunny audio and your microphone.'
            : 'Microphone unavailable. Enable microphone access and retry, or type your answer.'
        });
      }
    } finally {
      if (e === engine.current) update({
        starting: false
      });
    }
  }

  function submit(text) {
    let e = engine.current;
    if (!e || e.closed) {
      e = new BunnyVoice(sessionId, telemetry.current, update, (...args) => callback.current(...args));
      engine.current = e;
    }
    e.interrupt();
    e.resetInput();
    if (e.ws?.readyState === 1) {
      e.skipOutput = false;
      e.ws.send(JSON.stringify({
        realtimeInput: {
          text
        }
      }));
      e.commit('user', text);
    } else e.answer([], text);
  }
  return {
    telemetry,
    engine,
    ui,
    start,
    submit,
    stop
  };
}
