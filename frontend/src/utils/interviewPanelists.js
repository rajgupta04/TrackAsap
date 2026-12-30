export const interviewProfiles = {
  general_sde: {
    role: 'Engineering Mentor',
    style: 'Talk through everyday coding decisions with a teammate who asks for examples and helps you think about testing.',
  },
  resume_interview: {
    role: 'Project Reviewer',
    style: 'Tell the story of a project. Bunny will ask about your own contributions, what you learned and how you knew it worked.',
  },
  backend_interview: {
    role: 'API Engineer',
    style: 'Follow one request from the app to the server. Bunny will ask how data moves and what the user sees.',
  },
  system_design: {
    role: 'Systems Architect',
    style: 'Sketch an app together, starting with what a user needs. Bunny will help you connect the pieces one at a time.',
  },
  dsa_interview: {
    role: 'Coding Coach',
    style: 'Work through a small example out loud. Bunny will follow your reasoning and offer a hint if you get stuck.',
  },
  jd_interview: {
    role: 'Hiring Manager',
    style: 'Connect your experience to the role. Bunny will use the job description to explore realistic day-to-day tasks.',
  },
};

export const levelDescriptions = {
  easy: 'Small examples in plain language, with hints. No scaling or optimization questions.',
  medium: 'Practical problems with one edge case or trade-off at a time.',
  hard: 'Advanced scenarios with constraints, failure cases and competing solutions.',
};

export const INTERVIEW_PANELISTS = [
  {
    id: 'bunny',
    name: 'Bunny',
    shortName: 'Bunny',
    role: 'Engineering Mentor',
    badge: 'ENGINEERING MENTOR',
    gender: 'male',
    color: '#39ff14', // TrackAsap Neon Green
    accentBg: 'bg-neon-green/10 border-neon-green/30 text-neon-green',
    glowColor: 'rgba(57, 255, 20, 0.45)',
    avatarEmoji: '🐰',
    pitch: 1.0,
    rate: 1.02,
    voicePreferences: [
      'ryan online (natural)',
      'guy online (natural)',
      'christopher online (natural)',
      'alex',
      'google us english',
      'daniel',
      'natural',
      'male',
    ],
  },
];

export const getPanelistById = (_id, mode) => {
  const profile = interviewProfiles[mode] || interviewProfiles.general_sde;
  return { ...INTERVIEW_PANELISTS[0], role: profile.role, badge: profile.role.toUpperCase() };
};
