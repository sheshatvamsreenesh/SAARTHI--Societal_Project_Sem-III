import {
  AssessmentModule,
  ExtractedResumeData,
  FaqItem,
  LearningResource,
  Opportunity,
  OpportunityCategory,
  SkillVerificationEntry,
  StudentApplication,
  StudentProfile,
} from '../types/saarthi';

export const HERO_STUDENT_IMAGE =
  '/src/assets/images/hero_indian_student_laptop_1797178155224.jpg';

export const STUDENT_AVATAR_IMAGE =
  '/src/assets/images/student_profile_avatar_1797178154563.jpg';

export const SAMPLE_OPPORTUNITIES: Opportunity[] = [
  {
    id: 'opp-frontend-intern',
    title: 'Junior Frontend Engineer',
    company: 'Navisys Digital Labs',
    companyInitials: 'ND',
    companySector: 'Enterprise Software',
    companyAccent: '#0788F9',
    type: 'Internship',
    category: 'Software Development',
    location: 'Bengaluru, India',
    workMode: 'Hybrid',
    tabGroup: 'recent',
    postedLabel: 'Sample Listing · 2 days ago',
    deadlineLabel: '30 Dec 2026',
    stipendOrCtc: 'Sample Stipend Range',
    summary:
      'Assist the product engineering team in building accessible, responsive web interfaces using React and TypeScript while collaborating with UI/UX designers.',
    responsibilities: [
      'Translate structured design specifications into reusable React and TypeScript components.',
      'Implement client-side state management, form validation, and responsive grid layouts.',
      'Participate in code reviews and write clear component documentation.',
      'Collaborate with backend engineers to integrate REST API responses cleanly.',
    ],
    mandatorySkills: ['HTML & CSS', 'JavaScript', 'React', 'TypeScript', 'Git'],
    preferredSkills: ['Tailwind CSS', 'REST APIs', 'Accessibility Basics'],
    eligibilityCriteria: [
      'Final-year undergraduate or recent graduate in Computer Science or related discipline.',
      'Foundational understanding of component-based frontend architecture.',
      'Availability for a 6-month structured internship program.',
    ],
    applicationInstructions: [
      'Review mandatory and preferred skill requirements carefully.',
      'Upload your current resume to check baseline eligibility.',
      'Complete the aligned frontend skill assessment to verify claimed skills.',
    ],
    assessmentModuleId: 'assess-frontend-core',
  },
  {
    id: 'opp-data-analyst',
    title: 'Associate Data Analyst',
    company: 'Kaveri Analytics Pvt. Ltd.',
    companyInitials: 'KA',
    companySector: 'Decision Intelligence',
    companyAccent: '#0B6BCB',
    type: 'Full-Time',
    category: 'Data Science and AI',
    location: 'Hyderabad, India',
    workMode: 'Hybrid',
    tabGroup: 'recent',
    postedLabel: 'Sample Listing · 3 days ago',
    deadlineLabel: '08 Jan 2027',
    stipendOrCtc: 'Entry-Level Role',
    summary:
      'Analyze structured operational datasets, build clear summary reports, and support data quality checks across client engagements.',
    responsibilities: [
      'Write clean SQL queries to extract, clean, and aggregate relational datasets.',
      'Prepare structured Python notebooks for exploratory data analysis.',
      'Build clear stakeholder summary charts highlighting trend variations.',
      'Document data definitions and validation checks.',
    ],
    mandatorySkills: ['SQL', 'Python', 'Data Analysis', 'Excel'],
    preferredSkills: ['Power BI', 'Statistics', 'Pandas'],
    eligibilityCriteria: [
      'Bachelor degree in Engineering, Mathematics, Statistics, or Commerce.',
      'Strong analytical reasoning and comfort working with tabular data.',
    ],
    applicationInstructions: [
      'Upload your resume for requirement comparison.',
      'Complete the SQL & Data Interpretation skill verification module.',
    ],
    assessmentModuleId: 'assess-data-core',
  },
  {
    id: 'opp-uiux-trainee',
    title: 'Product UI/UX Designer',
    company: 'Sankalp Craft Studios',
    companyInitials: 'SC',
    companySector: 'Digital Product Design',
    companyAccent: '#1D4ED8',
    type: 'Graduate Trainee',
    category: 'UI/UX Design',
    location: 'Pune, India',
    workMode: 'Remote',
    tabGroup: 'recent',
    postedLabel: 'Sample Listing · 4 days ago',
    deadlineLabel: '12 Jan 2027',
    stipendOrCtc: 'Trainee Program',
    summary:
      'Design intuitive user flows, wireframes, and high-clarity web interfaces for education and enterprise SaaS products.',
    responsibilities: [
      'Create low-fidelity wireframes and structured component libraries in Figma.',
      'Conduct usability walkthroughs and organize user feedback notes.',
      'Maintain consistent spacing, typography hierarchy, and accessible color contrast.',
    ],
    mandatorySkills: ['Figma', 'Wireframing', 'User Flows', 'Design Systems'],
    preferredSkills: ['Prototyping', 'WCAG Accessibility', 'HTML & CSS'],
    eligibilityCriteria: [
      'Portfolio or academic case studies demonstrating structured problem solving.',
      'Familiarity with modern responsive grid systems.',
    ],
    applicationInstructions: [
      'Ensure your resume lists design tools and project coursework.',
      'Complete the UI/UX Heuristic & Scenario Evaluation.',
    ],
    assessmentModuleId: 'assess-uiux-core',
  },
  {
    id: 'opp-backend-dev',
    title: 'Software Engineer — Backend',
    company: 'Pragati Cloud Systems',
    companyInitials: 'PC',
    companySector: 'Cloud Infrastructure',
    companyAccent: '#0369A1',
    type: 'Full-Time',
    category: 'Software Development',
    location: 'Chennai, India',
    workMode: 'On-Site',
    tabGroup: 'recent',
    postedLabel: 'Sample Listing · 5 days ago',
    deadlineLabel: '15 Jan 2027',
    stipendOrCtc: 'Graduate Engineer Role',
    summary:
      'Build reliable API endpoints, manage relational schemas, and write maintainable server-side business logic.',
    responsibilities: [
      'Design structured REST API endpoints with input validation and error handling.',
      'Optimize SQL queries and maintain database schema migrations.',
      'Write unit tests for core service modules.',
    ],
    mandatorySkills: ['Node.js', 'SQL', 'REST APIs', 'Data Structures', 'Git'],
    preferredSkills: ['TypeScript', 'Docker', 'PostgreSQL'],
    eligibilityCriteria: [
      'B.E. / B.Tech / MCA in Computer Science or IT.',
      'Demonstrated problem-solving skills in backend development.',
    ],
    applicationInstructions: [
      'Submit resume for mandatory skill eligibility matching.',
      'Take the Backend & Database Concepts assessment.',
    ],
    assessmentModuleId: 'assess-frontend-core',
  },
  {
    id: 'opp-business-analyst',
    title: 'Business Operations Analyst',
    company: 'Artha Advisory Group',
    companyInitials: 'AA',
    companySector: 'Business Consulting',
    companyAccent: '#0284C7',
    type: 'Graduate Trainee',
    category: 'Business and Management',
    location: 'Mumbai, India',
    workMode: 'Hybrid',
    tabGroup: 'featured',
    postedLabel: 'Sample Listing · Featured',
    deadlineLabel: '20 Jan 2027',
    stipendOrCtc: 'Structured Analyst Track',
    summary:
      'Support process mapping, requirement documentation, and operational reporting for cross-functional delivery teams.',
    responsibilities: [
      'Gather workflow requirements and translate them into clear process documents.',
      'Track project milestones and prepare weekly executive summaries.',
      'Analyze operational bottlenecks using spreadsheet models.',
    ],
    mandatorySkills: ['Business Analysis', 'Excel', 'Documentation', 'Communication'],
    preferredSkills: ['SQL', 'Process Mapping', 'Agile Basics'],
    eligibilityCriteria: [
      'Graduates from Management, Economics, or Engineering backgrounds.',
      'Strong structured writing and analytical clarity.',
    ],
    applicationInstructions: [
      'Upload resume to verify academic and analytical prerequisites.',
      'Complete the Case & Scenario Reasoning module.',
    ],
    assessmentModuleId: 'assess-data-core',
  },
  {
    id: 'opp-ml-research',
    title: 'Applied AI Research Intern',
    company: 'Drishti Cognitive Labs',
    companyInitials: 'DC',
    companySector: 'Applied Machine Learning',
    companyAccent: '#0788F9',
    type: 'Internship',
    category: 'Data Science and AI',
    location: 'Bengaluru, India',
    workMode: 'On-Site',
    tabGroup: 'featured',
    postedLabel: 'Sample Listing · Featured',
    deadlineLabel: '22 Jan 2027',
    stipendOrCtc: 'Research Internship',
    summary:
      'Work alongside applied scientists on text classification, evaluation pipelines, and structured NLP benchmarking.',
    responsibilities: [
      'Preprocess text corpora and verify dataset annotation consistency.',
      'Run reproducible model evaluation experiments and log error analyses.',
      'Summarize findings in concise weekly technical notes.',
    ],
    mandatorySkills: ['Python', 'Machine Learning', 'Statistics', 'NLP Basics'],
    preferredSkills: ['PyTorch', 'Scikit-Learn', 'Technical Writing'],
    eligibilityCriteria: [
      'Pursuing B.Tech / M.Tech / M.Sc. with coursework in Probability and Machine Learning.',
    ],
    applicationInstructions: [
      'Compare coursework and project skills against mandatory criteria.',
      'Complete the Applied ML Foundations assessment.',
    ],
    assessmentModuleId: 'assess-data-core',
  },
  {
    id: 'opp-growth-marketing',
    title: 'Digital Marketing Associate',
    company: 'Vistar Commerce India',
    companyInitials: 'VC',
    companySector: 'E-Commerce Enablement',
    companyAccent: '#0E7490',
    type: 'Full-Time',
    category: 'Marketing',
    location: 'Gurugram, India',
    workMode: 'Hybrid',
    tabGroup: 'featured',
    postedLabel: 'Sample Listing · Featured',
    deadlineLabel: '25 Jan 2027',
    stipendOrCtc: 'Associate Track',
    summary:
      'Plan content calendars, track organic search performance, and coordinate campaign landing page experiments.',
    responsibilities: [
      'Monitor keyword visibility and prepare monthly organic acquisition summaries.',
      'Coordinate campaign copy reviews with brand and design teams.',
      'Evaluate funnel drop-offs using structured analytics reports.',
    ],
    mandatorySkills: ['Digital Marketing', 'SEO Basics', 'Content Strategy', 'Analytics'],
    preferredSkills: ['Excel', 'Copywriting', 'A/B Testing'],
    eligibilityCriteria: [
      'Any undergraduate degree with demonstrable campaign or content projects.',
    ],
    applicationInstructions: [
      'Upload resume highlighting marketing coursework or internships.',
      'Complete the Campaign Strategy & Analytics scenario test.',
    ],
    assessmentModuleId: 'assess-uiux-core',
  },
  {
    id: 'opp-finance-assoc',
    title: 'Financial Research Trainee',
    company: 'Samridhi Capital Desk',
    companyInitials: 'SK',
    companySector: 'Financial Research',
    companyAccent: '#1E40AF',
    type: 'Apprenticeship',
    category: 'Finance',
    location: 'Mumbai, India',
    workMode: 'On-Site',
    tabGroup: 'featured',
    postedLabel: 'Sample Listing · Featured',
    deadlineLabel: '28 Jan 2027',
    stipendOrCtc: '12-Month Apprenticeship',
    summary:
      'Assist senior analysts with financial statement modeling, industry benchmarking, and quarterly sector briefs.',
    responsibilities: [
      'Compile historical balance sheet and cash-flow figures into structured templates.',
      'Verify ratio calculations and prepare sector comparison briefs.',
      'Support quarterly presentation deck updates.',
    ],
    mandatorySkills: ['Financial Accounting', 'Excel', 'Ratio Analysis', 'Data Accuracy'],
    preferredSkills: ['Financial Modeling', 'Business Writing', 'PowerPoint'],
    eligibilityCriteria: [
      'B.Com / BBA / Economics or CFA Level 1 candidates.',
    ],
    applicationInstructions: [
      'Upload your resume for qualification screening.',
      'Attempt the Quantitative & Accounting Fundamentals module.',
    ],
    assessmentModuleId: 'assess-data-core',
  },
];

