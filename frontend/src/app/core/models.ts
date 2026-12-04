// Types of the API contract. See docs/api.md.

export type Role = 'APPLICANT' | 'RECRUITER';
export type TaskStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type MatchStatus = 'MATCHED' | 'PARTIALLY_MATCHED' | 'NOT_DEMONSTRATED' | 'UNVERIFIABLE';
export type RequirementCategory = 'SKILL' | 'EXPERIENCE' | 'EDUCATION' | 'CERTIFICATION';
export type Importance = 'REQUIRED' | 'PREFERRED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
export type JobStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type ApplicationStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'REJECTED' | 'ACCEPTED';
export type ResourceType =
  | 'CV' | 'JOB_REQUIREMENTS' | 'ANALYSIS' | 'ROADMAP' | 'EVALUATION' | 'COMPARISON' | 'APPLICATION' | 'PING';

export interface ApiError {
  code: string;
  message: string;
  details: Record<string, string>;
}

export interface TaskError {
  code: string;
  message: string;
}

/** Anything processed in the background. */
export interface AsyncResource {
  id: string;
  status: TaskStatus;
  error: TaskError | null;
}

export interface StatusEvent {
  resourceType: ResourceType;
  id: string;
  status: string;
  jobId: string | null;
  error: TaskError | null;
  at: string;
}

export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string | null;
  phone: string | null;
  links: string[];
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Requirement {
  id: string;
  name: string;
  category: RequirementCategory;
  importance: Importance;
  domain: string | null;
}

export interface Match extends Requirement {
  requirementId: string;
  status: MatchStatus;
  evidence: string | null;
  evidenceVerified: boolean;
  explanation: string;
}

export interface ScoreGroup {
  matched: number;
  partial: number;
  notDemonstrated: number;
  unverifiable: number;
  total: number;
}

export interface Score {
  coverage: number;
  required: ScoreGroup;
  preferred: ScoreGroup;
  explanation: string;
}

export interface CandidateProfile {
  name: string | null;
  headline: string | null;
  totalExperienceYears: number | null;
  skills: { name: string; domain: string | null; evidence: string | null }[];
  experience: {
    title: string; company: string | null; startDate: string | null; endDate: string | null;
    current: boolean; summary: string | null;
  }[];
  education: { qualification: string; institution: string | null; year: number | null }[];
  certifications: string[];
  projects: { name: string; summary: string | null; skills: string[] }[];
  domains: string[];
}

export interface SecurityFlag {
  type: string;
  excerpt: string;
  action: string;
}

export interface TimelineFlag {
  type: 'EMPLOYMENT_GAP' | 'OVERLAPPING_ROLES' | 'INVALID_DATES';
  message: string;
  from: string | null;
  to: string | null;
}

export interface Company {
  id: string;
  name: string;
  logoUrl: string | null;
  description: string | null;
  industry: string | null;
  website: string | null;
  location: string | null;
  contactEmail: string | null;
  openJobs?: number;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  responsibilities: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  qualifications: string | null;
  experience: string | null;
  employmentType: EmploymentType;
  location: string | null;
  category: string | null;
  deadline: string | null;
  status: JobStatus;
  publishedAt: string | null;
  company: Pick<Company, 'id' | 'name' | 'logoUrl' | 'location'> | null;
  requirementsStatus: TaskStatus;
  requirements: Requirement[];
  applicationCount?: number;
  candidateCount?: number;
}

export interface Cv extends AsyncResource {
  fileName: string;
  uploadedAt: string;
  profile: CandidateProfile | null;
  securityFlags: SecurityFlag[];
  timelineFlags: TimelineFlag[];
}

export interface Analysis extends AsyncResource {
  createdAt: string;
  cv: { id: string; fileName: string };
  job: { id: string; title: string; companyName: string | null; custom: boolean };
  score: Score | null;
  matches: Match[];
  strengths: string[];
  improvements: string[];
  recommendations: string[];
  cvSuggestions: string[];
  outdated: boolean;
}

export interface RoadmapMilestone {
  title: string;
  startWeek: number;
  endWeek: number;
  requirementIds: string[];
  topics: string[];
  prerequisites: string[];
  exercises: string[];
  outcomes: string[];
  checkpoint: string;
}

export interface RoadmapProject {
  title: string;
  description: string;
  closesRequirementIds: string[];
  deliverables: string[];
  resumeBullet: string;
}

export interface Roadmap extends AsyncResource {
  analysisId: string;
  weeks: number;
  hoursPerWeek: number | null;
  objectives: string[];
  milestones: RoadmapMilestone[];
  projects: RoadmapProject[];
  disclaimer: string;
}

export interface Application {
  id: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
  job: { id: string; title: string; companyName: string };
  cv: { id: string; fileName: string };
}

export interface Evaluation extends AsyncResource {
  jobId: string;
  source: 'APPLICATION' | 'DIRECT_UPLOAD';
  applicationId: string | null;
  candidateName: string | null;
  fileName: string;
  profile: CandidateProfile | null;
  score: Score | null;
  matches: Match[];
  strengths: string[];
  pointsToVerify: string[];
  interviewQuestions: string[];
  securityFlags: SecurityFlag[];
  timelineFlags: TimelineFlag[];
  outdated: boolean;
}

export interface Comparison extends AsyncResource {
  jobId: string;
  requirements: Requirement[];
  candidates: { evaluationId: string; name: string; coverage: number; rank: number }[];
  matrix: { requirementId: string; cells: { evaluationId: string; status: MatchStatus; evidence: string | null }[] }[];
  recommendation: { evaluationId: string; name: string; reasoning: string } | null;
  summary: string | null;
  similarities: string[];
  differences: string[];
  tradeOffs: string[];
  pointsToVerify: string[];
  notice: string;
}

export interface GraphNode {
  id: string;
  type: 'JOB' | 'CANDIDATE' | 'SKILL' | 'DOMAIN' | 'QUALIFICATION';
  label: string;
  coverage?: number | 'COVERED' | 'MISSING' | 'EXTRA';
  demonstratedBy?: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: string;
  evidence?: string;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}
