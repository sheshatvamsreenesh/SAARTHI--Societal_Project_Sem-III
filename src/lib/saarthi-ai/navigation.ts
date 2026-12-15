/**
 * SaarthiAI V1: local, deterministic intent matching for dashboard navigation.
 *
 * No AI service, network call or stored data. A query is normalised, matched
 * against explicit phrases and whole-word keywords for each destination, and
 * scored. The best-scoring destination wins; a tie between destinations asks
 * the student to choose, and no match lists what SaarthiAI can open.
 * SaarthiAI never navigates by itself: the UI always asks for confirmation.
 */

export type NavigationIntentId =
  | 'dashboard'
  | 'opportunities'
  | 'applications'
  | 'assessments'
  | 'skill-report'
  | 'resources'
  | 'profile'
  | 'resume';

export interface NavigationIntent {
  id: NavigationIntentId;
  /** Page name used in messages and on the confirmation button ("Open …"). */
  label: string;
  /** Short name used when listing destinations. */
  shortLabel: string;
  /** Existing dashboard route. */
  path: string;
  /** Completes "You can … here." */
  description: string;
  /** Multi-word phrases, matched on word boundaries. Strongest signal. */
  phrases: string[];
  /** Single words, matched as whole words only. */
  keywords: string[];
  /** Words that point here but also elsewhere (weak signal). */
  weakKeywords?: string[];
}

/** Destinations, in tie-break priority order. Paths match src/app/dashboard/*. */
export const NAVIGATION_INTENTS: NavigationIntent[] = [
  {
    id: 'applications',
    label: 'My Applications',
    shortLabel: 'Applications',
    path: '/dashboard/applications',
    description: 'track the opportunities you have applied to and their status',
    phrases: [
      'my applications', 'my application', 'application status', 'applications status', 'applied jobs',
      'applied internships', 'jobs i applied', 'internships i applied', 'where i applied', 'track my application',
      'track applications', 'applied to', 'applied for',
    ],
    keywords: ['applications', 'application', 'applied'],
  },
  {
    id: 'resume',
    label: 'Resume & Analysis',
    shortLabel: 'Resume',
    path: '/dashboard/resume',
    description: 'upload your resume and see how it matches the eligibility requirements of a listing',
    phrases: [
      'upload cv', 'upload my cv', 'upload resume', 'upload my resume', 'resume analysis', 'cv analysis',
      'analyse my resume', 'analyze my resume', 'check my resume', 'eligibility check', 'check eligibility',
      'check my eligibility', 'am i eligible', 'update my resume', 'replace my resume',
    ],
    keywords: ['resume', 'resumes', 'cv', 'cvs', 'eligibility', 'eligible', 'biodata'],
  },
  {
    id: 'assessments',
    label: 'Skill Assessments',
    shortLabel: 'Assessments',
    path: '/dashboard/assessments',
    description: 'take skill assessments and review your past attempts',
    phrases: [
      'take a test', 'take test', 'take the test', 'take an assessment', 'skill test', 'skill tests',
      'skill assessment', 'skill assessments', 'mock test', 'practice test', 'assessment progress',
      'attempt history', 'my attempts', 'give a test', 'start a test', 'start assessment',
    ],
    keywords: ['assessment', 'assessments', 'test', 'tests', 'quiz', 'quizzes', 'exam', 'exams', 'attempt', 'attempts'],
  },
  {
    id: 'skill-report',
    label: 'My Skill Report',
    shortLabel: 'Skill Report',
    path: '/dashboard/skill-report',
    description: 'see the skills you have demonstrated and the ones that need improvement',
    phrases: [
      'skill report', 'skills report', 'my skills', 'my skill', 'verification report', 'skill verification',
      'assessment results', 'test results', 'my results', 'my scores', 'my score', 'pdf report',
      'download report', 'career plan', 'skill gaps', 'skill gap', 'weak skills',
    ],
    keywords: ['report', 'results', 'result', 'scores', 'score', 'skills', 'verified'],
    weakKeywords: ['skill', 'progress'],
  },
  {
    id: 'opportunities',
    label: 'Find Opportunities',
    shortLabel: 'Opportunities',
    path: '/dashboard/opportunities',
    description: 'browse internships and job listings',
    phrases: [
      'find opportunities', 'find internships', 'find jobs', 'find a job', 'find an internship', 'job listings',
      'job openings', 'internship listings', 'search jobs', 'search internships', 'browse jobs',
      'browse opportunities', 'job search', 'apply for a job', 'apply for jobs', 'apply for internships',
      'new opportunities', 'saved opportunities', 'saved jobs', 'placement opportunities',
    ],
    keywords: [
      'opportunities', 'opportunity', 'internships', 'internship', 'jobs', 'job', 'vacancies', 'vacancy',
      'openings', 'listings', 'placements', 'placement', 'hiring', 'roles', 'careers', 'apprenticeship',
    ],
  },
  {
    id: 'resources',
    label: 'Learning Resources',
    shortLabel: 'Learning Resources',
    path: '/dashboard/resources',
    description: 'find free courses and learning material for your skills',
    phrases: [
      'learning resources', 'learning resource', 'learning materials', 'learning material', 'study material',
      'study materials', 'online courses', 'free courses', 'learn new skills', 'improve my skills',
      'improve skills', 'upskill', 'nptel courses', 'swayam courses',
    ],
    keywords: [
      'resources', 'resource', 'courses', 'course', 'learning', 'learn', 'tutorials', 'tutorial', 'nptel', 'swayam',
      'study', 'materials', 'upskilling', 'training',
    ],
  },
  {
    id: 'profile',
    label: 'Student Profile',
    shortLabel: 'Profile',
    path: '/dashboard/profile',
    description: 'view and edit your personal and education details',
    phrases: [
      'my profile', 'edit profile', 'edit my profile', 'update profile', 'update my profile', 'edit details',
      'edit my details', 'update my details', 'personal details', 'personal information', 'my details',
      'my account', 'account settings', 'change my name', 'my education',
    ],
    keywords: ['profile', 'account', 'details', 'settings'],
  },
  {
    id: 'dashboard',
    label: 'Dashboard Overview',
    shortLabel: 'Dashboard',
    path: '/dashboard',
    description: 'see your overview, plan and recent activity',
    phrases: ['main page', 'home page', 'my dashboard', 'go home', 'go back home', 'start page', 'recent activity'],
    keywords: ['dashboard', 'home', 'overview', 'homepage'],
    weakKeywords: ['progress'],
  },
];