export const OPPORTUNITY_CATEGORIES: OpportunityCategory[] = [
  {
    id: 'cat-software',
    name: 'Software Development',
    description: 'Frontend, backend, full-stack, and application engineering tracks.',
    iconName: 'Code2',
  },
  {
    id: 'cat-data-ai',
    name: 'Data Science and AI',
    description: 'Data analytics, machine learning, and applied quantitative roles.',
    iconName: 'BrainCircuit',
  },
  {
    id: 'cat-design',
    name: 'UI/UX Design',
    description: 'Interface architecture, user research, and product design paths.',
    iconName: 'PenTool',
  },
  {
    id: 'cat-business',
    name: 'Business and Management',
    description: 'Operations analysis, product coordination, and business strategy.',
    iconName: 'Briefcase',
  },
  {
    id: 'cat-marketing',
    name: 'Marketing',
    description: 'Growth operations, organic search, and digital brand communication.',
    iconName: 'Megaphone',
  },
  {
    id: 'cat-finance',
    name: 'Finance',
    description: 'Financial research, accounting analysis, and risk operations.',
    iconName: 'Landmark',
  },
  {
    id: 'cat-engineering',
    name: 'Engineering',
    description: 'Core systems, embedded engineering, and industrial quality roles.',
    iconName: 'Cog',
  },
  {
    id: 'cat-research',
    name: 'Research',
    description: 'Academic R&D fellowships, technical documentation, and policy labs.',
    iconName: 'FlaskConical',
  },
  {
    id: 'cat-other',
    name: 'Other Opportunities',
    description: 'Cross-disciplinary fellowships, training tracks, and apprenticeships.',
    iconName: 'Compass',
  },
];

