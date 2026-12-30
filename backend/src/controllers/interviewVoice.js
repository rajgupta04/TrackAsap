import { inIntro } from '../utils/interviewPlan.js';
import {
  getInterviewStats
} from '../utils/interviewStats.js';
import InterviewSession from '../models/InterviewSession.model.js';
import {
  bunnyInstruction
} from '../utils/interviewConversationalAgent.js';

export async function ownVoiceSession(req, res, next) {
  try {
    const session = await InterviewSession.findOne({
      _id: req.params.id,
      user: req.user._id
    });
    if (!session) return res.status(404).json({
      message: 'Interview session not found'
    });
    req.voiceSession = session;
    res.set('Cache-Control', 'no-store');
    next();
  } catch (error) {
    next(error);
  }
}
export async function liveToken(req, res) {
  const fallback = reason => res.json({
    provider: 'groq_fallback',
    reason
  });
  // The server controls warm-up turns until the selected problem is ready.
  if (req.voiceSession && inIntro(req.voiceSession)) return fallback('introduction');
  if (!process.env.GEMINI_API_KEY) return fallback('missing_key');
  const model = 'models/' + (process.env.GEMINI_LIVE_MODEL || 'gemini-live-1');
  try {
    const instruction = bunnyInstruction(req.voiceSession, await getInterviewStats(req.user._id));
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        uses: 1,
        newSessionExpireTime: new Date(Date.now() + 60000),
        expireTime: new Date(Date.now() + 1800000),
        bidiGenerateContentSetup: {
          model,
          systemInstruction: {
            parts: [{
              text: instruction
            }]
          },
          generationConfig: {
            responseModalities: ['AUDIO']
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {}
        }
      })
    });
    if (!response.ok) return fallback(response.status === 429 ? 'rate_limited' : 'unavailable');
    const {
      name
    } = await response.json();
    if (!name) return fallback('unavailable');
    res.json({
      provider: 'gemini_live',
      model,
      token: name,
      instruction
    });
  } catch {
    return fallback('unavailable');
  }
}
const cooldown = {};
async function groqAudio(kind, options, res) {
  if (!process.env.GROQ_API_KEY || Date.now() < cooldown[kind])
    return res.json({
      fallback: true,
      cooldown: Date.now() < cooldown[kind]
    });
  try {
    const response = await fetch('https://api.groq.com/openai/v1/audio/' + kind, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      ...options,
      headers: {
        Authorization: 'Bearer ' + process.env.GROQ_API_KEY,
        ...options.headers
      }
    });
    if (response.status === 429) {
      cooldown[kind] = Date.now() + 1000 * (Number(response.headers.get('retry-after')) || 60);
      return res.json({
        fallback: true,
        cooldown: true
      });
    }
    if (!response.ok) return res.json({
      fallback: true
    });
    if (kind === 'speech') return res.type('audio/wav').send(Buffer.from(await response.arrayBuffer()));
    return res.json({
      text: (await response.json()).text
    });
  } catch {
    return res.json({
      fallback: true
    });
  }
}
export function synthesize(req, res) {
  const text = req.body?.text;
  if (typeof text !== 'string' || !text.trim() || text.length > 200) return res.status(400).json({
    message: 'Expected 1–200 characters'
  });
  return groqAudio('speech', {
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: process.env.GROQ_TTS_MODEL || 'canopylabs/orpheus-v1-english',
      input: text,
      voice: process.env.GROQ_TTS_VOICE || 'austin',
      response_format: 'wav'
    })
  }, res);
}
export function transcribe(req, res) {
  if (!req.file) return res.status(400).json({
    message: 'Audio required'
  });
  const data = new FormData();
  data.set('model', 'whisper-large-v3-turbo');
  data.set('file', new Blob([req.file.buffer], {
    type: 'audio/wav'
  }), 'answer.wav');
  return groqAudio('transcriptions', {
    body: data
  }, res);
}
