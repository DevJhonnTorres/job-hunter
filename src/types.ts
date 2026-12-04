export type Salary =
  | { min: number; max: number; currency: 'COP' | 'USD'; period: 'month' | 'year' }
  | 'unknown';

export type Job = {
  id: string;
  source: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  description: string;
  salary: Salary;
  language: 'es' | 'en' | 'unknown';
};

export type Profile = {
  summary: string;
  skills: string[];
  projects: { name: string; stack: string[]; description: string }[];
  rules: {
    minSalary: { COP: number; USD: number };
    scoreThreshold: number;
    modalities: ('remote' | 'hybrid' | 'onsite')[];
    city: string;
  };
};

export type Score = {
  jobId: string;
  score: number;
  reasons: string[];
  status: 'ok' | 'score_error';
};