export const LANDING_FAQS: FaqItem[] = [
  {
    id: 'faq-account',
    question: 'How do I create an account?',
    answer:
      'Click Register in the top navigation bar and enter your academic email, name, and password. Once authentication is connected to a live backend, you will receive confirmation to access your student workspace and save progress across sessions.',
  },
  {
    id: 'faq-resume',
    question: 'How do I upload my resume?',
    answer:
      'Open the Resume Upload & Analysis workspace from your dashboard or directly from an opportunity details page. You can drag and drop or browse a PDF, DOC, or DOCX resume (up to 5 MB) to extract qualifications and skills.',
  },
  {
    id: 'faq-eligibility',
    question: 'How does resume eligibility matching work?',
    answer:
      'SAARTHI extracts stated education, qualifications, and skills from your uploaded resume and compares them side-by-side against an opportunity’s mandatory and preferred requirements. Missing mandatory criteria are highlighted transparently before you proceed.',
  },
  {
    id: 'faq-assessments',
    question: 'How are skills assessed?',
    answer:
      'Instead of relying solely on keywords in a resume, SAARTHI provides structured timed assessments combining technical multiple-choice questions, scenario-based problem solving, and core conceptual checks aligned with the role.',
  },
  {
    id: 'faq-report',
    question: 'How can I view my skill verification report?',
    answer:
      'After completing an assessment module, open My Skill Report in the student sidebar. The report separates skills claimed in your resume, skills demonstrated in assessments, areas needing improvement, and skills not yet assessed.',
  },
  {
    id: 'faq-track',
    question: 'How do I track my applications?',
    answer:
      'The My Applications view and Dashboard Overview display your stage-by-stage progress tracker—from selecting an opportunity and matching your resume to completing assessments and reviewing your verification report.',
  },
];

