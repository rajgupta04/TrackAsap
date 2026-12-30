import {
  jest
} from '@jest/globals';
import {
  generateNextInterviewTurn,
  stripVocalCues
} from '../src/utils/interviewConversationalAgent.js';
import {
  liveToken,
  synthesize
} from '../src/controllers/interviewVoice.js';
import {
  computeVoiceMetrics
} from '../src/utils/interviewEvaluator.js';
const originalFetch = global.fetch;
const env = {
  ...process.env
};
afterEach(() => {
  global.fetch = originalFetch;
  for (const name of ['GROQ_API_KEY', 'GEMINI_API_KEY', 'GROQ_MODEL', 'GROQ_LLM_MODEL']) {
    if (env[name]) process.env[name] = env[name];
    else delete process.env[name];
  }
});
test('allows GPT-OSS room for reasoning before the interview answer', async () => {
  process.env.GROQ_API_KEY = 'test';
  process.env.GROQ_LLM_MODEL = 'legacy';
  process.env.GROQ_MODEL = 'openai/gpt-oss-120b';
  const content = 'How would you handle a Redis transaction conflict?';
  global.fetch = jest.fn().mockResolvedValue(Response.json({
    choices: [{ finish_reason: 'stop', message: { content } }],
  }));
  const result = await generateNextInterviewTurn({ mode: 'general_sde' }, [], 'I would use Redis.');
  expect(result.aiResponse).toBe(content);
  const request = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(request).toMatchObject({ model: 'openai/gpt-oss-120b', reasoning_effort: 'low', max_completion_tokens: 1024 });
  expect(request).not.toHaveProperty('max_tokens');
});
test('keeps the legacy model option and avoids speaking a truncated response', async () => {
  process.env.GROQ_API_KEY = 'test';
  delete process.env.GROQ_MODEL;
  process.env.GROQ_LLM_MODEL = 'legacy';
  global.fetch = jest.fn().mockResolvedValue(Response.json({
    choices: [{ finish_reason: 'length', message: { content: 'Incomplete' } }],
  }));
  const result = await generateNextInterviewTurn({ mode: 'general_sde' }, [], 'I would use Redis.');
  expect(result.aiResponse).not.toBe('Incomplete');
  const request = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(request).toMatchObject({ model: 'legacy', max_tokens: 280 });
  expect(request).not.toHaveProperty('reasoning_effort');
});
test('vocal directions are removed without deleting technical brackets', () => {
  expect(stripVocalCues('[cheerful] What about arr[i]? [laughs]')).toBe('What about arr[i]?');
});
test('missing Gemini key selects backup before any network call', async () => {
  delete process.env.GEMINI_API_KEY;
  const res = {
    json: jest.fn()
  };
  await liveToken({}, res);
  expect(res.json).toHaveBeenCalledWith({
    provider: 'groq_fallback',
    reason: 'missing_key'
  });
});
test('Groq 429 cools down subsequent speech requests', async () => {
  process.env.GROQ_API_KEY = 'test';
  global.fetch = jest.fn().mockResolvedValue(new Response(null, {
    status: 429
  }));
  const res = {
    json: jest.fn()
  };
  for (let i = 0; i < 2; i++) await synthesize({
    body: {
      text: 'Hello'
    }
  }, res);
  expect(res.json).toHaveBeenCalledWith({
    fallback: true,
    cooldown: true
  });
  expect(global.fetch).toHaveBeenCalledTimes(1);
});
test('uses measured speaking time and interruptions', () => {
  expect(computeVoiceMetrics([{
    speaker: 'user',
    text: 'um yes'
  }], {
    speakingDurationMs: 2000,
    interruptionsCount: 1
  })).toMatchObject({
    totalSpeakingTimeSec: 2,
    wpm: 60,
    fillerWordCount: 1,
    interruptionsCount: 1
  });
});
test('rate-limited Gemini token minting selects Groq with no credential in the response', async()=>{
  process.env.GEMINI_API_KEY='private-test-key';
  global.fetch=jest.fn().mockResolvedValue(new Response(null,{status:429}));
  const res={json:jest.fn()};
  await liveToken({voiceSession:{mode:'system_design',initialQuestion:'Design a cache.'},user:{_id:'000000000000000000000012'}},res);
  expect(res.json).toHaveBeenCalledWith({provider:'groq_fallback',reason:'rate_limited'});
  const request=JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(request.uses).toBe(1);
  expect(request.bidiGenerateContentSetup.systemInstruction.parts[0].text).toContain('Design a cache.');
});
