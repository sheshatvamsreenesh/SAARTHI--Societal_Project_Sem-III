export type RoutePath =
  | '/'
  | '/opportunities'
  | '/login'
  | '/register'
  | '/forgot-password'
  | '/dashboard'
  | '/dashboard/opportunities'
  | '/dashboard/applications'
  | '/dashboard/resume'
  | '/dashboard/assessments'
  | '/dashboard/skill-report'
  | '/dashboard/resources'
  | '/dashboard/profile';

export type OpportunityTab = 'recent' | 'featured';

export type OpportunityType = 'Internship' | 'Full-Time' | 'Graduate Trainee' | 'Apprenticeship';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-Site' | 'Not Specified';

export interface Opportunity {
  id: string;
  title: string;
  company: string;
  companyInitials: string;
  companySector: string;
  companyAccent: string;
  type: OpportunityType;
  category: string;
  location: string;
  workMode: WorkMode;
  tabGroup: OpportunityTab;
  postedLabel: string;
  deadlineLabel: string;
  stipendOrCtc: string;
  summary: string;
  responsibilities: string[];
  mandatorySkills: string[];
  preferredSkills: string[];
  eligibilityCriteria: string[];
  applicationInstructions: string[];
  assessmentModuleId: string;
  /** 'sample' = built-in demonstration listing; 'jooble' = live listing from Jooble India; 'company' = posted on SAARTHI by an approved company. */
  source?: 'sample' | 'jooble' | 'company';
  /** Original job board or site named by the listing provider. */
  sourceName?: string;
  /** Original application / listing URL (preserved as provided). */
  originalUrl?: string;
  /** ISO timestamp the provider last updated the listing. */
  postedAt?: string;
  /** ISO timestamp SAARTHI fetched the listing. */
  fetchedAt?: string;
  /** Jooble search the listing came from (used to look it up again from cache). */
  searchKeywords?: string;
  searchLocation?: string;
  /** Skills the listing mentions without saying whether they are required (live listings only). */
  mentionedSkills?: string[];
  /** Listing of an invented demonstration company; never shown as a verified employer. */
  isDemo?: boolean;
  /** True when a company listing is no longer open (closed, unpublished or past its deadline). */
  closed?: boolean;
  /** Experience asked for, in years, when the listing states it. */
  minExperienceYears?: number;
  maxExperienceYears?: number;
  openings?: number;
  durationMonths?: number;
}