export const SAMPLE_STUDENT_PROFILE: StudentProfile = {
  fullName: 'Aarav Kulkarni',
  email: 'aarav.kulkarni@example.edu.in',
  phone: '+91 98200 11223',
  city: 'Pune',
  state: 'Maharashtra',
  degree: 'B.Tech',
  branch: 'Computer Science & Engineering',
  institution: 'Pune Institute of Engineering & Technology (Demo)',
  graduationYear: '2027',
  cgpa: '8.4 / 10',
  careerGoal: 'Frontend & Product Engineering',
  skills: ['HTML & CSS', 'JavaScript', 'React', 'Git', 'SQL', 'Figma'],
  linkedinUrl: 'https://linkedin.com/in/demo-student-profile',
  githubUrl: 'https://github.com/demo-student-profile',
  avatarUrl: STUDENT_AVATAR_IMAGE,
};

export const SAMPLE_EXTRACTED_RESUME: ExtractedResumeData = {
  candidateName: 'Aarav Kulkarni',
  email: 'aarav.kulkarni@example.edu.in',
  phone: '+91 98200 11223',
  location: 'Pune, Maharashtra',
  education: [
    {
      degree: 'B.Tech in Computer Science & Engineering',
      institution: 'Pune Institute of Engineering & Technology (Sample)',
      graduationYear: '2023 – 2027',
      cgpaOrGrade: '8.4 / 10 CGPA',
    },
    {
      degree: 'Higher Secondary Certificate (Class XII)',
      institution: 'Modern Junior College, Pune (Sample)',
      graduationYear: '2023',
      cgpaOrGrade: '91.2%',
    },
  ],
  identifiedSkills: [
    'HTML & CSS',
    'JavaScript',
    'React',
    'Git',
    'SQL',
    'Tailwind CSS',
    'REST APIs',
  ],
  projectHighlights: [
    'Campus Event Scheduler — Responsive React web interface with local filtering and accessible keyboard navigation.',
    'Library Inventory Schema — Normalized SQL database schema with query reporting scripts.',
  ],
};

