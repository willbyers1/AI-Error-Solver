export interface SolutionStep {
  step: number;
  title: string;
  description: string;
  code_snippet: string;
}

export interface AnalysisResponse {
  is_valid_error: boolean;
  validation_error_message?: string;
  error_summary?: string;
  root_cause?: string;
  simple_explanation?: string;
  solutions?: SolutionStep[];
  pro_tips?: string;
}

export interface HistoryItem {
  id: string;
  timestamp: string;
  errorMessage: string;
  techStack: string;
  analysis: AnalysisResponse;
}
