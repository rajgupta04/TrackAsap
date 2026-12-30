import { Check, Lock, Play, Swords, Trophy } from 'lucide-react';

export default function WorldNode({ stage, previous, current, onSelect }) {
  const { world, index, levels, count, next, unlocked, cleared } = stage;
  const bossReady = unlocked && !next && !cleared;
  const action = bossReady ? 'Boss battle' : !next ? 'Review' : count ? 'Continue' : 'Start quest';
  const Icon = bossReady ? Swords : !next ? Trophy : Play;
  return (
    <button id={'node-world-' + world.id} onClick={() => onSelect(world.id)}
      className={'world-node ' + (unlocked ? 'open' : 'locked')} data-current={current}
      aria-label={world.name + ' · ' + (unlocked ? action : 'Locked · Preview')}>
      <span className="world-art">
        <img src={'/assets/roadmap/' + (world.image || 'island_' + world.id + '.png')} alt=""
          loading={current ? 'eager' : 'lazy'} decoding="async" draggable="false" />
        {!unlocked && <span className="world-seal"><Lock size={20} /></span>}
        {cleared && <span className="world-seal"><Check size={20} strokeWidth={3} /></span>}
        {current && <span className="world-marker" />}
      </span>
      <span className="world-info">
        <span className="world-number">World {String(index + 1).padStart(2, '0')}
          {cleared ? ' · Cleared' : !unlocked ? ' · Locked' : ''}
        </span>
        <strong>{world.name}</strong>
        {unlocked ? (
          <>
            <span className="world-meter">
              <span><i style={{ transform: 'scaleX(' + (levels.length ? count / levels.length : 1) + ')' }} /></span>
              {count}/{levels.length} levels
            </span>
            {current && next && <span className="world-next">Next · {next.title}</span>}
            <span className="world-action"><Icon size={14} fill={next ? 'currentColor' : 'none'} />{action}</span>
          </>
        ) : (
          <span className="world-requirement">Clear {previous?.name} to unlock</span>
        )}
      </span>
    </button>
  );
}