export const SAMPLE_APPLICATIONS: StudentApplication[] = [
  {
    id: 'app-1',
    opportunityId: 'opp-frontend-intern',
    roleTitle: 'Junior Frontend Engineer',
    company: 'Navisys Digital Labs',
    location: 'Bengaluru, India',
    workMode: 'Hybrid',
    appliedDate: 'Demo · 10 Dec 2026',
    currentStage: 'Assessment Pending',
    eligibilityStatus: 'Partially Eligible',
    assessmentStatus: 'Scheduled',
  },
  {
    id: 'app-2',
    opportunityId: 'opp-data-analyst',
    roleTitle: 'Associate Data Analyst',
    company: 'Kaveri Analytics Pvt. Ltd.',
    location: 'Hyderabad, India',
    workMode: 'Hybrid',
    appliedDate: 'Demo · 06 Dec 2026',
    currentStage: 'Skill Report Ready',
    eligibilityStatus: 'Meets Baseline Eligibility',
    assessmentStatus: 'Completed',
  },
  {
    id: 'app-3',
    opportunityId: 'opp-uiux-trainee',
    roleTitle: 'Product UI/UX Designer',
    company: 'Sankalp Craft Studios',
    location: 'Pune, India',
    workMode: 'Remote',
    appliedDate: 'Demo · 02 Dec 2026',
    currentStage: 'Resume Matched',
    eligibilityStatus: 'Pending Resume',
    assessmentStatus: 'Not Started',
  },
];