/** A phrase scores 2 + its word count, so the longer, more specific phrase wins ("improve my skills" over "my skills"). */
const phraseWeight = (phrase: string) => 2 + phrase.split(' ').length;
const KEYWORD_WEIGHT = 2;
const WEAK_WEIGHT = 1;

export type AssistantReply =
  | { kind: 'empty' }
  | { kind: 'navigate'; intent: NavigationIntent; message: string }
  | { kind: 'already-here'; intent: NavigationIntent; message: string }
  | { kind: 'clarify'; options: NavigationIntent[]; message: string }
  | { kind: 'help'; options: NavigationIntent[]; message: string }
  | { kind: 'unknown'; options: NavigationIntent[]; message: string }
  | { kind: 'off-topic'; options: NavigationIntent[]; message: string };

export const GREETING =
  "Hey! 👋 I'm SaarthiAI, your career navigation assistant. Tell me where you'd like to go in SAARTHI, and I'll help you get there.";

export const SUGGESTED_QUERIES = [
  'Find opportunities',
  'View my applications',
  'Go to assessments',
  'View my skill report',
  'Upload my resume',
  'Open my profile',
  'Learning resources',
];

const DESTINATION_LIST = 'Opportunities, Applications, Assessments, Skill Report, Learning Resources, Resume or Profile';

export const UNKNOWN_MESSAGE = `I'm not sure which page you're looking for. I can help you navigate to ${DESTINATION_LIST}.`;

export const OFF_TOPIC_MESSAGE =
  `SaarthiAI V1 can only help you find your way around SAARTHI, so I can't answer that. I can take you to ${DESTINATION_LIST}.`;

