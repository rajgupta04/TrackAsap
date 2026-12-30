import { Check, Lock } from 'lucide-react';

export default function ProblemTile({ problem, number, completed, unlocked, selected, onChoose }) {
  return (
    <button className="quest-tile" disabled={!unlocked} aria-pressed={selected}
      aria-label={'Level ' + number + ' · ' + problem.title + (completed ? ' · Completed' : '')}
      title={problem.title} data-completed={completed} onClick={() => onChoose(problem)}>
      {completed ? <Check size={18} /> : !unlocked ? <Lock size={15} /> : number}
    </button>
  );
}
