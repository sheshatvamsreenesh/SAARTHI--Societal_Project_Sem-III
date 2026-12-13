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

export type WorkMode = 'Remote' | 'Hybrid' | 'On-Site';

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

export interface StudentApplication {
  id: string;
  opportunityId: string;
  roleTitle: string;
  company: string;
  location: string;
  workMode: WorkMode;
  appliedDate: string;
  currentStage: ApplicationStage;
  eligibilityStatus: 'Meets Baseline Eligibility' | 'Partially Eligible' | 'Pending Resume';
  assessmentStatus: 'Not Started' | 'Scheduled' | 'Completed';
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
  correctIndex: number;
}

export interface AssessmentModule {
  id: string;
  title: string;
  category: string;
  assessmentTypes: QuestionType[];
  durationMinutes: number;
  totalQuestions: number;
  status: 'Scheduled' | 'Available' | 'Completed';
  scheduledLabel: string;
  instructions: string[];
  questions: AssessmentQuestion[];
}

export interface SkillVerificationEntry {
  skill: string;
  claimedInResume: boolean;
  demonstrationLevel: 'Demonstrated' | 'Needs Improvement' | 'Not Assessed';
  observedAccuracyLabel: string;
  assessmentModule: string;
  notes: string;
}

export interface LearningResource {
  id: string;
  title: string;
  category: string;
  provider: string;
  format: 'Interactive Module' | 'Structured Guide' | 'Practice Set' | 'Documentation';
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
