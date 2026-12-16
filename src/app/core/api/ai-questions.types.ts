import type {
  QuestionLanguage,
  QuestionOption,
  QuestionOptionRequest,
  QuestionRecord,
  QuestionStatus,
} from './questions.types';

export type AiGenerationMode = 'syllabus' | 'context' | 'variation' | 'textbook_rag';
export type AiDraftItemStatus = 'pending' | 'saved' | 'discarded';

export interface AiDraftTranslation {
  text: string;
  options: QuestionOption[];
  answer: string;
  explanation: string;
  provider: string;
  model: string;
}

export interface AiGeneratedDraftItem {
  draftId: string;
  text: string;
  options: QuestionOption[];
  answer: string;
  explanation: string;
  tags: string[];
  duplicateWarning: string | null;
  sourcePage?: number | null;
  sourceExcerpt?: string;
  translated: AiDraftTranslation | null;
  status: AiDraftItemStatus;
  savedQuestionId: string | null;
  savedSecondaryQuestionId: string | null;
}

export interface AiGenerationBatchSummary {
  id: string;
  title: string;
  mode: AiGenerationMode;
  language: QuestionLanguage;
  includeBilingual: boolean;
  chapterId: string;
  chapterName: string;
  subjectName: string;
  standardName: string;
  mediumName: string;
  topicId: string | null;
  topicName: string | null;
  questionTypeId: string;
  questionTypeName: string;
  difficultyLevelId: string;
  difficultyLevelName: string;
  bloomLevelId: string | null;
  bloomLevelName: string | null;
  count: number;
  generatedCount: number;
  savedCount: number;
  provider: string;
  model: string;
  durationMs: number;
  createdAt: string;
}

export interface AiGenerationBatchRecord extends AiGenerationBatchSummary {
  targetChapterId: string | null;
  targetChapterName: string | null;
  targetTopicId: string | null;
  targetTopicName: string | null;
  customPrompt: string;
  contextText: string;
  sourceQuestionId: string | null;
  textbookId?: string | null;
  ragChapterOrder?: number | null;
  ragPageStart?: number | null;
  ragPageEnd?: number | null;
  ragQuery?: string;
  items: AiGeneratedDraftItem[];
}

export interface AiGenerationBatchesPage {
  items: AiGenerationBatchSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface GenerateAiQuestionsRequest {
  mode: AiGenerationMode;
  chapterId: string;
  topicId?: string | null;
  questionTypeId: string;
  difficultyLevelId: string;
  bloomLevelId?: string | null;
  count: number;
  customPrompt?: string;
  contextText?: string;
  sourceQuestionId?: string | null;
  textbookId?: string | null;
  ragChapterOrder?: number | null;
  ragPageStart?: number | null;
  ragPageEnd?: number | null;
  ragQuery?: string;
  includeBilingual?: boolean;
  targetChapterId?: string | null;
  targetTopicId?: string | null;
}

export interface RegenerateAiItemRequest {
  customPrompt?: string;
  includeBilingual?: boolean;
}

export interface SaveAiDraftTranslationPayload {
  text: string;
  options?: QuestionOptionRequest[];
  answer?: string;
  explanation?: string;
}

export interface SaveAiBatchItemPayload {
  draftId: string;
  text: string;
  options?: QuestionOptionRequest[];
  answer?: string;
  explanation?: string;
  tags?: string[];
  translated?: SaveAiDraftTranslationPayload | null;
}

export interface SaveAiBatchRequest {
  items: SaveAiBatchItemPayload[];
  status?: QuestionStatus;
  source?: string;
  includeBilingual?: boolean;
  targetChapterId?: string | null;
  targetTopicId?: string | null;
}

export interface SaveAiBatchResponse {
  savedCount: number;
  defaultStatus: QuestionStatus;
  savedQuestions: QuestionRecord[];
  batch: AiGenerationBatchRecord;
}

export interface QuestionCountBucket {
  mediumId: string;
  standardId: string;
  subjectId: string;
  chapterId: string;
  topicId: string | null;
  questionTypeId: string;
  difficultyLevelId: string;
  bloomLevelId: string | null;
  count: number;
}

export interface AiQuestionCountsResponse {
  total: number;
  byMedium: Record<string, number>;
  byStandard: Record<string, number>;
  bySubject: Record<string, number>;
  byChapter: Record<string, number>;
  byTopic: Record<string, number>;
  byQuestionType: Record<string, number>;
  byDifficulty: Record<string, number>;
  byBloom: Record<string, number>;
  buckets: QuestionCountBucket[];
}
