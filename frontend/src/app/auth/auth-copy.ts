import { Role } from '../core/models';

/** Text and links for the role-specific auth pages (Figma: "Auth / Applicant log in" and the three others). */
export interface AuthCopy {
  panelTitle: string;
  panelText: string;
  badge: string;
  loginTitle: string;
  loginText: string;
  registerTitle: string;
  registerText: string;
  emailLabel: string;
  emailPlaceholder: string;
  namePlaceholder: string;
  loginUrl: string;
  registerUrl: string;
  createLinkText: string;
  /** The other role's pages. */
  otherQuestion: string;
  otherLoginText: string;
  otherRegisterText: string;
  otherLoginUrl: string;
  otherRegisterUrl: string;
}

export const AUTH_COPY: Record<Role, AuthCopy> = {
  APPLICANT: {
    panelTitle: 'See your gaps. Close them.',
    panelText: 'Check your CV against any role and get a learning plan.',
    badge: 'For applicants',
    loginTitle: 'Applicant log in',
    loginText: 'Continue to your analyses and roadmaps.',
    registerTitle: 'Create applicant account',
    registerText: 'Free account to analyse your CV and apply for jobs.',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    namePlaceholder: 'Alex Perera',
    loginUrl: '/applicant/login',
    registerUrl: '/applicant/register',
    createLinkText: 'Create an applicant account',
    otherQuestion: 'Are you hiring?',
    otherLoginText: 'Go to recruiter log in',
    otherRegisterText: 'Go to recruiter sign up',
    otherLoginUrl: '/recruiter/login',
    otherRegisterUrl: '/recruiter/register',
  },
  RECRUITER: {
    panelTitle: 'Hire on evidence.',
    panelText: 'Evaluate CVs, compare candidates and see skills as a graph.',
    badge: 'For recruiters',
    loginTitle: 'Recruiter log in',
    loginText: 'Continue to your jobs and candidates.',
    registerTitle: 'Create recruiter account',
    registerText: 'You will add your company profile next.',
    emailLabel: 'Work email',
    emailPlaceholder: 'you@company.com',
    namePlaceholder: 'Dinithi Jayasuriya',
    loginUrl: '/recruiter/login',
    registerUrl: '/recruiter/register',
    createLinkText: 'Create a recruiter account',
    otherQuestion: 'Looking for a job?',
    otherLoginText: 'Go to applicant log in',
    otherRegisterText: 'Go to applicant sign up',
    otherLoginUrl: '/applicant/login',
    otherRegisterUrl: '/applicant/register',
  },
};

/** The login page that matches a protected address: recruiter pages use the recruiter login. */
export function loginUrlFor(url: string): string {
  return url.startsWith('/recruiter') ? AUTH_COPY.RECRUITER.loginUrl : AUTH_COPY.APPLICANT.loginUrl;
}
