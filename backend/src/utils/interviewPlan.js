export const INTRO_MS = 120_000;

const profiles = {
  general_sde: {
    role: 'Engineering Mentor',
    style: 'Think like a supportive teammate reviewing everyday code. Ask for examples and clear explanations, then explore testing.',
    welcome: "I like hearing how people learn to build things.",
    warmup: "What first got you interested in software?",
    easy: "Imagine a sign-up form. How would you check whether someone left the name field empty?",
    medium: "A sign-up form sometimes adds the same name twice. How would you track down the cause?",
    hard: "Two requests create the same account at the same time. How would you guarantee a single account across retries?",
    guided: [
      "What message would you show if the name was missing?",
      "Would a name made of just spaces count as a real name?",
      "What example would you use to check that a valid name works?",
      "Where would you show the error on the form?",
      "How would you let someone correct their name?",
      "How would you check that the error disappears once they fix it?",
    ],
    hint: "Think of a blank text box. What would you expect the form to do?",
    probe: "Which test would tell you the bug is fixed?",
    challenge: "What happens if the first request succeeds but its reply never reaches the client?",
  },
  resume_interview: {
    role: 'Project Reviewer',
    style: 'Be curious about the story behind a project. Distinguish individual contributions from team work. Use actual resume details when available and never invent experience.',
    welcome: "I love hearing the story behind a project.",
    warmup: "What kind of project do you enjoy working on most?",
    easy: "Pick a project from school, work or a hobby. In everyday words, what does it do?",
    medium: "Choose a project you worked on. What decision did you make that changed how a feature worked?",
    hard: "Which technical choice in your project would you reverse today, given the evidence you have now?",
    guided: [
      "Who would use that project?",
      "What part did you work on yourself?",
      "What would I see first if you gave me a demo?",
      "What tool did you enjoy using on it?",
      "What was one small thing you found tricky?",
      "What would you like to add next?",
    ],
    hint: "Even a class exercise counts. What could someone do with it?",
    probe: "How did you know your change helped the people using it?",
    challenge: "What evidence would distinguish your contribution from the rest of the team's changes?",
  },
  jd_interview: {
    role: 'Hiring Manager',
    style: 'Be practical and job-focused. Connect one responsibility from the job description to a realistic work situation. Without a description use the target role and avoid guessing requirements.',
    welcome: "I like learning what people want from their next role.",
    warmup: "What caught your eye about this role?",
    easy: "Pick one skill mentioned in the role. Where have you tried it, even just in a class or tutorial?",
    medium: "Choose a responsibility in this role. How would you approach your first assignment in that area?",
    hard: "Pick a key responsibility for this role. How would you defend a plan to deliver it with half the expected time?",
    guided: [
      "What did you use that skill for?",
      "What was the first step you took?",
      "What did you find easiest to learn?",
      "Who could you ask if you got stuck?",
      "How would you show a teammate what you made?",
      "What part would you like to practise next?",
    ],
    hint: "Think of one tool you know. What's a small task you can do with it?",
    probe: "How would you agree on a useful first milestone with your manager?",
    challenge: "What would you cut first, and which risk would you explicitly refuse to take?",
  },
  backend_interview: {
    role: 'API Engineer',
    style: 'Trace a request from client to server. Use concrete HTTP examples. Match the level when probing data integrity and failures.',
    welcome: "I enjoy figuring out what happens behind an app.",
    warmup: "What's an app you enjoy using?",
    easy: "Imagine a to-do list app. When you add a task, what information should the app send to the server?",
    medium: "How would you design an API endpoint to add a task to a user's to-do list?",
    hard: "A payment webhook arrives twice before the first request finishes. How would you prevent a second charge?",
    guided: [
      "What would one example task look like?",
      "Where could the server save the task so it's still there tomorrow?",
      "What should the app show after the task is saved?",
      "What should happen if the task name is empty?",
      "How would someone mark a task as done?",
      "What would the app need to know to delete the right task?",
    ],
    hint: "Suppose the task is Buy milk. Which words would you want the server to remember?",
    probe: "What would the client receive if the request had a missing field?",
    challenge: "How would you recover if the charge succeeded just before the server crashed?",
  },
  system_design: {
    role: 'Systems Architect',
    style: 'Sketch a system together, starting with the user journey. Discuss components before bottlenecks. Introduce scale only at the selected level.',
    welcome: "I like sketching how everyday apps fit together.",
    warmup: "What's an app you'd love to build someday?",
    easy: "Let's sketch a notes app for one person. What should they be able to do on the main screen?",
    medium: "How would you design a simple URL shortener that lets someone create and open a short link?",
    hard: "Design a URL shortener serving 50,000 reads per second. How would you keep redirects fast during a regional outage?",
    guided: [
      "What happens when someone taps New note?",
      "What should be saved when they finish writing?",
      "Where could the app keep notes after it closes?",
      "How would someone find an old note?",
      "What should happen if they delete the wrong note?",
      "How would you check that saving a note worked?",
    ],
    hint: "Picture a paper notebook. What is the first thing you'd want to do with a blank page?",
    probe: "Walk me through what happens when someone opens a short link.",
    challenge: "What consistency guarantee would you give for a deleted link during failover?",
  },
  dsa_interview: {
    role: 'Coding Coach',
    style: 'Pair program out loud. Use tiny inputs, ask the candidate to trace an example, and only request formal analysis when the level allows it.',
    welcome: "I like solving puzzles together, one step at a time.",
    warmup: "What language are you most comfortable working in?",
    easy: "Here are three numbers, 4, 2 and 7. How would you find the largest one by looking at them in order?",
    medium: "How would you find the longest substring without repeated characters in one pass?",
    hard: "How would you maintain the median of a sliding window over a stream with duplicates in logarithmic time per update?",
    guided: [
      "Between 4 and 2, which number would you keep?",
      "When you reach 7, what do you compare it with?",
      "What if the list had only the number 5?",
      "What would you return for 3, 3 and 1?",
      "How would you do the same thing to find the smallest number?",
      "Could you describe that as a simple loop in your own words?",
    ],
    hint: "Start by remembering 4. Between 4 and 2, which number would you keep?",
    probe: "Can you trace your approach on the string abba?",
    challenge: "How would you bound memory when expired values stay buried in a heap?",
  },
};

