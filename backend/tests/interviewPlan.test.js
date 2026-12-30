import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { createTestUser } from './setup.js';
import InterviewSession from '../src/models/InterviewSession.model.js';
import interviewRoutes from '../src/routes/interview.routes.js';
import { profileFor, technicalQuestion } from '../src/utils/interviewPlan.js';
import { bunnyInstruction, generateNextInterviewTurn, getInitialQuestion } from '../src/utils/interviewConversationalAgent.js';
import { generateInterviewEvaluation } from '../src/utils/interviewEvaluator.js';

const app = express();
app.use(express.json(), interviewRoutes);

const modes = ['general_sde', 'resume_interview', 'jd_interview', 'backend_interview', 'system_design', 'dsa_interview'];
const key = process.env.GROQ_API_KEY;
const originalFetch = global.fetch;
beforeEach(() => { delete process.env.GROQ_API_KEY; });
afterEach(() => {
  global.fetch = originalFetch;
  if (key) process.env.GROQ_API_KEY = key;
  else delete process.env.GROQ_API_KEY;
});

test('all six modes introduce a different role and each level has its own opening problem', async () => {
  const roles = new Set();
  const questions = new Set();
  for (const mode of modes) {
    for (const difficulty of ['easy', 'medium', 'hard']) {
      const session = { mode, difficulty };
      const { role } = profileFor(session);
      const greeting = await getInitialQuestion(session, { name: 'Sam' });
      expect(greeting).toContain(role);
      expect(greeting).toContain('two minutes');
      expect(greeting).not.toContain(technicalQuestion(session));
      const live = bunnyInstruction(session);
      expect(live).toContain(role);
      expect(live).toContain('Fixed difficulty: ' + difficulty);
      expect(live).toContain(technicalQuestion(session));
      roles.add(role);
      questions.add(technicalQuestion(session));
    }
  }
  expect(roles.size).toBe(6);
  expect(questions.size).toBe(18);
});

test.each(modes)('%s Easy stays approachable across turns, even if the model suggests an advanced problem', async mode => {
  const session = { mode, difficulty: 'easy', transcript: [] };
  process.env.GROQ_API_KEY = 'fixture';
  global.fetch = jest.fn(async () => Response.json({
    choices: [{ message: { content: 'Can you design a distributed system for a billion users?' } }],
  }));
  for (let n = 0; n < 6; n++) {
    session.transcript.push({ speaker: 'user', section: 'discussion', text: 'Example' });
    const result = await generateNextInterviewTurn(session, session.transcript, 'Example');
    expect(result.section).toBe('core_approach');
    expect(result.aiResponse).toBe(profileFor(session).guided[n]);
    session.transcript.push({ speaker: 'ai', text: result.aiResponse, section: result.section });
  }
  const hint = await generateNextInterviewTurn(session, session.transcript, 'I am stuck');
  expect(hint.aiResponse).toContain(profileFor(session).guided[5]);
});

test('a hint counts as a step and Bunny skips comparisons the candidate explained', async () => {
  const session = { mode: 'dsa_interview', difficulty: 'easy', transcript: [] };
  const { guided, hint } = profileFor(session);
  const help = await generateNextInterviewTurn(session, [], 'I need a hint');
  expect(help.aiResponse).toBe(hint);
  session.transcript.push({ speaker: 'ai', section: help.section, text: help.aiResponse });
  const next = await generateNextInterviewTurn(session, session.transcript, 'I keep four.');
  expect(next.aiResponse).toBe(guided[1]);
  process.env.GROQ_API_KEY = 'fixture';
  global.fetch = jest.fn(async () => Response.json({
    choices: [{ message: { content: '2 You already compared all three numbers.' } }],
  }));
  const skip = await generateNextInterviewTurn(session, session.transcript, 'I keep four then compare it with seven.');
  expect(skip.aiResponse).toContain(guided[2]);
});

test('the two-minute warm-up survives re-entry and starts the first problem exactly once', async () => {
  const { token } = await createTestUser();
  const auth = 'Bearer ' + token;
  const created = await request(app).post('/session').set('Authorization', auth)
    .send({ mode: 'dsa_interview', difficulty: 'easy' }).expect(201);
  const id = created.body.session._id;
  const path = '/session/' + id;
  const get = url => request(app).get(path + url).set('Authorization', auth);
  const post = (url, body = {}) => request(app).post(path + url).set('Authorization', auth).send(body);
  const first = await get('/initial-question').expect(200);
  const second = await get('/initial-question').expect(200);
  expect(Date.parse(first.body.introEndsAt) - Date.parse(first.body.startedAt)).toBe(120000);
  expect(second.body.introEndsAt).toBe(first.body.introEndsAt);
  expect((await post('/start-questions')).body.remainingMs).toBeGreaterThan(0);
  expect((await post('/live-token')).body.reason).toBe('introduction');
  const intro = await post('/next-turn', { candidateAnswer: 'I like puzzles' }).expect(200);
  expect(intro.body.section).toBe('intro');
  expect(intro.body.aiResponse).toContain('language');
  await InterviewSession.updateOne({ _id: id }, { $set: { introEndsAt: new Date(Date.now() - 10) } });
  const [a, b] = await Promise.all([post('/start-questions'), post('/start-questions')]);
  expect(a.body.turn.text).toContain('largest');
  expect(b.body.turn._id).toEqual(a.body.turn._id);
  const saved = (await get('')).body.session;
  expect(saved.transcript.map(t => t.section)).toEqual(['intro', 'intro', 'intro', 'technical']);
  expect(saved.technicalQuestion).toBe(a.body.turn.text);
  const next = await post('/next-turn', { candidateAnswer: 'I would start with four.' });
  expect(next.body.aiResponse).toContain('4 and 2');
});

test('intro answers cannot unlock a score or enter the evaluation prompt', async () => {
  const session = { introEndsAt: new Date(), difficulty: 'easy', mode: 'backend_interview', transcript: [] };
  const answer = 'I used to make things with a friend and now I enjoy learning about software.';
  session.transcript.push(...[1, 2].map(() => ({ speaker: 'user', section: 'intro', text: answer })));
  expect((await generateInterviewEvaluation(session)).incomplete).toBe(true);
  session.transcript.push({ speaker: 'ai', section: 'technical', text: 'First task' });
  const technical = 'The client sends the name of the task in the request body.';
  session.transcript.push(...[1, 2].map(() => ({ speaker: 'user', section: 'discussion', text: technical })));
  process.env.GROQ_API_KEY = 'fixture';
  global.fetch = jest.fn(async () => Response.json({ choices: [{ message: { content: '{"overallScore":7}' } }] }));
  const report = await generateInterviewEvaluation(session);
  expect(report.incomplete).toBe(false);
  const prompt = JSON.parse(global.fetch.mock.calls[0][1].body).messages;
  expect(prompt[0].content).toContain('Beginner');
  expect(prompt[1].content).toContain(technical);
  expect(prompt[1].content).not.toContain(answer);
});
