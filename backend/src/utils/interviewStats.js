import Problem from '../models/Problem.model.js';

export async function getInterviewStats(user) {
  const stats = {
    totalSolved: 0,
    easySolved: 0,
    mediumSolved: 0,
    hardSolved: 0,
    topics: Object.create(null)
  };
  const solved = await Problem.find({
      user,
      status: {
        $in: ['solved', 'Solved']
      }
    })
    .select('difficulty sheetTopic tags').lean();
  stats.totalSolved = solved.length;
  for (const problem of solved) {
    const difficulty = problem.difficulty?.toLowerCase();
    if (['easy', 'medium', 'hard'].includes(difficulty)) stats[difficulty + 'Solved']++;
    for (const topic of new Set([problem.sheetTopic, ...(problem.tags || [])].filter(Boolean))) {
      stats.topics[topic] = (stats.topics[topic] || 0) + 1;
    }
  }
  return stats;
}