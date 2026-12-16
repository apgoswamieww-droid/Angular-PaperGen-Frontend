export type AutoMcqTrigger = 'startup' | 'hourly_cron' | 'manual';
export type AutoMcqRunStatus =
  | 'completed'
  | 'partial'
  | 'skipped_ai_offline'
  | 'skipped_no_materials'
  | 'skipped_daily_cap'
  | 'failed';

export interface AutoMcqWeightEntry {
  id: string;
  weight: number;
}

export interface AutoMcqConfigRecord {
  id: string;
  enabled: boolean;
  questionsPerRun: number;
  intervalMinutes: number;
  dailyCap: number;
  defaultStatus: 'active' | 'inactive';
  mediumIds: string[];
  standardIds: string[];
  subjectIds: string[];
  difficultyWeights: AutoMcqWeightEntry[];
  bloomWeights: AutoMcqWeightEntry[];
  customInstructions: string;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  nextEligibleAt: string | null;
  cursorIndex: number;
}

export interface AutoMcqHealthStatus {
  online: boolean;
  provider: string;
  baseUrl: string;
  reason: string | null;
}

export interface AutoMcqStatusResponse {
  config: AutoMcqConfigRecord;
  schedulerEnabledInEnv: boolean;
  aiHealth: AutoMcqHealthStatus;
  readyTextbooksCount: number;
  matchedChaptersCount: number;
  todaySavedCount: number;
}

export interface UpdateAutoMcqConfigRequest {
  enabled: boolean;
  questionsPerRun: number;
  intervalMinutes: number;
  dailyCap: number;
  defaultStatus: 'active' | 'inactive';
  mediumIds?: string[];
  standardIds?: string[];
  subjectIds?: string[];
  difficultyWeights?: AutoMcqWeightEntry[];
  bloomWeights?: AutoMcqWeightEntry[];
  customInstructions?: string;
}

export interface AutoMcqRunBreakdownRecord {
  textbookId: string;
  textbookTitle: string;
  mediumName: string;
  standardName: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string | null;
  topicName: string | null;
  difficultyName: string;
  bloomName: string | null;
  requested: number;
  saved: number;
  skippedDuplicates: number;
  savedQuestionIds: string[];
  error: string;
}

export interface AutoMcqRunLogRecord {
  id: string;
  startedAt: string;
  finishedAt: string;
  trigger: AutoMcqTrigger;
  status: AutoMcqRunStatus;
  aiProvider: string;
  aiModel: string;
  requestedCount: number;
  generatedCount: number;
  duplicateSkippedCount: number;
  savedCount: number;
  itemsBreakdown: AutoMcqRunBreakdownRecord[];
  errorMessage: string;
}

export interface AutoMcqRunsPage {
  items: AutoMcqRunLogRecord[];
  total: number;
  page: number;
  pageSize: number;
}
