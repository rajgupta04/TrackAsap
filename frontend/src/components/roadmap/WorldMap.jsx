import { forwardRef, memo, useCallback, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { LocateFixed } from 'lucide-react';
import WorldNode from './WorldNode';

const Trail = memo(function Trail({ stages, current, onSelect }) {
  return stages.map((stage, index) => (
    <div className="world-zone" key={stage.world.id}>
      {index < stages.length - 1 && (
        <svg className="world-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M25 0 C25 77 75 23 75 100" vectorEffect="non-scaling-stroke" className="road-glow" />
          <path d="M25 0 C25 77 75 23 75 100" vectorEffect="non-scaling-stroke" className="road-surface" />
          <path d="M25 0 C25 77 75 23 75 100" vectorEffect="non-scaling-stroke" className="road-edge" />
          <path d="M25 0 C25 77 75 23 75 100" vectorEffect="non-scaling-stroke"
            className={'road-lane ' + (stage.cleared ? 'lit' : '')} />
          <path d="M25 0 C25 77 75 23 75 100" vectorEffect="non-scaling-stroke"
            className={'road-flow ' + (stage.cleared ? 'lit' : '')} />
        </svg>
      )}
      <WorldNode stage={stage} previous={stages[index - 1]?.world} current={current === stage} onSelect={onSelect} />
    </div>
  ));
});

const WorldMap = forwardRef(function WorldMap({ journey, visible, onChange, onSelect, reduced, celebrating }, ref) {
  const { stages, current } = journey;
  const viewport = useRef(null);
  const activeIndex = useRef(0);
  const goTo = useCallback((index, smooth = true) => {
    const el = viewport.current;
    const row = el.children[index];
    if (!row) return;
    const anchor = Math.min(el.clientHeight / 2, row.offsetHeight * .65);
    const top = index === 0 ? 0 : row.offsetTop + row.offsetHeight / 2 - anchor;
    el.scrollTo({ top, behavior: smooth && !reduced ? 'smooth' : 'instant' });
  }, [reduced]);
  useImperativeHandle(ref, () => ({
    goTo,
    focus(index) {
      viewport.current.children[index]?.querySelector('button')?.focus({ preventScroll: true });
    },
  }), [goTo]);

  // All zones have the same reserved height, independent of image decoding.
  useLayoutEffect(() => {
    const el = viewport.current;
    let height, center, frame, lastId;
    function update() {
      frame = null;
      if (!height) return;
      const index = Math.min(stages.length - 1,
        Math.max(0, Math.floor((el.scrollTop + center) / height)));
      activeIndex.current = index;
      const id = stages[index].world.id;
      if (id !== lastId) onChange(id);
      lastId = id;
    }
    function schedule() {
      if (frame == null) frame = requestAnimationFrame(update);
    }
    function measure() {
      const row = el.firstElementChild;
      const resized = height && height !== row.offsetHeight;
      height = row.offsetHeight;
      center = Math.min(el.clientHeight / 2, height * .65) - row.offsetTop;
      if (resized) goTo(activeIndex.current, false);
      cancelAnimationFrame(frame);
      update();
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(el.firstElementChild);
    el.addEventListener('scroll', schedule, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [stages, goTo, onChange]);

  const lastTarget = useRef(null);
  useLayoutEffect(() => {
    if (celebrating) return;
    const target = current.world.id + '/' + current.index;
    if (target !== lastTarget.current) {
      goTo(current.index, lastTarget.current !== null);
      lastTarget.current = target;
    }
  }, [celebrating, current, goTo]);

  return (
    <>
      <div ref={viewport} className="world-scroll" role="region" aria-label="World map" tabIndex={0}>
        <Trail stages={stages} current={current} onSelect={onSelect} />
      </div>
      <nav className="world-rail" aria-label="Jump to world">
        {stages.map(({ world, cleared, index }) => (
          <button key={world.id} aria-label={world.name} aria-current={visible.index === index ? 'location' : undefined}
            className={cleared ? 'lit' : ''} onClick={() => goTo(index)}>
            <span>{world.name}</span>
          </button>
        ))}
      </nav>
      {visible !== current && (
        <button className="world-return" onClick={() => goTo(current.index)}>
          <LocateFixed size={16} /> {current.cleared && !current.next ? 'Final world' : 'Current quest'}
        </button>
      )}
    </>
  );
});

export default WorldMap;
