import { Check, Code, ExternalLink, FileText, Zap } from 'lucide-react';
import { useRoadmapStore } from '../../store/roadmapStore';
import { problemLinks } from './journey';

export default function QuestDetails({ problem, number, completed, onSolve, onNotes, onCode }) {
  const hasNotes = useRoadmapStore(s => !!s.problemNotes[problem.id]);
  const hasCode = useRoadmapStore(s => !!s.problemCode[problem.id]?.code);
  const { judge, leetcode } = problemLinks(problem);

  return (
    <div className="quest-details">
      <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
        <span className="uppercase tracking-wider">Level {number} · {problem.difficulty}</span>
        <span>{completed ? 'Completed' : '+' + problem.xp + ' XP'}</span>
      </div>
      <h3 className="my-2 font-bold text-xl" aria-live="polite">{problem.title}</h3>
      <p className="text-xs text-slate-300">{problem.tags?.join(' · ')}</p>
      <div className="quest-actions">
        {judge && <a href={judge} target="_blank" rel="noopener noreferrer"><Zap size={15} />Solve in TrackAsap</a>}
        <a href={leetcode} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />LeetCode</a>
        <button onClick={() => onNotes(problem)}><FileText size={15} />Notes{hasNotes && <Check size={12} />}</button>
        <button onClick={() => onCode(problem)}><Code size={15} />Code{hasCode && <Check size={12} />}</button>
        {!completed && <button className="quest-complete" onClick={() => onSolve(problem.id, problem.xp)}>
          <Check size={16} />Mark as completed
        </button>}
      </div>
    </div>
  );
}