export const SAMPLE_ASSESSMENTS: AssessmentModule[] = [
  {
    id: 'assess-frontend-core',
    title: 'Frontend Engineering & TypeScript Verification',
    category: 'Software Development',
    assessmentTypes: ['Technical MCQ', 'Scenario-Based', 'Core Concept'],
    durationMinutes: 15,
    totalQuestions: 5,
    status: 'Scheduled',
    scheduledLabel: 'Recommended for Junior Frontend Engineer',
    instructions: [
      'This demonstration module contains 5 structured questions across Technical MCQs, Scenario-Based reasoning, and Core Concepts.',
      'A countdown timer runs while the assessment is active. You may navigate freely between questions and mark items for review before submitting.',
      'Results update your demonstration Skill Verification Report only and do not imply employer shortlisting.',
    ],
    questions: [
      {
        id: 'q-fe-1',
        type: 'Technical MCQ',
        skillTag: 'React',
        prompt:
          'In React, why should list items rendered via Array.map() use a stable unique key rather than the array index when items can be reordered or filtered?',
        options: [
          'Array indices cause TypeScript compilation errors in strict mode.',
          'Stable keys allow React reconciliation to track item identity accurately and preserve component state.',
          'Array indices prevent CSS Grid and Flexbox rules from applying.',
          'React requires keys to be hexadecimal strings generated by the server.',
        ],
        correctIndex: 1,
      },
      {
        id: 'q-fe-2',
        type: 'Core Concept',
        skillTag: 'TypeScript',
        prompt:
          'Which TypeScript feature allows a function to preserve the exact type relationship between its input argument and return value without losing type safety?',
        options: [
          'Using the any type on parameters',
          'Generic type parameters (<T>)',
          'Non-null assertion operators (!)',
          'Global namespace declarations',
        ],
        correctIndex: 1,
      },
      {
        id: 'q-fe-3',
        type: 'Scenario-Based',
        skillTag: 'JavaScript',
        prompt:
          'A search input triggers an API filter request on every keystroke, causing older slow responses to overwrite newer results. What is the cleanest frontend fix?',
        options: [
          'Disable the search input while typing.',
          'Debounce user input and cancel stale requests using AbortController.',
          'Store every response inside window.localStorage.',
          'Reload the entire page on each character change.',
        ],
        correctIndex: 1,
      },
      {
        id: 'q-fe-4',
        type: 'Core Concept',
        skillTag: 'HTML & CSS',
        prompt:
          'Which practice best supports keyboard-only navigation and screen reader clarity for an accordion FAQ control?',
        options: [
          'Using a clickable <div> with no role attribute',
          'Using a native <button> with aria-expanded and aria-controls attributes',
          'Hiding focus outlines with outline: none globally',
          'Rendering the answer inside a CSS ::after pseudo-element',
        ],
        correctIndex: 1,
      },
      {
        id: 'q-fe-5',
        type: 'Technical MCQ',
        skillTag: 'Git',
        prompt:
          'Before merging a feature branch into main in a collaborative repository, which command safely updates your local branch with the latest remote commits without rewriting shared history on main?',
        options: [
          'git push --force origin main',
          'git fetch origin followed by git merge or git rebase on your local feature branch',
          'git reset --hard HEAD~5',
          'Deleting the .git folder and re-initializing',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 'assess-data-core',
    title: 'SQL, Data Analysis & Reasoning Module',
    category: 'Data Science and AI',
    assessmentTypes: ['Technical MCQ', 'Scenario-Based', 'Core Concept'],
    durationMinutes: 12,
    totalQuestions: 4,
    status: 'Completed',
    scheduledLabel: 'Completed in Demo Workspace',
    instructions: [
      'Covers foundational SQL querying, aggregation logic, and analytical interpretation scenarios.',
      'Use this module to evaluate core readiness for analyst and research trainee tracks.',
    ],
    questions: [
      {
        id: 'q-da-1',
        type: 'Technical MCQ',
        skillTag: 'SQL',
        prompt:
          'Which SQL clause filters grouped aggregate results AFTER GROUP BY has been evaluated?',
        options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
        correctIndex: 1,
      },
      {
        id: 'q-da-2',
        type: 'Scenario-Based',
        skillTag: 'Data Analysis',
        prompt:
          'A salary dataset contains two extreme outlier values far higher than the rest of the sample. Which central tendency metric gives the most representative typical value?',
        options: ['Arithmetic Mean', 'Median', 'Range', 'Variance'],
        correctIndex: 1,
      },
      {
        id: 'q-da-3',
        type: 'Core Concept',
        skillTag: 'Python',
        prompt:
          'In pandas, what is the primary difference between loc[] and iloc[] when indexing a DataFrame?',
        options: [
          'loc[] is label-based while iloc[] is integer position-based.',
          'iloc[] works only on CSV files while loc[] works on JSON.',
          'loc[] mutates the database directly.',
          'There is no functional difference between them.',
        ],
        correctIndex: 0,
      },
      {
        id: 'q-da-4',
        type: 'Scenario-Based',
        skillTag: 'Excel',
        prompt:
          'You need to look up a candidate’s city from a table where the lookup key is in the third column and the return value is in the first column. Which formula approach handles leftward lookups cleanly?',
        options: ['Standard VLOOKUP without helper columns', 'INDEX / MATCH or XLOOKUP', 'CONCATENATE', 'COUNTIF'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 'assess-uiux-core',
    title: 'UI/UX Design Principles & Flow Verification',
    category: 'UI/UX Design',
    assessmentTypes: ['Scenario-Based', 'Core Concept'],
    durationMinutes: 10,
    totalQuestions: 3,
    status: 'Available',
    scheduledLabel: 'Open for Practice & Verification',
    instructions: [
      'Evaluates user flow clarity, visual hierarchy, and accessibility decision-making.',
    ],
    questions: [
      {
        id: 'q-ux-1',
        type: 'Core Concept',
        skillTag: 'Design Systems',
        prompt:
          'What is the minimum recommended WCAG AA contrast ratio for normal-sized body text on a light background?',
        options: ['2.0 : 1', '3.0 : 1', '4.5 : 1', '1.5 : 1'],
        correctIndex: 2,
      },
      {
        id: 'q-ux-2',
        type: 'Scenario-Based',
        skillTag: 'User Flows',
        prompt:
          'Students frequently abandon a multi-step resume upload form when validation errors appear only after clicking the final Submit button. What UX improvement addresses this directly?',
        options: [
          'Remove validation completely.',
          'Provide clear inline field-level feedback and accepted file format guidance upfront.',
          'Hide error messages inside browser developer tools.',
          'Require users to re-upload their file on every step.',
        ],
        correctIndex: 1,
      },
      {
        id: 'q-ux-3',
        type: 'Core Concept',
        skillTag: 'Figma',
        prompt:
          'Why are Auto Layout and spacing tokens preferred over manual pixel nudging when preparing UI screens for engineering handoff?',
        options: [
          'They automatically deploy backend APIs.',
          'They enforce predictable padding, gap consistency, and responsive resizing across breakpoints.',
          'They convert vector icons into video files.',
          'They eliminate the need for typography scales.',
        ],
        correctIndex: 1,
      },
    ],
  },
];

export const SAMPLE_SKILL_REPORT: SkillVerificationEntry[] = [
  {
    skill: 'HTML & CSS',
    claimedInResume: true,
    demonstrationLevel: 'Demonstrated',
    observedAccuracyLabel: '4 / 4 concepts verified in demo',
    assessmentModule: 'Frontend Engineering & TypeScript Verification',
    notes: 'Strong grasp of semantic controls and responsive layout rules.',
  },
  {
    skill: 'React',
    claimedInResume: true,
    demonstrationLevel: 'Demonstrated',
    observedAccuracyLabel: 'Verified in core module',
    assessmentModule: 'Frontend Engineering & TypeScript Verification',
    notes: 'Clear understanding of reconciliation keys and state flow.',
  },
  {
    skill: 'SQL',
    claimedInResume: true,
    demonstrationLevel: 'Demonstrated',
    observedAccuracyLabel: 'Verified in analyst module',
    assessmentModule: 'SQL, Data Analysis & Reasoning Module',
    notes: 'Accurate distinction between row-level and grouped filtering.',
  },
  {
    skill: 'JavaScript',
    claimedInResume: true,
    demonstrationLevel: 'Needs Improvement',
    observedAccuracyLabel: 'Async race-condition scenario flagged',
    assessmentModule: 'Frontend Engineering & TypeScript Verification',
    notes: 'Review request cancellation patterns (AbortController) and debouncing.',
  },
  {
    skill: 'TypeScript',
    claimedInResume: false,
    demonstrationLevel: 'Not Assessed',
    observedAccuracyLabel: 'Not yet completed',
    assessmentModule: 'Frontend Engineering & TypeScript Verification',
    notes: 'Required as a mandatory skill for Junior Frontend Engineer.',
  },
  {
    skill: 'Git',
    claimedInResume: true,
    demonstrationLevel: 'Not Assessed',
    observedAccuracyLabel: 'Pending module completion',
    assessmentModule: 'Frontend Engineering & TypeScript Verification',
    notes: 'Claimed in resume; complete module to verify branch workflows.',
  },
  {
    skill: 'Figma',
    claimedInResume: true,
    demonstrationLevel: 'Not Assessed',
    observedAccuracyLabel: 'Pending UI/UX module',
    assessmentModule: 'UI/UX Design Principles & Flow Verification',
    notes: 'Available in Assessment Workspace.',
  },
];

export const SAMPLE_LEARNING_RESOURCES: LearningResource[] = [
  {
    id: 'res-ts-foundations',
    title: 'TypeScript Type System & Generics Handbook',
    category: 'Software Development',
    provider: 'TypeScript Open Docs',
    format: 'Documentation',
    duration: '2.5 hrs · Self-paced',
    targetSkills: ['TypeScript', 'JavaScript'],
    description:
      'Structured guide covering interfaces, union narrowing, and generic functions directly aligned with frontend engineering roles.',
    status: 'In Progress',
    referenceUrl: 'https://www.typescriptlang.org/docs/',
  },
  {
    id: 'res-async-js',
    title: 'Asynchronous JavaScript & Request Cancellation Patterns',
    category: 'Software Development',
    provider: 'MDN Web Curriculum',
    format: 'Structured Guide',
    duration: '1.5 hrs · 4 exercises',
    targetSkills: ['JavaScript', 'REST APIs'],
    description:
      'Practical patterns for debouncing search queries, handling fetch timeouts, and preventing stale state updates.',
    status: 'Not Started',
    referenceUrl: 'https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Asynchronous',
  },
  {
    id: 'res-sql-joins',
    title: 'Relational Querying, Aggregations & Window Functions',
    category: 'Data Science and AI',
    provider: 'SAARTHI Curated Practice Track',
    format: 'Practice Set',
    duration: '3 hrs · 12 queries',
    targetSkills: ['SQL', 'Data Analysis'],
    description:
      'Hands-on SQL drills covering GROUP BY, HAVING, multi-table joins, and analytical summary checks.',
    status: 'Completed',
    referenceUrl: 'https://www.postgresql.org/docs/current/tutorial.html',
  },
  {
    id: 'res-ux-accessibility',
    title: 'Accessible Interface Design & WCAG Contrast Standards',
    category: 'UI/UX Design',
    provider: 'W3C WAI Fundamentals',
    format: 'Interactive Module',
    duration: '2 hrs · Guided checklist',
    targetSkills: ['Design Systems', 'Figma', 'HTML & CSS'],
    description:
      'Learn keyboard focus visibility, semantic labeling, and color contrast requirements for production web apps.',
    status: 'Not Started',
    referenceUrl: 'https://www.w3.org/WAI/fundamentals/',
  },
  {
    id: 'res-git-collab',
    title: 'Collaborative Git Branching & Pull Request Etiquette',
    category: 'Software Development',
    provider: 'Pro Git Reference',
    format: 'Structured Guide',
    duration: '1 hr · Quick reference',
    targetSkills: ['Git'],
    description:
      'Safe branching, conflict resolution, and commit hygiene expected in engineering internships.',
    status: 'Not Started',
    referenceUrl: 'https://git-scm.com/book/en/v2',
  },
  {
    id: 'res-interview-prep',
    title: 'Structured Technical & Behavioral Communication Guide',
    category: 'Business and Management',
    provider: 'SAARTHI Career Readiness Notes',
    format: 'Structured Guide',
    duration: '1.5 hrs · Case prompts',
    targetSkills: ['Communication', 'Documentation'],
    description:
      'Prepare concise project walkthroughs explaining problem context, trade-offs, and verified outcomes.',
    status: 'In Progress',
    referenceUrl: 'https://developer.mozilla.org/en-US/docs/Learn',
  },
];
