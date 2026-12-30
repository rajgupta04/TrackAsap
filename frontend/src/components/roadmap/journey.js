export const tracks = ['arrays', 'two-pointers', 'sliding-window', 'stacks', 'linked-lists', 'trees', 'graphs'];

export const modes = {
  blind75: 'Blind 75',
  rabbit150: 'Rabbit 150',
  running175: 'Running 175',
};

export function getJourney(worlds, mode, completedProblems, completedWorlds, unlockedWorlds) {
  const solved = new Set(completedProblems);
  const stages = worlds.map((world, index) => {
    const levels = world.problems.filter(problem => problem[mode]);
    const next = levels.find(problem => !solved.has(problem.id));
    const cleared = completedWorlds.includes(world.id);
    return {
      world, index, levels, next, cleared,
      unlocked: cleared || unlockedWorlds.includes(world.id) || index === 0,
      count: levels.filter(problem => solved.has(problem.id)).length,
    };
  });
  // A longer question set can add levels to worlds already cleared.
  const current = stages.find(stage => stage.unlocked && !stage.cleared)
    ?? stages.find(stage => stage.next) ?? stages[stages.length - 1];
  return { stages, current };
}


export function problemLinks(problem) {
  const judgeSlug = problem.judgeSlug || problem.judgeProblem?.slug;
  const judge = judgeSlug ? '/solve/' + judgeSlug
    : problem.url?.startsWith('/solve/') ? problem.url : null;
  const slug = judge?.slice(7).replace(/\/$/, '') ||
    problem.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const leetcode = [problem.leetcodeUrl, problem.url].find(url => /^https?:\/\//i.test(url))
    || 'https://leetcode.com/problems/' + slug + '/';
  return { judge, leetcode };
}
