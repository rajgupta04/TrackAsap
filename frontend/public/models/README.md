# Bunny interview avatar

The interview room loads `/models/rabbit.glb` facing +Z. The mesh uses one skinned primitive, vertex colors, a 1024 × 1024 tangent-space normal atlas, and a small roughness atlas for the fur, hoodie, eyes and glasses. Meshopt compresses the vertex streams, including morph deltas. The renderer uses the same procedural geometry during loading and if decoding fails. The portrait toggle uses `/assets/avatar/rabbit.png`.

## Rebuild and check

With frontend npm dependencies installed, run `python scripts/build_bunny_glb.py` from the repository root. Blender users can run `blender -b -P scripts/build_bunny_glb.py`. Both entry points run the same Three.js exporter using Node 22.15 or newer. The exporter prints the triangle, joint, byte and draw counts.

| Property | Export |
| --- | --- |
| Triangles | 24,486 |
| Size | 1,130,596 bytes |
| Skins / bones | 1 / 17 |
| Materials / mesh draw calls | 1 / 1 |
| Baked clips | idle, listening, thinking, speaking, reacting |
| Facial morphs | mouthOpen, viseme_E, viseme_O, viseme_M, mouthSmile, eyeBlinkLeft, eyeBlinkRight, browRaise, browFocus |

The skeleton runs from Root through Chest, Neck, Head and Jaw, with independent eye pivots, two joints per ear, and shoulder, arm and hand joints on each side. The browser blends poses directly from live state and audio energy. Browser synthesis exposes word boundaries for approximate mouth motion. Gemini and Groq audio go through the output analyser for RMS and spectral animation.

From `frontend`, run `npm run build` and then `node scripts/check-bunny.mjs`. The check opens a loopback server and headless Chrome, renders the built room at two viewport sizes, reports animation frames and mesh draws, streams a fake mic to a mock Gemini socket, interrupts playback, saves the turns and disconnects the socket to exercise failover. Set `BROWSER_CHANNEL=msedge` to run in Edge.

## Voice configuration

Set `GEMINI_API_KEY` and `GROQ_API_KEY` on the backend. Use a Gemini project without billing and a Groq Free organization to keep the runtime at $0. Provider billing and quotas follow the accounts attached to the keys. Optional overrides are in `backend/.env.example`. The default model and voice settings are `GEMINI_LIVE_MODEL=gemini-live-1`, `GROQ_TTS_MODEL=canopylabs/orpheus-v1-english` and `GROQ_TTS_VOICE=austin`.

The authenticated live-token route checks ownership, reads the saved problem, role, resume, job description, recent dialogue and solved-problem stats, and locks the Live setup to a single-use token. The mic worklet batches 16 kHz mono PCM. The player schedules 24 kHz replies through the device-rate AudioContext. A failed handshake or closed socket selects Groq. An approximately 800 ms pause commits the fallback recording to Whisper, then the configured Groq model generates a follow-up. The player uses browser speech if Orpheus is unavailable.

By default the worklet stays connected but the interview discards microphone packets during playback and for 220 ms afterward. This keeps speaker echo out of both the live stream and local recordings. **Hold to talk / Interrupt** cuts playback immediately. **Allow voice interruptions** enables hands-free interruption for the current room. Use headphones with this option because sustained loudspeaker feedback can sound like speech.

## Live microphone QA

1. Start the usual authenticated app and database. In desktop Chrome or Edge, open an interview on HTTPS or localhost. Use synthetic resume and job details. Google may retain and review audio and prompts and use them to improve models under its unpaid-service terms, subject to regional exceptions. [Google Gemini API terms](https://ai.google.dev/gemini-api/terms#unpaid-services)
2. Click **Start voice** and grant microphone access. With speakers on, verify that Bunny finishes the reply and the transcript does not contain a duplicate of it as a candidate turn. Answer after listening resumes. Then switch to headphones, enable **Allow voice interruptions**, and speak over a reply. Check that sustained speech stops queued audio.
3. Toggle captions, switch between 3D and the portrait, mute and unmute, then hold and release **Hold to talk / Interrupt**. Check both keyboard and pointer input.
4. In a test deployment, omit the Gemini key or reject the token request. Confirm **Expressive Backup**. Finish a turn and check STT, next-turn and WAV playback. Simulate a 429 from Groq and confirm **Browser Voice**. Check saved captions for vocal tags.
5. Deny mic permission and submit a typed answer. End with a report, open the results and check the transcript and delivery metrics. Repeat using exit without a report and confirm the mic indicator and audio stop.

## Implementation files

Paths are relative to the repository root.

| Part | Files |
| --- | --- |
| Model build and asset | `scripts/build_bunny_glb.py`, `frontend/scripts/export-bunny.mjs`, `frontend/src/components/interview/bunnyRig.mjs`, `frontend/public/models/rabbit.glb` |
| Avatar rendering | `frontend/src/components/InterviewerAvatar.jsx`, `frontend/src/components/interview/ProceduralBunny3D.jsx`, `frontend/src/components/interview/RabbitAvatar.jsx` |
| Interview room and audio | `frontend/src/pages/InterviewRoom.jsx`, `frontend/src/hooks/useBunnyVoiceEngine.js`, `frontend/src/hooks/bunnyVoice.js`, `frontend/public/audio/bunny-capture.js` |
| Authenticated provider routes | `backend/src/routes/interview.routes.js`, `backend/src/controllers/interviewVoice.js`, `backend/src/controllers/interview.controller.js` |
| Persona, context and scoring | `backend/src/utils/interviewConversationalAgent.js`, `backend/src/utils/interviewStats.js`, `backend/src/utils/interviewEvaluator.js`, `backend/src/models/InterviewSession.model.js` |
| Tests | `backend/tests/interviewVoice.test.js`, `frontend/src/hooks/bunnyVoice.test.js`, `frontend/scripts/check-bunny.mjs` |
| Configuration and documentation | `backend/.env.example`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/public/models/README.md` |
