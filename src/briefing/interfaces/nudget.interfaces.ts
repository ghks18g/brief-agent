export interface NudgetArticle {
  title: string;
  url: string;
  source: string;
  description: string;
}

export interface NudgetSection {
  title: string;
  subtitle: string;
  body: string;
  bullets: string[];
  quote: string;
}

export interface NudgetNewsletter {
  id: string;
  subject: string;
  date: string;
  dateKST: string;
  body: string;
}

export interface ScriptResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  durationMs: number;
}

export interface LatestNudgetOutput {
  newsletters: NudgetNewsletter[];
}

export interface WeeklyNudgetOutput {
  newsletters: NudgetNewsletter[];
  from: string;
  to: string;
}