export interface OpportunityCategory {
  id: string;
  name: string;
  description: string;
  iconName:
    | 'Code2'
    | 'BrainCircuit'
    | 'PenTool'
    | 'Briefcase'
    | 'Megaphone'
    | 'Landmark'
    | 'Cog'
    | 'FlaskConical'
    | 'Compass';
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export type ApplicationStage =
  | 'Opportunity Selected'
  | 'Resume Matched'
  | 'Assessment Pending'
  | 'Assessment Completed'
  | 'Skill Report Ready';

/** What was sent when the student pressed Submit Application (frozen in the database). */
export interface ApplicationSubmission {
  /** Recorded by an earlier version, before applications were submitted explicitly. */
  legacy: boolean;
  resumeFileName: string | null;
  resumeUploadedAt: string | null;
  overall: EligibilityOverall | null;
  checkedAt: string | null;
  assessment: { score: number; total: number; percentage: number; submittedAt: string | null } | null;
}

/** Recruitment status visible to the student. Internal recruiter notes are never included. */
export interface ApplicationUpdate {
  status: string;
  updatedAt: string | null;
  interviewAt: string | null;
  interviewLink: string;
  interviewVenue: string;
}

export interface StudentApplication {
  id: string;
  opportunityId: string;
  roleTitle: string;
  company: string;
  location: string;
  workMode: WorkMode;
  appliedDate: string;
  currentStage: ApplicationStage;
  eligibilityStatus:
    | 'Meets Baseline Eligibility'
    | 'Partially Eligible'
    | 'Needs Clarification'
    | 'Not Eligible'
    | 'Pending Resume';
  assessmentStatus: 'Not Started' | 'Scheduled' | 'Completed';
  source?: Opportunity['source'];
  isDemo?: boolean;
  moduleId?: string | null;
  /** null = started but never submitted. */
  submittedAt?: string | null;
  submission?: ApplicationSubmission | null;
  recruitment?: ApplicationUpdate | null;
}

export interface ResumeFileDetails {
  fileName: string;
  fileSizeLabel: string;
  fileType: string;
  uploadedAt: string;
  isSample: boolean;
}

export interface ExtractedResumeData {
  candidateName: string;
  email: string;
  phone: string;
  location: string;
  education: {
    degree: string;
    institution: string;
    graduationYear: string;
    cgpaOrGrade: string;
  }[];
  identifiedSkills: string[];
  projectHighlights: string[];
}

export type QuestionType = 'Technical MCQ' | 'Scenario-Based' | 'Core Concept';

export interface AssessmentQuestion {
  id: string;
  type: QuestionType;
  skillTag: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  /** Present only in the local demo bank; live assessments never send answers to the browser. */
  correctIndex?: number;
}

export interface AssessmentModule {
  id: string;
  title: string;
  category: string;
  assessmentTypes: QuestionType[];
  durationMinutes: number;
  totalQuestions: number;
  status: 'Required' | 'Retest Recommended' | 'Available' | 'Completed';
  scheduledLabel: string;
  instructions: string[];
  questions: AssessmentQuestion[];
}

export interface SkillVerificationEntry {
  skill: string;
  claimedInResume: boolean;
  demonstrationLevel: 'Demonstrated' | 'Needs Improvement' | 'Limited Evidence' | 'Not Assessed';
  observedAccuracyLabel: string;
  assessmentModule: string;
  notes: string;
  /** Strongest resume evidence; null when the resume does not show the skill. */
  resumeEvidence?: SkillProficiency | null;
  questionsAttempted?: number;
  correctAnswers?: number;
  recommendation?: string;
}

export interface LearningResource {
  id: string;
  title: string;
  category: string;
  provider: string;
  /** YouTube resources only: the subject they are listed under. */
  subject?: string;
  format: 'Interactive Module' | 'Structured Guide' | 'Practice Set' | 'Documentation' | 'Video';
  duration: string;
  targetSkills: string[];
  description: string;
  status: 'Not Started' | 'In Progress' | 'Completed';
  referenceUrl: string;
}

export interface StudentProfile {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  degree: string;
  branch: string;
  institution: string;
  graduationYear: string;
  cgpa: string;
  careerGoal: string;
  skills: string[];
  linkedinUrl: string;
  githubUrl: string;
  avatarUrl: string;
}

/* ------------------------------------------------------------------------ */
/* Account-mode data (Supabase-backed)                                       */
/* ------------------------------------------------------------------------ */

export type SubscriptionPlan = 'free' | 'premium';

export interface EvidenceMatch {
  skill: string;
  evidence: string;
}

export type EducationLevel = 'doctorate' | 'postgraduate' | 'undergraduate' | 'diploma' | 'class_xii' | 'class_x' | 'other';

export interface ResumeEducationEntry {
  /** Full qualification as written, e.g. "Bachelor of Engineering in Computer Science and Engineering". */
  degree: string;
  institution: string;
  /** Graduation or expected completion year. */
  graduationYear: string;
  cgpaOrGrade: string;
  evidence: string;
  /* V2 fields (absent on resumes parsed before V2). */
  qualification?: string;
  specialization?: string;
  level?: EducationLevel;
  location?: string;
  startYear?: string;
  expected?: boolean;
  cgpa?: string;
  percentage?: string;
}

/** Where in the resume a skill was evidenced. */
export type ResumeEvidenceSource = 'skills' | 'project' | 'experience' | 'certification' | 'education' | 'other';

export type SkillProficiency = 'demonstrated' | 'claimed' | 'learning';

export interface ResumeSkillEvidence {
  skill: string;
  category: string;
  source: ResumeEvidenceSource;
  /** Human label, e.g. "Technical Skills", "Project: Expense Tracker". */
  sourceLabel: string;
  /** Original resume text (kept for traceability). */
  evidence: string;
  matchedText: string;
  /** 'demonstrated' = used in a project, job or certificate; 'claimed' = only listed; 'learning' = still being learned. */
  proficiency?: SkillProficiency;
}

export interface ResumeExperienceEntry {
  title: string;
  company: string;
  location: string;
  duration: string;
  /** Whole months covered by the stated dates, when they can be read. */
  months: number | null;
  responsibilities: string[];
  technologies: string[];
  evidence: string;
}

export interface ResumeProjectEntry {
  title: string;
  description: string;
  /** Technologies the resume lists for the project (canonical names). */
  technologies: string[];
  /** Further skills mentioned in the project description. */
  demonstratedSkills: string[];
  evidence: string;
}

export interface ResumeCertificationEntry {
  name: string;
  issuer: string;
  year: string;
  evidence: string;
}

export interface ParsedResume {
  candidateName: string;
  email: string;
  phone: string;
  location: string;
  education: ResumeEducationEntry[];
  skills: EvidenceMatch[];
  experience: string[];
  projects: string[];
  textQuality: 'good' | 'low';
  characterCount: number;
  /* V2 fields (absent on resumes parsed before V2). */
  parserVersion?: number;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  /** Skills by category, as listed in the resume's skills section. */
  skillsByCategory?: Record<string, string[]>;
  skillEvidence?: ResumeSkillEvidence[];
  experienceEntries?: ResumeExperienceEntry[];
  projectEntries?: ResumeProjectEntry[];
  certifications?: ResumeCertificationEntry[];
  /** Skills the resume says are still being learned. Never counted as proven. */
  learningSkills?: EvidenceMatch[];
  /** Section headings recognised in the resume. */
  sectionsFound?: string[];
}

export interface ResumeRecord {
  id: string;
  fileName: string;
  fileSize: number;
  pageCount: number | null;
  createdAt: string;
  parsed: ParsedResume;
}

export type RequirementKind = 'mandatory' | 'preferred' | 'criterion';
export type RequirementStatus = 'Met' | 'Missing' | 'Unclear';

/** How the listing states a requirement. */
export type RequirementLevel = 'mandatory' | 'preferred' | 'unclear';
export type RequirementCategory = 'skill' | 'education' | 'experience' | 'certification' | 'other' | 'listing';

export interface RequirementEvidence {
  /** Human label of the resume section, e.g. "Technical Skills", "Project: Expense Tracker". */
  source: string;
  text: string;
}

export interface RequirementCheck {
  id: string;
  kind: RequirementKind;
  requirement: string;
  /** 'Met' is shown to students as "Found". */
  status: RequirementStatus;
  evidence: string;
  reason: string;
  /** false for items that do not affect the overall result (preferred skills, informational notes). */
  blocking: boolean;
  /* V2 fields (absent on checks stored before V2). */
  engineVersion?: number;
  level?: RequirementLevel;
  category?: RequirementCategory;
  /** Resume section the main evidence came from. */
  evidenceSource?: string;
  evidenceItems?: RequirementEvidence[];
  /** Listing text the requirement was taken from, or why it applies. */
  listingEvidence?: string;
  /** Strongest resume evidence for a skill. */
  proficiency?: SkillProficiency;
  /** Question bank tags that cover this skill (empty when SAARTHI has no questions for it). */
  assessmentTags?: string[];
  /** Months of experience the listing asks for. */
  minMonths?: number;
}

export type EligibilityOverall = 'eligible' | 'partially_eligible' | 'not_eligible' | 'needs_clarification';

export interface EligibilityResult {
  id?: string;
  opportunityId: string;
  opportunity: Opportunity;
  resumeId: string;
  requirements: RequirementCheck[];
  overall: EligibilityOverall;
  metCount: number;
  missingCount: number;
  unclearCount: number;
  /** Student-provided clarifications for Unclear items, keyed by requirement id. */
  clarifications: Record<string, string>;
  updatedAt?: string;
}

export interface LiveAssessmentQuestion {
  id: string;
  type: QuestionType;
  skillTag: string;
  prompt: string;
  codeSnippet?: string | null;
  options: string[];
}

export interface LiveAssessmentSession {
  attemptId: string;
  moduleId: string;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  violationCount?: number;
  violationLimit?: number;
  questions: LiveAssessmentQuestion[];
}

export interface AssessmentReviewItem {
  questionId: string;
  type: QuestionType;
  skillTag: string;
  prompt: string;
  codeSnippet?: string | null;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface AssessmentSkillResult {
  correct: number;
  total: number;
  answered: number;
}

export interface AssessmentResult {
  attemptId: string;
  moduleId: string;
  score: number;
  total: number;
  percentage: number;
  skillResults: Record<string, AssessmentSkillResult>;
  review: AssessmentReviewItem[];
  autoSubmitted: boolean;
  lateAnswersDiscarded?: boolean;
  submittedAt: string;
}

export interface AssessmentAttemptSummary {
  id: string;
  moduleId: string;
  moduleTitle: string;
  opportunityId: string | null;
  status: 'in_progress' | 'submitted';
  score: number | null;
  total: number | null;
  percentage: number | null;
  skillResults: Record<string, AssessmentSkillResult> | null;
  autoSubmitted: boolean;
  startedAt: string;
  submittedAt: string | null;
}

export interface SavedOpportunity {
  opportunityId: string;
  opportunity: Opportunity;
  savedAt: string;
}

export interface AccountModuleSummary {
  id: string;
  title: string;
  category: string;
  description: string;
  durationMinutes: number;
  questionsPerAttempt: number;
  assessmentTypes: QuestionType[];
  instructions: string[];
  skills: string[];
}

export interface AccountApplication extends StudentApplication {
  assessmentModuleId: string | null;
  opportunity: Opportunity;
}

/** Everything the dashboard needs for a signed-in student, loaded on the server under RLS. */
export interface AccountWorkspaceSnapshot {
  userId: string;
  /** Effective plan: 'premium' for the Premium plan or an unexpired trial (see planAccess). */
  plan: SubscriptionPlan;
  planAccess: import('../lib/plans/access').PlanAccess;
  profile: StudentProfile;
  resumes: ResumeRecord[];
  eligibility: EligibilityResult[];
  applications: AccountApplication[];
  saved: SavedOpportunity[];
  modules: AccountModuleSummary[];
  attempts: AssessmentAttemptSummary[];
  learning: Record<string, LearningResource['status']>;
  /** Set when part of the data could not be loaded (the UI shows a notice instead of sample data). */
  loadError: string | null;
}
