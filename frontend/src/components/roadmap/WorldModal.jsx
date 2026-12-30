import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Star, Lock, StickyNote } from 'lucide-react';
import confetti from 'canvas-confetti';
import toast from 'react-hot-toast';
import ProblemTile from './ProblemTile';
import QuestDetails from './QuestDetails';
import BossLevel from './BossLevel';
import { useRoadmapStore } from '../../store/roadmapStore';
import CodeViewer from '../CodeViewer';
import GlassCard from '../ui/GlassCard';

const WorldModal = ({ stage, previous, reduced, onClose, onCompleteWorld }) => {
  const { completedProblems, completeProblem, completeBossLevel, problemNotes, problemCode,
    saveProblemNotes, saveProblemCode } = useRoadmapStore();
  const { world, levels, count, next, cleared, unlocked } = stage;
  const [selectedProblemForNotes, setSelectedProblemForNotes] = useState(null);
  const [selectedProblemForCode, setSelectedProblemForCode] = useState(null);
  const [chosenId, setChosenId] = useState(null);
  const details = useRef(null);
  const boss = useRef(null);
  const selected = levels.find(p => p.id === chosenId) ?? next ?? (cleared ? levels[0] : null);

  useEffect(() => {
    if (!unlocked || next || cleared || chosenId) return;
    boss.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
  }, [next, cleared, unlocked, chosenId, reduced]);

  const handleCompleteProblem = (problemId, xp) => {
    if (completedProblems.includes(problemId)) return;
    completeProblem(world.id, problemId, xp);
    setChosenId(null);
    if (!reduced) confetti({ particleCount: 32, spread: 55, origin: { y: .65 }, zIndex: 100 });
    toast.success('+' + xp + ' XP', { id: 'roadmap-xp', duration: 1400 });
  };
  const choose = problem => {
    setChosenId(problem.id);
    details.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
  };

  const handleCompleteBoss = () => {
    const rewards = completeBossLevel(world.id);
    if (rewards) onCompleteWorld({ ...world, rewards });
  };

  const handleSaveNotes = (problemId, notesText) => {
    saveProblemNotes(problemId, notesText);
    setSelectedProblemForNotes(null);
  };

  const handleSaveCode = (problemId, codeText, languageSelected, solutions) => {
    saveProblemCode(problemId, codeText, languageSelected, solutions);
    setSelectedProblemForCode(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 select-none"
      role="dialog" aria-modal="true" aria-labelledby="world-name"
      onKeyDown={event => {
        if (event.key !== 'Escape' || selectedProblemForCode) return;
        if (selectedProblemForNotes) setSelectedProblemForNotes(null);
        else onClose();
      }}>
      <div className="absolute inset-0" onClick={onClose} />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
        transition={{ duration: .18 }}
        className="relative w-full max-w-2xl rounded-3xl border border-white/15 overflow-hidden flex flex-col"
        style={{ maxHeight: '92dvh', background: 'linear-gradient(150deg,' + (world.theme?.bgColor || '#103449') + ',#091426 55%)' }}>
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
          <img src={'/assets/roadmap/' + (world.image || 'island_' + world.id + '.png')} alt="" className="w-14 h-14 object-contain" />
          <div className="flex-1">
            <h2 id="world-name" className="text-lg sm:text-2xl font-bold leading-tight">{world.name}</h2>
            <div className="flex items-center gap-1 mt-1 text-xs text-slate-300">
              {Array.from({ length: 5 }, (_, i) => <Star key={i} size={12}
                className={i < world.difficulty ? 'fill-amber-300 text-amber-300' : 'text-white/30'} />)}
              <span className="ml-1">{world.estimatedTime}</span>
            </div>
          </div>
          <button aria-label="Close world" autoFocus onClick={onClose} className="p-2 rounded-full hover:bg-white/10">
            <X size={20} />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain p-4 sm:p-6">
          <p className="text-sm text-slate-300 mb-4">{world.description}</p>
          {unlocked ? (
            <>
              <div ref={details}>
                {selected && <QuestDetails problem={selected} number={levels.indexOf(selected) + 1}
                  completed={completedProblems.includes(selected.id)} onSolve={handleCompleteProblem}
                  onNotes={setSelectedProblemForNotes} onCode={setSelectedProblemForCode} />}
              </div>
              {!!levels.length && <>
                <div className="flex justify-between items-center text-sm font-semibold mb-3 mt-5">
                  <h3>Levels</h3><span>{count} / {levels.length} solved</span>
                </div>
                <div className="quest-grid">
                  {levels.map((problem, index) => {
                    const done = completedProblems.includes(problem.id);
                    return <ProblemTile key={problem.id} problem={problem} number={index + 1}
                      selected={selected === problem} completed={done} onChoose={choose}
                      unlocked={done || index === 0 || completedProblems.includes(levels[index - 1].id)} />;
                  })}
                </div>
              </>}
              <div ref={boss}>
                <BossLevel bossLevel={world.bossLevel} reduced={reduced} isUnlocked={!next}
                  isCompleted={cleared} completedProblems={completedProblems}
                  onSolveProblem={handleCompleteProblem} onCompleteBoss={handleCompleteBoss}
                  onOpenNotes={setSelectedProblemForNotes} onOpenCode={setSelectedProblemForCode} />
              </div>
            </>
          ) : (
            <>
              <p className="flex gap-2 items-center text-sm text-amber-200"><Lock size={16} />Clear {previous.name} to unlock</p>
              <ol className="mt-4 divide-y divide-white/10">
                {[...levels, world.bossLevel].map((level, i) => (
                  <li key={level.id || i} className="flex justify-between gap-3 py-3 text-sm">
                    {level.title}<span className="text-slate-400 capitalize">{level.difficulty || 'Boss'}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </motion.div>

      {/* Notes Modal */}
      <AnimatePresence>
        {selectedProblemForNotes && (
          <NotesModal
            problem={{
              id: selectedProblemForNotes.id,
              title: selectedProblemForNotes.title,
              notes: problemNotes[selectedProblemForNotes.id] || ''
            }}
            onClose={() => setSelectedProblemForNotes(null)}
            onSave={handleSaveNotes}
          />
        )}
      </AnimatePresence>

      {/* Code Viewer / Editor Modal */}
      {selectedProblemForCode && (
        <CodeViewer
          isOpen={!!selectedProblemForCode}
          onClose={() => setSelectedProblemForCode(null)}
          problem={{
            _id: selectedProblemForCode.id,
            id: selectedProblemForCode.id,
            title: selectedProblemForCode.title,
            difficulty: selectedProblemForCode.difficulty,
            url: selectedProblemForCode.url,
            code: problemCode[selectedProblemForCode.id]?.code || '',
            language: problemCode[selectedProblemForCode.id]?.language || 'cpp',
            solutions: problemCode[selectedProblemForCode.id]?.solutions || [],
            isRoadmapProblem: true
          }}
          onSave={handleSaveCode}
        />
      )}
    </div>
  );
};

// Notes Modal Component for Roadmap Problems
const NotesModal = ({ problem, onClose, onSave }) => {
  const [notes, setNotes] = useState(problem.notes || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(problem.id, notes);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="w-full h-[100dvh] sm:h-auto sm:max-w-lg rounded-none sm:rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <GlassCard className="p-4 sm:p-6 h-full sm:h-auto overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <StickyNote className="w-5 h-5 text-purple-400" />
                Notes
              </h2>
              <p className="text-sm text-gray-400 mt-1 truncate max-w-[220px] sm:max-w-[300px]">{problem.title}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="mb-2 text-xs text-gray-500">Where did you get stuck? What clicked? Key insights...</div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add your notes here...

• Where I got stuck:
• The key insight:
• Time/Space complexity:
• Pattern to remember:"
              rows={8}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:border-purple-400 outline-none resize-none font-mono text-sm"
              autoFocus
            />

            <div className="flex justify-end gap-3 mt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-300 hover:text-white border border-white/10 hover:border-white/20 rounded-lg transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-semibold rounded-lg hover:from-purple-400 hover:to-indigo-500 shadow-lg shadow-purple-500/25 transition-all"
              >
                Save Notes
              </button>
            </div>
          </form>
        </GlassCard>
      </motion.div>
    </motion.div>
  );
};

export default WorldModal;
