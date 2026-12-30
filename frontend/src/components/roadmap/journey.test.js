import { describe, expect, it, afterEach } from 'vitest';
import { getJourney, problemLinks } from './journey';
import { useRoadmapStore } from '../../store/roadmapStore';
import { WORLDS } from '../../data/roadmapData';

const worlds = [WORLDS[0], WORLDS[3], WORLDS[1]];
const firstSet = worlds[0].problems.filter(p => p.blind75).map(p => p.id);

describe('World map', () => {
  afterEach(() => {
    useRoadmapStore.setState(useRoadmapStore.getInitialState(), true);
    localStorage.clear();
  });

  it('shows the first unfinished level for the selected set and waits for the boss', () => {
    const journey = getJourney(worlds, 'blind75', firstSet, [], ['arrays']);
    expect(journey.current.count).toBe(firstSet.length);
    expect(journey.current.next).toBeUndefined();
    expect(journey.stages[1].unlocked).toBe(false);

    const longer = getJourney(worlds, 'rabbit150', firstSet, [], ['arrays']);
    expect(longer.current.next.id).toBe('arr-10');
  });

  it('uses the server order and boss reward, even when unlocks arrive out of order', () => {
    const first = { ...worlds[0], bossLevel: { ...worlds[0].bossLevel, xp: 123 } };
    useRoadmapStore.setState({ worlds: [first, worlds[1]], completedProblems: firstSet });
    const { completeBossLevel } = useRoadmapStore.getState();
    expect(completeBossLevel('arrays')).toEqual({ bossXP: 123, clearBonus: 200, coins: 150 });
    expect(completeBossLevel('arrays')).toBeUndefined();
    expect(useRoadmapStore.getState()).toMatchObject({
      totalXP: 323, coins: 150, unlockedWorlds: ['arrays', 'stacks'],
    });
    expect(getJourney(worlds, 'blind75', firstSet, ['arrays'], ['stacks', 'arrays']).current.world.id).toBe('stacks');
  });

  it('does not award coins twice after a reset', () => {
    const { resetProgress, completeBossLevel } = useRoadmapStore.getState();
    completeBossLevel('arrays');
    resetProgress();
    expect(completeBossLevel('arrays').coins).toBe(0);
    expect(useRoadmapStore.getState().coins).toBe(150);
  });

  it('distinguishes judge links from external practice links', () => {
    expect(problemLinks({ url: '/solve/two-sum', title: 'Two Sum' })).toEqual({
      judge: '/solve/two-sum', leetcode: 'https://leetcode.com/problems/two-sum/',
    });
    expect(problemLinks({ title: 'Example', url: 'https://example.org/problem' })).toEqual({
      judge: null, leetcode: 'https://example.org/problem',
    });
  });
});