/** Lowercase, strip punctuation and emoji, collapse spaces, and expand a few contractions. */
export function normalizeQuery(raw: string): string {
  return ` ${raw}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\bwhere's\b/g, 'where is')
    .replace(/\bwhat's\b/g, 'what is')
    .replace(/\bcan't\b/g, 'cannot')
    .replace(/\be-?mail\b/g, 'email')
    .replace(/\bc\.v\.?/g, 'cv')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasPhrase(padded: string, phrase: string): boolean {
  return padded.includes(` ${phrase} `);
}

export interface IntentScore {
  intent: NavigationIntent;
  score: number;
  /** True when at least one explicit phrase matched (not only single words). */
  phraseMatched: boolean;
}

/** Scores every destination. Each phrase or keyword counts once; keywords already inside a matched phrase are not counted again. */
export function scoreIntents(query: string): IntentScore[] {
  const norm = normalizeQuery(query);
  const padded = ` ${norm} `;
  const words = new Set(norm.split(' ').filter(Boolean));
  return NAVIGATION_INTENTS.map((intent) => {
    let score = 0;
    let phraseMatched = false;
    const covered = new Set<string>();
    for (const phrase of intent.phrases) {
      if (hasPhrase(padded, phrase)) {
        score += phraseWeight(phrase);
        phraseMatched = true;
        phrase.split(' ').forEach((w) => covered.add(w));
      }
    }
    for (const k of intent.keywords) if (words.has(k) && !covered.has(k)) score += KEYWORD_WEIGHT;
    for (const k of intent.weakKeywords || []) if (words.has(k) && !covered.has(k)) score += WEAK_WEIGHT;
    return { intent, score, phraseMatched };
  });
}

const GREETINGS = new Set(['hi', 'hello', 'hey', 'hii', 'namaste', 'good morning', 'good afternoon', 'good evening', 'hey there', 'hello there', 'hi there']);
const HELP_PHRASES = [
  'help', 'what can you do', 'what do you do', 'how can you help', 'what can i do', 'options', 'menu',
  'show me the options', 'where can i go', 'what pages are there', 'who are you',
];
const THANKS = new Set(['thanks', 'thank you', 'thank you so much', 'thx', 'ok', 'okay', 'ok thanks', 'great', 'cool']);
/** Signals of a general question (advice, facts, writing) rather than a navigation request. */
const OFF_TOPIC_SIGNALS = [
  'what is', 'who is', 'who was', 'why is', 'why do', 'explain', 'write', 'tell me a', 'tell me about', 'joke',
  'weather', 'news', 'capital of', 'meaning of', 'define', 'translate', 'recipe', 'calculate', 'solve', 'code',
  'should i', 'which is better', 'how much', 'salary', 'advice', 'suggest a career', 'best career',
];

/**
 * Turns a student's message into a reply. `currentPath` (optional) lets the
 * assistant say when the student is already on the requested page.
 */
export function interpretQuery(raw: string, currentPath?: string): AssistantReply {
  const norm = normalizeQuery(raw || '');
  if (!norm) return { kind: 'empty' };
  const padded = ` ${norm} `;

  if (GREETINGS.has(norm)) {
    return { kind: 'help', options: NAVIGATION_INTENTS, message: 'Hello! Where would you like to go? Pick a page below or tell me in your own words.' };
  }
  if (THANKS.has(norm)) {
    return { kind: 'help', options: [], message: "You're welcome! Ask me whenever you need to find a page in SAARTHI." };
  }

  const scores = scoreIntents(raw).filter((s) => s.score > 0);
  const best = scores.reduce((m, s) => Math.max(m, s.score), 0);
  const offTopic = OFF_TOPIC_SIGNALS.some((p) => hasPhrase(padded, p));

  // A general or advice question that only shares a word with a page ("Should I study MBA?")
  // is not a navigation request. An explicit phrase ("what is my application status") still is.
  if (offTopic && !scores.some((s) => s.phraseMatched)) {
    return { kind: 'off-topic', options: NAVIGATION_INTENTS, message: OFF_TOPIC_MESSAGE };
  }

  if (best === 0) {
    if (HELP_PHRASES.some((p) => hasPhrase(padded, p))) {
      return { kind: 'help', options: NAVIGATION_INTENTS, message: `I can take you to any of these SAARTHI pages: ${DESTINATION_LIST}. Where would you like to go?` };
    }
    return { kind: 'unknown', options: NAVIGATION_INTENTS, message: UNKNOWN_MESSAGE };
  }

  // Ties keep NAVIGATION_INTENTS order, so options are listed consistently.
  const top = scores.filter((s) => s.score === best).map((s) => s.intent);
  if (top.length > 1) {
    const names = top.map((i) => i.label);
    const list = names.length === 2 ? `${names[0]} or ${names[1]}` : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
    return { kind: 'clarify', options: top, message: `I can help with that. Did you mean ${list}?` };
  }
  return replyForIntent(top[0], currentPath);
}

/** Confirmation reply for a chosen destination (also used when a clarification option is picked). */
export function replyForIntent(intent: NavigationIntent, currentPath?: string): AssistantReply {
  if (currentPath && samePath(currentPath, intent.path)) {
    return { kind: 'already-here', intent, message: `You're already on ${intent.label}. You can ${intent.description} on this page.` };
  }
  return {
    kind: 'navigate',
    intent,
    message: `You can ${intent.description} there. Would you like me to open ${intent.label}?`,
  };
}

function samePath(a: string, b: string): boolean {
  const strip = (p: string) => p.replace(/\/+$/, '') || '/';
  return strip(a) === strip(b);
}

export function intentById(id: NavigationIntentId): NavigationIntent {
  return NAVIGATION_INTENTS.find((i) => i.id === id) as NavigationIntent;
}