export const levels = {
  easy: 'Beginner. One concrete step at a time in plain language. Accept informal answers. No formal complexity, optimization, distributed systems, concurrency, scale or production constraints. Never raise the difficulty even if they answer well.',
  medium: 'Intermediate. Use a small realistic example. Ask about implementation, one edge case or a straightforward trade-off. No production-scale targets, distributed failures or advanced proofs.',
  hard: 'Advanced. Expect precise reasoning. Probe an invariant, performance limit, failure case or alternative, one at a time. Stay in this interview domain.',
};

export function profileFor(session) {
  return profiles[session.mode] || profiles.general_sde;
}

export function technicalQuestion(session) {
  if (session.technicalQuestion) return session.technicalQuestion;
  if (!session.introEndsAt && session.initialQuestion) return session.initialQuestion;
  return profileFor(session)[session.difficulty || 'medium'];
}

export function inIntro(session) {
  return Boolean(session.introEndsAt && !session.technicalQuestion);
}

export function warmupQuestions(session) {
  const profile = profileFor(session);
  return [
    profile.warmup,
    "What are you hoping to get better at today?",
    "What have you enjoyed learning lately?",
    "When you're learning something new, what helps it click?",
    "What's a small win you're proud of recently?",
    "What kind of team would you enjoy working with?",
    "How would you like me to help if you get stuck?",
    "Is there anything you'd like to know about how we'll do this round?",
    "What would make this practice session feel worthwhile to you?",
  ];
}
