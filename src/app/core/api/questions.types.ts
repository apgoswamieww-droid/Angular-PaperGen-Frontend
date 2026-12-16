export type QuestionStatus = 'active' | 'inactive';
export type QuestionLanguage = 'en' | 'gu';
export type TranslationStatus = 'original' | 'ai_draft' | 'verified';
export type QuestionGenerationSource = 'manual' | 'ai_generated';
export type TranslationStateFilter = 'all' | 'single' | 'bilingual' | 'missing_en' | 'missing_gu';
export type QuestionSortField = 'text' | 'createdAt' | 'updatedAt';
export type QuestionSortDirection = 'asc' | 'desc';

export interface QuestionOption {
  key: string;
  text: string;
  isCorrect: boolean;
}

export interface LinkedTranslationSummary {
  id: string;
  language: QuestionLanguage;
  mediumId: string;
  mediumName: string;
  chapterName: string;
  status: QuestionStatus;
  translationStatus: TranslationStatus;
}

export interface QuestionListItem {
  id: string;
  text: string;
  status: QuestionStatus;
  language?: QuestionLanguage;
  translationGroupId?: string | null;
  translatedFromId?: string | null;
  translationStatus?: TranslationStatus;
  generationSource?: QuestionGenerationSource;
  linkedTranslations?: LinkedTranslationSummary[];
  chapterId: string;
  chapterName: string;
  subjectId: string;
  subjectName: string;
  standardId: string;
  standardName: string;
  mediumId: string;
  mediumName: string;
  topicId: string | null;
  topicName: string | null;
  questionTypeId: string;
  questionTypeName: string;
  difficultyLevelId: string;
  difficultyLevelName: string;
  bloomLevelId: string | null;
  bloomLevelName: string | null;
  optionCount: number;
  hasAnswer: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface QuestionRecord extends QuestionListItem {
  options: QuestionOption[];
  answer: string;
  explanation: string;
  source: string;
  tags: string[];
  aiBatchId?: string | null;
  createdBy: string | null;
  createdByName: string | null;
  updatedBy: string | null;
  updatedByName: string | null;
}

export interface QuestionsSummary {
  total: number;
  active: number;
  inactive: number;
  deleted: number;
}

export interface QuestionsPage {
  items: QuestionListItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: QuestionsSummary;
}

export interface QuestionsQuery {
  search?: string;
  mediumId?: string;
  standardId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  questionTypeId?: string;
  difficultyLevelId?: string;
  bloomLevelId?: string;
  status?: QuestionStatus | '';
  language?: QuestionLanguage | '';
  translationState?: TranslationStateFilter | '';
  generationSource?: QuestionGenerationSource | '';
  includeDeleted?: boolean;
  page?: number;
  pageSize?: number;
  sort?: QuestionSortField;
  dir?: QuestionSortDirection;
}

export interface QuestionOptionRequest {
  key?: string;
  text: string;
  isCorrect: boolean;
}

export interface CreateQuestionRequest {
  text: string;
  chapterId: string;
  topicId?: string | null;
  questionTypeId: string;
  difficultyLevelId: string;
  bloomLevelId?: string | null;
  options?: QuestionOptionRequest[];
  answer?: string;
  explanation?: string;
  source?: string;
  tags?: string[];
  status?: QuestionStatus;
}

export type UpdateQuestionRequest = Partial<CreateQuestionRequest>;

export interface CrossMediumTargetMapping {
  targetLanguage: QuestionLanguage;
  mediumId: string | null;
  mediumName: string | null;
  standardId: string | null;
  standardName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  chapterId: string | null;
  chapterName: string | null;
  topicId: string | null;
  topicName: string | null;
  matchedBy: 'equivalenceKey' | 'order' | 'none';
}

export interface TranslateQuestionDraftRequest {
  sourceLanguage?: QuestionLanguage;
  targetLanguage: QuestionLanguage;
  text: string;
  chapterId?: string;
  topicId?: string | null;
  options?: QuestionOptionRequest[];
  answer?: string;
  explanation?: string;
}

export interface TranslateQuestionDraftResponse {
  text: string;
  options: QuestionOption[];
  answer: string;
  explanation: string;
  provider: string;
  model: string;
  targetMapping: CrossMediumTargetMapping;
}

export interface CreateBilingualQuestionRequest {
  primary: CreateQuestionRequest;
  secondary: CreateQuestionRequest;
  secondaryTranslationStatus?: TranslationStatus;
}

export interface BilingualQuestionResponse {
  primary: QuestionRecord;
  secondary: QuestionRecord;
  translationGroupId: string;
}

export interface GenerateTranslationRequest {
  targetLanguage?: QuestionLanguage;
  targetChapterId?: string;
  targetTopicId?: string | null;
  text?: string;
  options?: QuestionOptionRequest[];
  answer?: string;
  explanation?: string;
  status?: QuestionStatus;
  translationStatus?: TranslationStatus;
}

export interface BulkTranslateQuestionsRequest {
  questionIds: string[];
  targetLanguage: QuestionLanguage;
  status?: QuestionStatus;
}

export interface BulkTranslateQuestionsResponse {
  createdCount: number;
  skippedCount: number;
  failedCount: number;
  createdIds: string[];
  errors: Array<{ id: string; message: string }>;
}
