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
  | 'CV' | 'JOB_REQUIREMENTS' | 'SKILL_RELATIONS' | 'ANALYSIS' | 'ROADMAP' | 'EVALUATION' | 'COMPARISON' | 'APPLICATION'
  | 'PING';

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

/** How a CV relates to one requirement. It has `requirementId`, not an `id` of its own. */
export interface Match {
  requirementId: string;
  name: string;
  category: RequirementCategory;
  importance: Importance;
  domain: string | null;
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
  createdAt?: string;
  updatedAt?: string;
}

/** Body of PUT /recruiter/company. */
export type CompanyRequest = Omit<Company, 'id' | 'openJobs' | 'createdAt' | 'updatedAt'>;

export interface Job {
  id: string;
  title: string;
  description: string;
  responsibilities: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  qualifications: string | null;
  experience: string | null;
  employmentType: EmploymentType | null;
  location: string | null;
  category: string | null;
  deadline: string | null;
  status: JobStatus;
  publishedAt: string | null;
  company: Pick<Company, 'id' | 'name' | 'logoUrl' | 'location'> | null;
  requirementsStatus: TaskStatus;
  requirements: Requirement[];
  /** Recruiter view only. */
  requirementsError?: TaskError | null;
  requirementsVersion?: number;
  applicationCount?: number | null;
  candidateCount?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Body of POST and PUT /recruiter/jobs. */
export interface JobRequest {
  title: string;
  description: string;
  responsibilities: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  qualifications: string | null;
  experience: string | null;
  employmentType: EmploymentType | null;
  location: string | null;
  category: string | null;
  deadline: string | null;
}

export interface Cv extends AsyncResource {
  fileName: string;
  uploadedAt: string;
  /** True when the text was longer than 20,000 characters and only the start was used. */
  textTruncated: boolean;
  profile: CandidateProfile | null;
  securityFlags: SecurityFlag[];
  timelineFlags: TimelineFlag[];
}

export interface Analysis extends AsyncResource {
  createdAt: string;
  cv: { id: string; fileName: string | null };
  job: { id: string; title: string | null; companyName: string | null; custom: boolean };
  score: Score | null;
  matches: Match[];
  strengths: string[];
  improvements: string[];
  recommendations: string[];
  cvSuggestions: string[];
  outdated: boolean;
}

/** Week numbers and texts come from the model and can be null. */
export interface RoadmapMilestone {
  title: string;
  startWeek: number | null;
  endWeek: number | null;
  requirementIds: string[];
  topics: string[];
  prerequisites: string[];
  exercises: string[];
  outcomes: string[];
  checkpoint: string | null;
  /** Study hours the milestone needs; checked by the backend to fit the hours per week. Missing on older roadmaps. */
  estimatedHours?: number | null;
  /** What the stage achieves. Missing on older roadmaps. */
  summary?: string | null;
  /** The detailed plan of the stage. Missing on older roadmaps, which only have `topics`. */
  skills?: RoadmapSkill[] | null;
}

/** CORE skills close a gap; OPTIONAL ones are useful extras or alternatives. */
export type RoadmapSkillKind = 'CORE' | 'OPTIONAL';

export interface RoadmapSkill {
  name: string;
  why: string | null;
  kind: RoadmapSkillKind;
  /** Concrete things to learn, in order. */
  subtopics: string[];
  /** One hands-on task that proves the skill. */
  practice: string | null;
}

export interface RoadmapProject {
  title: string | null;
  description: string | null;
  closesRequirementIds: string[];
  deliverables: string[];
  resumeBullet: string | null;
}

export interface Roadmap extends AsyncResource {
  analysisId: string;
  jobTitle: string | null;
  createdAt: string;
  weeks: number;
  hoursPerWeek: number | null;
  objectives: string[];
  milestones: RoadmapMilestone[];
  projects: RoadmapProject[];
  disclaimer: string;
}

/** Body of POST /analyses: exactly one of jobId and customJob. */
export type CreateAnalysisRequest =
  | { cvId: string; jobId: string }
  | { cvId: string; customJob: { title: string; description: string } };

export interface CreateRoadmapRequest {
  weeks: number;
  hoursPerWeek: number | null;
}

export interface Application {
  id: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
  job: { id: string; title: string; companyName: string | null; status: JobStatus };
  cv: { id: string; fileName: string | null };
}

/** One application as the recruiter sees it. */
export interface RecruiterApplication {
  id: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
  /** Null only when the applicant's account no longer exists. */
  applicant: { id: string; name: string; email: string; title: string | null; phone: string | null; links: string[] } | null;
  cv: { id: string; fileName: string | null };
  evaluationId: string | null;
  evaluationStatus: TaskStatus | null;
  coverage: number | null;
}

/** Query of GET /public/jobs. Empty values are left out. */
export interface JobSearch {
  q?: string;
  companyId?: string;
  category?: string;
  location?: string;
  employmentType?: EmploymentType;
  page?: number;
  size?: number;
}

/** GET /public/companies/{id}. */
export interface CompanyDetails {
  company: Company;
  jobs: Job[];
}

/** POST /recruiter/jobs/{id}/search. */
export interface CandidateSearchResponse {
  query: string;
  filters: { skills: string[]; domains: string[]; keywords: string[]; minExperienceYears: number | null } | null;
  keywordFallback: boolean;
  results: { evaluationId: string; name: string; coverage: number | null; matchedOn: string[] }[];
}

export interface Evaluation extends AsyncResource {
  jobId: string;
  source: 'APPLICATION' | 'DIRECT_UPLOAD';
  applicationId: string | null;
  candidateName: string | null;
  fileName: string;
  textTruncated: boolean;
  profile: CandidateProfile | null;
  score: Score | null;
  matches: Match[];
  strengths: string[];
  pointsToVerify: string[];
  interviewQuestions: string[];
  securityFlags: SecurityFlag[];
  timelineFlags: TimelineFlag[];
  outdated: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Result of POST /recruiter/jobs/{id}/candidates. */
export interface CandidateUploadResult {
  accepted: Evaluation[];
  rejected: { fileName: string; code: string; message: string }[];
}

export interface ComparisonCandidate {
  evaluationId: string;
  name: string;
  coverage: number;
  rank: number;
  requiredMatched: number;
  requiredPartial: number;
  requiredTotal: number;
}

export interface ComparisonRow {
  requirementId: string;
  name: string;
  importance: Importance;
  cells: { evaluationId: string; status: MatchStatus; evidence: string | null }[];
}

export interface Comparison extends AsyncResource {
  jobId: string;
  requirements: Requirement[];
  candidates: ComparisonCandidate[];
  /** Rows follow the job's requirement order; cells follow the candidates order. */
  matrix: ComparisonRow[];
  /** Built by code at once; `reasoning` is null until the AI explanation is completed. */
  recommendation: { evaluationId: string; name: string; tied: boolean; reasoning: string | null } | null;
  summary: string | null;
  similarities: string[];
  differences: string[];
  tradeOffs: string[];
  pointsToVerify: string[];
  notice: string;
  outdated: boolean;
  createdAt: string;
}

export type GraphNodeType = 'JOB' | 'CANDIDATE' | 'SKILL' | 'DOMAIN' | 'QUALIFICATION';
export type GraphCoverage = 'COVERED' | 'MISSING' | 'EXTRA';
export type GraphEdgeType =
  | 'REQUIRES_SKILL' | 'PREFERS_SKILL' | 'REQUIRES_QUALIFICATION' | 'HAS_DEMONSTRATED_SKILL' | 'HAS_QUALIFICATION'
  | 'BELONGS_TO_DOMAIN' | 'RELATED_TO';

/** Fields that do not apply to a node are left out. */
export interface GraphNode {
  id: string;
  type: GraphNodeType;
  label: string;
  /** Candidates: coverage percentage. */
  score?: number;
  /** Skills and qualifications. */
  coverage?: GraphCoverage;
  demonstratedBy?: number;
  importance?: Importance;
  requirementId?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: GraphEdgeType;
  evidence?: string;
  strength?: 'MATCHED' | 'PARTIALLY_MATCHED';
  /** RELATED_TO edges: why the two skills are related. */
  reason?: string;
}

export interface Graph {
  jobId: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}
