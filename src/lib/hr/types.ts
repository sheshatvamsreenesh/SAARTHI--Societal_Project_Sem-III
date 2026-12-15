/** HR portal types shared by server and client code. */
export type CompanyStatus = 'pending' | 'email_verified' | 'under_review' | 'approved' | 'rejected';
export type MembershipStatus = 'pending' | 'approved' | 'rejected';
export type OpportunityStatus = 'draft' | 'published' | 'closed';

export const RECRUITMENT_STATUSES = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Rejected',
  'Selected',
] as const;
export type RecruitmentStatus = (typeof RECRUITMENT_STATUSES)[number];

export const EMPLOYMENT_TYPES = ['Internship', 'Full-Time', 'Graduate Trainee', 'Apprenticeship'] as const;
export const WORK_MODES = ['On-Site', 'Hybrid', 'Remote', 'Not Specified'] as const;

export interface HrCompany {
  id: string;
  name: string;
  website: string;
  websiteDomain: string;
  emailDomain: string;
  domainMatch: boolean;
  industry: string;
  description: string;
  location: string;
  status: CompanyStatus;
  reviewNote: string;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface HrMembership {
  fullName: string;
  email: string;
  designation: string;
  phone: string;
  role: 'owner' | 'recruiter';
  status: MembershipStatus;
}

export interface HrAccountStatus {
  company: HrCompany;
  membership: HrMembership;
  approved: boolean;
}

export interface CompanyOpportunityRow {
  id: string;
  company_id: string;
  title: string;
  description: string;
  category: string;
  mandatory_skills: string[];
  preferred_skills: string[];
  experience: string;
  qualification: string;
  location: string;
  work_mode: string;
  employment_type: string;
  stipend_or_ctc: string;
  application_deadline: string | null;
  status: OpportunityStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Shape returned by public_company_opportunities(). */
export interface PublicCompanyOpportunity {
  id: string;
  title: string;
  description: string;
  category: string;
  mandatorySkills: string[];
  preferredSkills: string[];
  experience: string;
  qualification: string;
  location: string;
  workMode: string;
  employmentType: string;
  stipendOrCtc: string;
  applicationDeadline: string | null;
  publishedAt: string | null;
  companyName: string;
  companyWebsite: string;
  companyIndustry: string;
}

export interface CandidateRow {
  applicationId: string;
  opportunityId: string;
  opportunityTitle: string;
  candidateName: string;
  appliedAt: string;
  applicationStage: string;
  eligibilityStatus: string;
  eligibilityOverall: 'eligible' | 'partially_eligible' | 'not_eligible' | 'needs_clarification' | null;
  metCount: number | null;
  missingCount: number | null;
  unclearCount: number | null;
  assessmentStatus: string;
  assessmentScore: number | null;
  assessmentTotal: number | null;
  assessmentPercentage: number | null;
  recruitmentStatus: RecruitmentStatus;
  reviewUpdatedAt: string | null;
}

export interface CandidateDetail {
  application: {
    id: string;
    appliedAt: string;
    updatedAt: string;
    stage: string;
    eligibilityStatus: string;
    assessmentStatus: string;
    assessmentModuleId: string | null;
  };
  opportunity: {
    id: string;
    title: string;
    mandatorySkills: string[];
    preferredSkills: string[];
    experience: string;
    qualification: string;
    status: OpportunityStatus;
  };
  candidate: {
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
    linkedinUrl: string;
    githubUrl: string;
  };
  eligibility: {
    overall: NonNullable<CandidateRow['eligibilityOverall']>;
    requirements: import('../../types/saarthi').RequirementCheck[];
    metCount: number;
    missingCount: number;
    unclearCount: number;
    clarifications: Record<string, string>;
    checkedAt: string;
  } | null;
  resume: {
    fileName: string;
    uploadedAt: string;
    parsed: Partial<import('../../types/saarthi').ParsedResume>;
  } | null;
  assessments: {
    moduleId: string;
    moduleTitle: string | null;
    score: number | null;
    total: number | null;
    percentage: number | null;
    skillResults: Record<string, import('../../types/saarthi').AssessmentSkillResult> | null;
    autoSubmitted: boolean;
    submittedAt: string | null;
  }[];
  review: { status: RecruitmentStatus; notes: string; updatedAt: string | null };
}
