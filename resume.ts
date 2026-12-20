export interface CategoryScore {
  id:
    | 'structure'
    | 'keywords'
    | 'skills'
    | 'experience'
    | 'education'
    | 'readability';
  label: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface SectionStatus {
  name: string;
  present: boolean;
  quality: 'strong' | 'adequate' | 'weak' | 'missing';
  note: string;
}

export interface IssueItem {
  issue: string;
  excerpt?: string;
  suggestion: string;
  severity: 'high' | 'medium' | 'low';
}

export interface ResumeAnalysis {
  id: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX';
  fileSizeBytes: number;
  wordCount: number;
  analyzedAt: string;
  overallScore: number;
  scoreBand: 'Strong Alignment' | 'Competitive' | 'Needs Refinement' | 'Major Gaps';
  executiveSummary: string;
  categories: CategoryScore[];
  sections: SectionStatus[];
  detectedRole: string;
  experienceLevel: string;
  strengths: string[];
  weaknesses: string[];
  missingSections: string[];
  missingKeywords: string[];
  foundKeywords: string[];
  grammarIssues: IssueItem[];
  formattingIssues: IssueItem[];
  actionVerbFeedback: string;
  quantificationFeedback: string;
  recommendations: string[];
  finalChecklist: string[];
}

export interface JobMatchResult {
  jobTitleDetected: string;
  matchPercentage: number;
  summary: string;
  matchingSkills: string[];
  missingSkills: {
    skill: string;
    category: 'required' | 'preferred' | 'domain';
    status: 'not_mentioned' | 'needs_evidence';
    advice: string;
  }[];
  relevantKeywords: {
    keyword: string;
    inResume: boolean;
  }[];
  experienceGaps: string[];
  suggestedChanges: string[];
  analyzedAt: string;
  jobDescriptionSnippet: string;
}

export interface BulletImprovement {
  original: string;
  improved: string;
  rationale: string;
  placeholdersUsed: string[];
}

export interface ImproverResult {
  mode: 'full' | 'summary' | 'experience' | 'projects' | 'skills';
  summary?: {
    original: string;
    improved: string;
    rationale: string;
  };
  experienceBullets: BulletImprovement[];
  projectDescriptions: BulletImprovement[];
  strongerActionVerbs: {
    weak: string;
    alternatives: string[];
    context: string;
  }[];
  grammarAndClarity: {
    original: string;
    improved: string;
    issue: string;
  }[];
  suggestedKeywords: string[];
  skillsPresentation: {
    category: string;
    skills: string[];
  }[];
  factualNotice: string;
  generatedAt: string;
}

export interface SavedReportRecord {
  id: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX';
  analyzedAt: string;
  overallScore: number;
  scoreBand: ResumeAnalysis['scoreBand'];
  detectedRole: string;
  analysis: ResumeAnalysis;
  jobMatch?: JobMatchResult | null;
}

export interface ExtractedResume {
  fileName: string;
  fileType: 'PDF' | 'DOCX';
  fileSizeBytes: number;
  pageCount: number;
  wordCount: number;
  charCount: number;
  text: string;
  extractedAt: string;
}

export type AppView =
  | 'landing'
  | 'dashboard'
  | 'analyzer'
  | 'match'
  | 'improver'
  | 'history'
  | 'privacy';
