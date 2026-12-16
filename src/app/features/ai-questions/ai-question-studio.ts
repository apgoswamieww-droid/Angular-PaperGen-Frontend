import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  expand,
  finalize,
  forkJoin,
  map,
  reduce,
  Subject,
  type Observable,
} from 'rxjs';
import { AiQuestionsService } from '../../core/api/ai-questions.service';
import type {
  AiGeneratedDraftItem,
  AiGenerationBatchRecord,
  AiGenerationBatchSummary,
  AiGenerationMode,
  AiQuestionCountsResponse,
  SaveAiBatchItemPayload,
} from '../../core/api/ai-questions.types';
import { BloomLevelsService } from '../../core/api/bloom-levels.service';
import type { BloomLevelRecord } from '../../core/api/bloom-levels.types';
import { ChaptersService } from '../../core/api/chapters.service';
import type { ChapterRecord } from '../../core/api/chapters.types';
import { DifficultyLevelsService } from '../../core/api/difficulty-levels.service';
import type { DifficultyLevelRecord } from '../../core/api/difficulty-levels.types';
import { MediumsService } from '../../core/api/mediums.service';
import type { MediumRecord } from '../../core/api/mediums.types';
import { QuestionTypesService } from '../../core/api/question-types.service';
import type { QuestionTypeRecord } from '../../core/api/question-types.types';
import { QuestionsService } from '../../core/api/questions.service';
import type {
  QuestionLanguage,
  QuestionListItem,
  QuestionOption,
  QuestionRecord,
  QuestionStatus,
} from '../../core/api/questions.types';
import { StandardsService } from '../../core/api/standards.service';
import type { StandardRecord } from '../../core/api/standards.types';
import { SubjectsService } from '../../core/api/subjects.service';
import type { SubjectRecord } from '../../core/api/subjects.types';
import { TextbooksService } from '../../core/api/textbooks.service';
import type { TextbookSummary } from '../../core/api/textbooks.types';
import { TopicsService } from '../../core/api/topics.service';
import type { TopicRecord } from '../../core/api/topics.types';
import { Icon } from '../../shared/icon/icon';
import { MathContent } from '../../shared/math/math-content';
import { recognizeImage, type OcrLanguage } from '../../shared/ocr/image-ocr';
import { ToastService } from '../../shared/toast/toast.service';
import { TooltipDirective } from '../../shared/tooltip/tooltip';

interface MasterData {
  mediums: MediumRecord[];
  standards: StandardRecord[];
  subjects: SubjectRecord[];
  chapters: ChapterRecord[];
  questionTypes: QuestionTypeRecord[];
  difficultyLevels: DifficultyLevelRecord[];
  bloomLevels: BloomLevelRecord[];
}

export interface EditableDraftState {
  draftId: string;
  selected: boolean;
  editing: boolean;
  status: 'pending' | 'saved' | 'discarded';
  savedQuestionId: string | null;
  savedSecondaryQuestionId: string | null;
  duplicateWarning: string | null;
  sourcePage: number | null;
  sourceExcerpt: string;
  text: string;
  options: QuestionOption[];
  answer: string;
  explanation: string;
  tagsText: string;
  translated: {
    text: string;
    options: QuestionOption[];
    answer: string;
    explanation: string;
  } | null;
}

const MASTER_FETCH_LIMIT = 50;
export const MIN_AI_QUESTIONS = 5;
export const MAX_AI_QUESTIONS = 15;
export const AI_COUNT_PRESETS = [5, 10, 15] as const;

@Component({
  selector: 'app-ai-question-studio',
  imports: [ReactiveFormsModule, RouterLink, Icon, MathContent, TooltipDirective],
  templateUrl: './ai-question-studio.html',
  styleUrl: './ai-question-studio.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiQuestionStudio {
  private readonly aiApi = inject(AiQuestionsService);
  private readonly questionsApi = inject(QuestionsService);
  private readonly mediumsApi = inject(MediumsService);
  private readonly standardsApi = inject(StandardsService);
  private readonly subjectsApi = inject(SubjectsService);
  private readonly chaptersApi = inject(ChaptersService);
  private readonly topicsApi = inject(TopicsService);
  private readonly questionTypesApi = inject(QuestionTypesService);
  private readonly difficultyLevelsApi = inject(DifficultyLevelsService);
  private readonly bloomLevelsApi = inject(BloomLevelsService);
  private readonly textbooksApi = inject(TextbooksService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  private readonly sourceSearchInput$ = new Subject<string>();
  private topicsRequestId = 0;
  private targetTopicsRequestId = 0;

  protected readonly minCount = MIN_AI_QUESTIONS;
  protected readonly maxCount = MAX_AI_QUESTIONS;
  protected readonly countPresets = AI_COUNT_PRESETS;

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly generating = signal(false);
  protected readonly generateError = signal<string | null>(null);
  protected readonly regeneratingDraftId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected readonly mediums = signal<MediumRecord[]>([]);
  protected readonly standards = signal<StandardRecord[]>([]);
  protected readonly subjects = signal<SubjectRecord[]>([]);
  protected readonly chapters = signal<ChapterRecord[]>([]);
  protected readonly topics = signal<TopicRecord[]>([]);
  protected readonly topicsLoading = signal(false);
  protected readonly targetTopics = signal<TopicRecord[]>([]);
  protected readonly targetTopicsLoading = signal(false);
  protected readonly questionTypes = signal<QuestionTypeRecord[]>([]);
  protected readonly difficultyLevels = signal<DifficultyLevelRecord[]>([]);
  protected readonly bloomLevels = signal<BloomLevelRecord[]>([]);

  protected readonly mode = signal<AiGenerationMode>('syllabus');
  protected readonly includeBilingual = signal(false);
  protected readonly mappingTarget = signal(false);
  protected readonly targetMappingNote = signal<string | null>(null);

  protected readonly sourceSearchQuery = signal('');
  protected readonly sourceSearchResults = signal<QuestionListItem[]>([]);
  protected readonly sourceSearching = signal(false);
  protected readonly selectedSourceQuestion = signal<QuestionRecord | null>(null);

  protected readonly textbooksLoading = signal(false);
  protected readonly readyTextbooks = signal<TextbookSummary[]>([]);
  protected readonly selectedTextbookId = signal('');
  protected readonly selectedRagTextbook = computed(
    () => this.readyTextbooks().find((b) => b.id === this.selectedTextbookId()) ?? null,
  );

  protected readonly ocrLanguage = signal<OcrLanguage>('eng+guj');
  protected readonly ocrBusy = signal(false);
  protected readonly ocrProgress = signal('');

  protected readonly activeBatch = signal<AiGenerationBatchRecord | null>(null);
  protected readonly drafts = signal<EditableDraftState[]>([]);
  protected readonly saveStatus = signal<QuestionStatus>('inactive');
  protected readonly saveSource = signal('AI Generated');
  protected readonly lastSavedQuestions = signal<QuestionRecord[]>([]);

  protected readonly historyOpen = signal(false);
  protected readonly historyLoading = signal(false);
  protected readonly batches = signal<AiGenerationBatchSummary[]>([]);
  protected readonly deletingBatchId = signal<string | null>(null);
  protected readonly questionCounts = signal<AiQuestionCountsResponse | null>(null);

  protected readonly mediumId = signal('');
  protected readonly standardId = signal('');
  protected readonly subjectId = signal('');
  protected readonly chapterId = signal('');
  protected readonly topicId = signal('');
  protected readonly targetMediumId = signal('');
  protected readonly targetStandardId = signal('');
  protected readonly targetSubjectId = signal('');
  protected readonly targetChapterId = signal('');
  protected readonly targetTopicId = signal('');

  protected readonly configForm = new FormGroup({
    mediumId: new FormControl('', { nonNullable: true }),
    standardId: new FormControl('', { nonNullable: true }),
    subjectId: new FormControl('', { nonNullable: true }),
    chapterId: new FormControl('', { nonNullable: true }),
    topicId: new FormControl('', { nonNullable: true }),
    questionTypeId: new FormControl('', { nonNullable: true }),
    difficultyLevelId: new FormControl('', { nonNullable: true }),
    bloomLevelId: new FormControl('', { nonNullable: true }),
    count: new FormControl(MIN_AI_QUESTIONS, { nonNullable: true }),
    customPrompt: new FormControl('', { nonNullable: true }),
    contextText: new FormControl('', { nonNullable: true }),
    ragChapterOrder: new FormControl('', { nonNullable: true }),
    ragPageStart: new FormControl('', { nonNullable: true }),
    ragPageEnd: new FormControl('', { nonNullable: true }),
    ragQuery: new FormControl('', { nonNullable: true }),
    targetChapterId: new FormControl('', { nonNullable: true }),
    targetTopicId: new FormControl('', { nonNullable: true }),
  });

  protected readonly activeMediums = computed(() =>
    this.mediums().filter((item) => item.status === 'active'),
  );

  protected readonly standardOptions = computed(() => {
    const selectedMediumId = this.mediumId();

    return this.standards().filter(
      (item) =>
        item.status === 'active' && (selectedMediumId === '' || item.mediumId === selectedMediumId),
    );
  });

  protected readonly subjectOptions = computed(() => {
    const selectedStandardId = this.standardId();
    const visibleStandards = new Set(this.standardOptions().map((item) => item.id));

    return this.subjects().filter(
      (item) =>
        item.status === 'active' &&
        (selectedStandardId !== ''
          ? item.standardId === selectedStandardId
          : visibleStandards.has(item.standardId)),
    );
  });

  protected readonly chapterOptions = computed(() => {
    const selectedSubjectId = this.subjectId();
    const visibleSubjects = new Set(this.subjectOptions().map((item) => item.id));

    return this.chapters().filter(
      (item) =>
        item.status === 'active' &&
        (selectedSubjectId !== ''
          ? item.subjectId === selectedSubjectId
          : visibleSubjects.has(item.subjectId)),
    );
  });

  protected readonly activeQuestionTypes = computed(() =>
    this.questionTypes().filter((item) => item.status === 'active'),
  );

  protected readonly activeDifficultyLevels = computed(() =>
    this.difficultyLevels().filter((item) => item.status === 'active'),
  );

  protected readonly activeBloomLevels = computed(() =>
    this.bloomLevels().filter((item) => item.status === 'active'),
  );

  private readonly chapterScopeBuckets = computed(() => {
    const counts = this.questionCounts();

    if (!counts) {
      return [];
    }

    const mediumId = this.mediumId();
    const standardId = this.standardId();
    const subjectId = this.subjectId();
    const chapterId = this.chapterId();

    return counts.buckets.filter(
      (b) =>
        (mediumId === '' || b.mediumId === mediumId) &&
        (standardId === '' || b.standardId === standardId) &&
        (subjectId === '' || b.subjectId === subjectId) &&
        (chapterId === '' || b.chapterId === chapterId),
    );
  });

  private readonly scopedBuckets = computed(() => {
    const topicId = this.topicId();
    const base = this.chapterScopeBuckets();

    return topicId === '' ? base : base.filter((b) => b.topicId === topicId);
  });

  protected readonly chapterScopeCount = computed(() =>
    this.chapterScopeBuckets().reduce((sum, b) => sum + b.count, 0),
  );

  protected readonly scopedTotalCount = computed(() =>
    this.scopedBuckets().reduce((sum, b) => sum + b.count, 0),
  );

  private readonly scopedQuestionTypeCounts = computed(() => {
    const map = new Map<string, number>();

    for (const bucket of this.scopedBuckets()) {
      map.set(bucket.questionTypeId, (map.get(bucket.questionTypeId) ?? 0) + bucket.count);
    }

    return map;
  });

  private readonly scopedDifficultyCounts = computed(() => {
    const map = new Map<string, number>();

    for (const bucket of this.scopedBuckets()) {
      map.set(bucket.difficultyLevelId, (map.get(bucket.difficultyLevelId) ?? 0) + bucket.count);
    }

    return map;
  });

  private readonly scopedBloomCounts = computed(() => {
    const map = new Map<string, number>();

    for (const bucket of this.scopedBuckets()) {
      if (bucket.bloomLevelId) {
        map.set(bucket.bloomLevelId, (map.get(bucket.bloomLevelId) ?? 0) + bucket.count);
      }
    }

    return map;
  });

  protected readonly selectedLanguage = computed<QuestionLanguage>(() => {
    const medium = this.mediums().find((item) => item.id === this.mediumId());

    if (!medium) {
      return 'en';
    }

    if (medium.code === 'gu' || medium.name.toLowerCase().includes('guj')) {
      return 'gu';
    }

    return 'en';
  });

  protected readonly targetLanguage = computed<QuestionLanguage>(() =>
    this.selectedLanguage() === 'en' ? 'gu' : 'en',
  );

  protected readonly targetChapterOptions = computed(() => {
    const targetLang = this.targetLanguage();
    const targetMediumIds = new Set(
      this.mediums()
        .filter((m) =>
          targetLang === 'gu'
            ? m.code === 'gu' || m.name.toLowerCase().includes('guj')
            : m.code === 'en' || !m.name.toLowerCase().includes('guj'),
        )
        .map((m) => m.id),
    );

    return this.chapters().filter((c) => c.status === 'active' && targetMediumIds.has(c.mediumId));
  });

  protected readonly pendingDrafts = computed(() =>
    this.drafts().filter((item) => item.status === 'pending'),
  );

  protected readonly selectedPendingCount = computed(
    () => this.drafts().filter((item) => item.status === 'pending' && item.selected).length,
  );

  protected readonly savedDraftCount = computed(
    () => this.drafts().filter((item) => item.status === 'saved').length,
  );

  protected readonly canGenerate = computed(() => {
    if (this.generating() || this.loading()) {
      return false;
    }

    const chapterValid = this.chapterId().trim() !== '';
    const typeValid = this.configForm.controls.questionTypeId.value.trim() !== '';
    const diffValid = this.configForm.controls.difficultyLevelId.value.trim() !== '';
    const countVal = this.configForm.controls.count.value;
    const countValid =
      Number.isInteger(countVal) && countVal >= MIN_AI_QUESTIONS && countVal <= MAX_AI_QUESTIONS;

    if (!chapterValid || !typeValid || !diffValid || !countValid) {
      return false;
    }

    if (
      this.mode() === 'context' &&
      this.configForm.controls.contextText.value.trim().length < 20
    ) {
      return false;
    }

    if (this.mode() === 'variation' && this.selectedSourceQuestion() === null) {
      return false;
    }

    if (this.mode() === 'textbook_rag' && this.selectedTextbookId() === '') {
      return false;
    }

    return true;
  });

  constructor() {
    this.wireCascadeListeners();
    this.wireSourceSearch();
    this.loadInitialData();
  }

  protected retryLoad(): void {
    this.loadInitialData();
  }

  protected setMode(mode: AiGenerationMode): void {
    this.mode.set(mode);
    this.generateError.set(null);

    if (mode === 'variation' && this.sourceSearchResults().length === 0) {
      this.searchSourceQuestions('');
    }

    if (mode === 'textbook_rag' && this.readyTextbooks().length === 0) {
      this.loadReadyTextbooks();
    }
  }

  protected onRagTextbookChange(bookId: string): void {
    this.selectedTextbookId.set(bookId);
    this.configForm.patchValue({ ragChapterOrder: '', ragPageStart: '', ragPageEnd: '' });
  }

  protected onRagChapterSelect(orderStr: string): void {
    this.configForm.controls.ragChapterOrder.setValue(orderStr);
    const book = this.selectedRagTextbook();
    const order = Number(orderStr);
    const range = book?.chaptersMap.find((c) => c.chapterOrder === order);

    if (range) {
      this.configForm.patchValue({
        ragPageStart: String(range.startPage),
        ragPageEnd: String(range.endPage),
      });
    }
  }

  protected setCount(value: number): void {
    const parsed = Math.round(Number(value));
    const clamped = Number.isFinite(parsed)
      ? Math.min(MAX_AI_QUESTIONS, Math.max(MIN_AI_QUESTIONS, parsed))
      : MIN_AI_QUESTIONS;

    this.configForm.controls.count.setValue(clamped);
  }

  protected toggleBilingual(checked: boolean): void {
    this.includeBilingual.set(checked);
    this.targetMappingNote.set(null);

    if (checked && this.chapterId() !== '') {
      this.resolveTargetMapping();
    }
  }

  protected onTargetChapterChange(chapterId: string): void {
    this.targetChapterId.set(chapterId);
    this.targetTopicId.set('');
    this.configForm.controls.targetChapterId.setValue(chapterId, { emitEvent: false });
    this.configForm.controls.targetTopicId.setValue('', { emitEvent: false });
    this.loadTargetTopics(chapterId, null);
  }

  protected onTargetTopicChange(topicId: string): void {
    this.targetTopicId.set(topicId);
    this.configForm.controls.targetTopicId.setValue(topicId, { emitEvent: false });
  }

  protected onSourceSearchInput(query: string): void {
    this.sourceSearchQuery.set(query);
    this.sourceSearchInput$.next(query);
  }

  protected pickSourceQuestion(item: QuestionListItem): void {
    this.questionsApi
      .get(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (full) => {
          this.applySourceQuestion(full);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected clearSourceQuestion(): void {
    this.selectedSourceQuestion.set(null);
  }

  protected setOcrLanguage(lang: string): void {
    if (lang === 'eng' || lang === 'guj' || lang === 'eng+guj') {
      this.ocrLanguage.set(lang);
    }
  }

  protected async onOcrFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) {
      return;
    }

    input.value = '';
    this.ocrBusy.set(true);
    this.ocrProgress.set('Reading image text…');

    try {
      const extracted = await recognizeImage(
        file,
        (progress) => {
          const pct = Math.round(progress * 100);

          this.ocrProgress.set(`OCR ${pct}%…`);
        },
        this.ocrLanguage(),
      );
      const current = this.configForm.controls.contextText.value.trim();
      const combined = current === '' ? extracted : `${current}\n\n${extracted}`;

      this.configForm.controls.contextText.setValue(combined.slice(0, 12_000));
      this.toast.success('Text extracted from image into context notes.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'OCR failed for the selected image.';

      this.toast.error(msg);
    } finally {
      this.ocrBusy.set(false);
      this.ocrProgress.set('');
    }
  }

  protected generate(): void {
    if (!this.canGenerate()) {
      this.generateError.set(
        'Select a chapter, question type, difficulty, and valid count (5-15).',
      );
      return;
    }

    const raw = this.configForm.getRawValue();
    const count = Math.min(MAX_AI_QUESTIONS, Math.max(MIN_AI_QUESTIONS, Math.round(raw.count)));

    this.configForm.controls.count.setValue(count);
    this.generating.set(true);
    this.generateError.set(null);
    this.saveError.set(null);
    this.lastSavedQuestions.set([]);

    this.aiApi
      .generate({
        mode: this.mode(),
        chapterId: raw.chapterId,
        topicId: raw.topicId !== '' ? raw.topicId : null,
        questionTypeId: raw.questionTypeId,
        difficultyLevelId: raw.difficultyLevelId,
        bloomLevelId: raw.bloomLevelId !== '' ? raw.bloomLevelId : null,
        count,
        customPrompt: raw.customPrompt.trim() || undefined,
        contextText: this.mode() === 'context' ? raw.contextText.trim() : undefined,
        sourceQuestionId:
          this.mode() === 'variation' ? (this.selectedSourceQuestion()?.id ?? null) : undefined,
        textbookId: this.mode() === 'textbook_rag' ? this.selectedTextbookId() || null : undefined,
        ragChapterOrder:
          this.mode() === 'textbook_rag' && raw.ragChapterOrder !== ''
            ? Number(raw.ragChapterOrder)
            : undefined,
        ragPageStart:
          this.mode() === 'textbook_rag' && raw.ragPageStart !== ''
            ? Number(raw.ragPageStart)
            : undefined,
        ragPageEnd:
          this.mode() === 'textbook_rag' && raw.ragPageEnd !== ''
            ? Number(raw.ragPageEnd)
            : undefined,
        ragQuery:
          this.mode() === 'textbook_rag' && raw.ragQuery.trim() !== ''
            ? raw.ragQuery.trim()
            : undefined,
        includeBilingual: this.includeBilingual(),
        targetChapterId:
          this.includeBilingual() && this.targetChapterId() !== '' ? this.targetChapterId() : null,
        targetTopicId:
          this.includeBilingual() && this.targetTopicId() !== '' ? this.targetTopicId() : null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.generating.set(false)),
      )
      .subscribe({
        next: (batch) => {
          this.loadBatchIntoWorkbench(batch);
          this.loadHistory();
          this.toast.success(
            `Generated ${batch.items.length} ${batch.questionTypeName} question(s). Review before saving.`,
          );
        },
        error: (err: Error) => {
          this.generateError.set(err.message);
          this.toast.error(err.message);
        },
      });
  }

  protected openBatch(batchId: string): void {
    this.aiApi
      .getBatch(batchId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (batch) => {
          this.loadBatchIntoWorkbench(batch);
          this.historyOpen.set(false);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected deleteHistoryBatch(batchId: string, event: Event): void {
    event.stopPropagation();
    this.deletingBatchId.set(batchId);

    this.aiApi
      .deleteBatch(batchId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deletingBatchId.set(null)),
      )
      .subscribe({
        next: () => {
          this.batches.update((list) => list.filter((item) => item.id !== batchId));
          if (this.activeBatch()?.id === batchId) {
            this.activeBatch.set(null);
            this.drafts.set([]);
          }
          this.toast.success('AI batch removed from history.');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected regenerateItem(draftId: string): void {
    const batch = this.activeBatch();

    if (!batch || this.regeneratingDraftId() !== null) {
      return;
    }

    this.regeneratingDraftId.set(draftId);

    this.aiApi
      .regenerateItem(batch.id, draftId, {
        customPrompt: this.configForm.controls.customPrompt.value.trim() || undefined,
        includeBilingual: batch.includeBilingual,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.regeneratingDraftId.set(null)),
      )
      .subscribe({
        next: (updated) => {
          const updatedItem = updated.items.find((entry) => entry.draftId === draftId);

          if (updatedItem) {
            this.activeBatch.set(updated);
            this.drafts.update((list) =>
              list.map((existing) =>
                existing.draftId === draftId ? toEditableDraft(updatedItem) : existing,
              ),
            );
            this.toast.success('Regenerated question draft.');
          }
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected toggleSelectAll(checked: boolean): void {
    this.drafts.update((list) =>
      list.map((item) => (item.status === 'pending' ? { ...item, selected: checked } : item)),
    );
  }

  protected toggleSelect(draftId: string, checked: boolean): void {
    this.drafts.update((list) =>
      list.map((item) => (item.draftId === draftId ? { ...item, selected: checked } : item)),
    );
  }

  protected toggleEdit(draftId: string): void {
    this.drafts.update((list) =>
      list.map((item) => (item.draftId === draftId ? { ...item, editing: !item.editing } : item)),
    );
  }

  protected updateDraftField(
    draftId: string,
    field: 'text' | 'answer' | 'explanation' | 'tagsText',
    value: string,
  ): void {
    this.drafts.update((list) =>
      list.map((item) => (item.draftId === draftId ? { ...item, [field]: value } : item)),
    );
  }

  protected updateDraftOptionText(draftId: string, optIndex: number, text: string): void {
    this.drafts.update((list) =>
      list.map((item) => {
        if (item.draftId !== draftId) {
          return item;
        }

        const options = item.options.map((opt, idx) => (idx === optIndex ? { ...opt, text } : opt));

        return { ...item, options };
      }),
    );
  }

  protected markDraftOptionCorrect(draftId: string, optIndex: number): void {
    this.drafts.update((list) =>
      list.map((item) => {
        if (item.draftId !== draftId) {
          return item;
        }

        const options = item.options.map((opt, idx) => ({
          ...opt,
          isCorrect: idx === optIndex,
        }));
        const selectedOption = options[optIndex];

        return {
          ...item,
          options,
          answer: selectedOption ? selectedOption.text : item.answer,
        };
      }),
    );
  }

  protected updateTranslatedField(
    draftId: string,
    field: 'text' | 'answer' | 'explanation',
    value: string,
  ): void {
    this.drafts.update((list) =>
      list.map((item) => {
        if (item.draftId !== draftId || !item.translated) {
          return item;
        }

        return {
          ...item,
          translated: {
            ...item.translated,
            [field]: value,
          },
        };
      }),
    );
  }

  protected updateTranslatedOptionText(draftId: string, optIndex: number, text: string): void {
    this.drafts.update((list) =>
      list.map((item) => {
        if (item.draftId !== draftId || !item.translated) {
          return item;
        }

        const options = item.translated.options.map((opt, idx) =>
          idx === optIndex ? { ...opt, text } : opt,
        );

        return {
          ...item,
          translated: {
            ...item.translated,
            options,
          },
        };
      }),
    );
  }

  protected saveSelected(): void {
    const batch = this.activeBatch();

    if (!batch || this.saving()) {
      return;
    }

    const selected = this.drafts().filter((item) => item.status === 'pending' && item.selected);

    if (selected.length === 0) {
      this.toast.error('Select at least one pending question to save.');
      return;
    }

    const payloadItems: SaveAiBatchItemPayload[] = selected.map((item) => ({
      draftId: item.draftId,
      text: item.text.trim(),
      options: item.options.map((opt) => ({
        key: opt.key,
        text: opt.text.trim(),
        isCorrect: opt.isCorrect,
      })),
      answer: item.answer.trim(),
      explanation: item.explanation.trim(),
      tags: item.tagsText
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter((tag) => tag.length > 0)
        .slice(0, 10),
      translated: item.translated
        ? {
            text: item.translated.text.trim(),
            options: item.translated.options.map((opt, idx) => ({
              key: opt.key,
              text: opt.text.trim(),
              isCorrect: item.options[idx]?.isCorrect ?? opt.isCorrect,
            })),
            answer: item.translated.answer.trim(),
            explanation: item.translated.explanation.trim(),
          }
        : null,
    }));

    this.saving.set(true);
    this.saveError.set(null);

    this.aiApi
      .saveBatch(batch.id, {
        items: payloadItems,
        status: this.saveStatus(),
        source: this.saveSource().trim() || 'AI Generated',
        includeBilingual: batch.includeBilingual,
        targetChapterId: batch.includeBilingual
          ? this.targetChapterId() || batch.targetChapterId
          : null,
        targetTopicId: batch.includeBilingual
          ? this.targetTopicId() || batch.targetTopicId || null
          : null,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.activeBatch.set(response.batch);
          this.lastSavedQuestions.set(response.savedQuestions);
          const updatedById = new Map(response.batch.items.map((item) => [item.draftId, item]));

          this.drafts.update((list) =>
            list.map((current) => {
              const latest = updatedById.get(current.draftId);

              if (!latest) {
                return current;
              }

              return latest.status === 'saved' ? toEditableDraft(latest) : current;
            }),
          );
          this.loadHistory();
          this.loadQuestionCounts();
          this.toast.success(
            `Saved ${response.savedCount} question(s) to Question Bank (${response.defaultStatus}).`,
          );
        },
        error: (err: Error) => {
          this.saveError.set(err.message);
          this.toast.error(err.message);
        },
      });
  }

  protected toggleHistory(): void {
    const next = !this.historyOpen();

    this.historyOpen.set(next);
    if (next) {
      this.loadHistory();
    }
  }

  protected parseTags(tagsText: string): string[] {
    return tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);
  }

  protected languageLabel(lang: QuestionLanguage): string {
    return lang === 'gu' ? 'Gujarati' : 'English';
  }

  protected dateLabel(iso: string): string {
    return new Date(iso).toLocaleString();
  }

  protected mediumCount(id: string): number {
    return this.questionCounts()?.byMedium[id] ?? 0;
  }

  protected standardCount(id: string): number {
    return this.questionCounts()?.byStandard[id] ?? 0;
  }

  protected subjectCount(id: string): number {
    return this.questionCounts()?.bySubject[id] ?? 0;
  }

  protected chapterCount(id: string): number {
    return this.questionCounts()?.byChapter[id] ?? 0;
  }

  protected topicCount(id: string): number {
    return this.questionCounts()?.byTopic[id] ?? 0;
  }

  protected questionTypeCount(id: string): number {
    const counts = this.questionCounts();

    if (!counts) {
      return 0;
    }

    return counts.buckets.length > 0 ||
      this.mediumId() !== '' ||
      this.standardId() !== '' ||
      this.subjectId() !== '' ||
      this.chapterId() !== '' ||
      this.topicId() !== ''
      ? (this.scopedQuestionTypeCounts().get(id) ?? 0)
      : (counts.byQuestionType[id] ?? 0);
  }

  protected difficultyCount(id: string): number {
    const counts = this.questionCounts();

    if (!counts) {
      return 0;
    }

    return counts.buckets.length > 0 ||
      this.mediumId() !== '' ||
      this.standardId() !== '' ||
      this.subjectId() !== '' ||
      this.chapterId() !== '' ||
      this.topicId() !== ''
      ? (this.scopedDifficultyCounts().get(id) ?? 0)
      : (counts.byDifficulty[id] ?? 0);
  }

  protected bloomCount(id: string): number {
    const counts = this.questionCounts();

    if (!counts) {
      return 0;
    }

    return counts.buckets.length > 0 ||
      this.mediumId() !== '' ||
      this.standardId() !== '' ||
      this.subjectId() !== '' ||
      this.chapterId() !== '' ||
      this.topicId() !== ''
      ? (this.scopedBloomCounts().get(id) ?? 0)
      : (counts.byBloom[id] ?? 0);
  }

  private loadInitialData(): void {
    this.loading.set(true);
    this.loadError.set(null);

    forkJoin({
      mediums: this.fetchAll((page, pageSize) => this.mediumsApi.list({ page, pageSize })),
      standards: this.fetchAll((page, pageSize) => this.standardsApi.list({ page, pageSize })),
      subjects: this.fetchAll((page, pageSize) => this.subjectsApi.list({ page, pageSize })),
      chapters: this.fetchAll((page, pageSize) => this.chaptersApi.list({ page, pageSize })),
      questionTypes: this.fetchAll((page, pageSize) =>
        this.questionTypesApi.list({ page, pageSize }),
      ),
      difficultyLevels: this.fetchAll((page, pageSize) =>
        this.difficultyLevelsApi.list({ page, pageSize }),
      ),
      bloomLevels: this.fetchAll((page, pageSize) => this.bloomLevelsApi.list({ page, pageSize })),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (masters: MasterData) => {
          this.mediums.set(masters.mediums);
          this.standards.set(masters.standards);
          this.subjects.set(masters.subjects);
          this.chapters.set(masters.chapters);
          this.questionTypes.set(masters.questionTypes);
          this.difficultyLevels.set(masters.difficultyLevels);
          this.bloomLevels.set(masters.bloomLevels);

          this.applyDefaultsAndQueryParams(masters);
          this.loadHistory();
          this.loadQuestionCounts();
        },
        error: (err: Error) => {
          this.loadError.set(err.message);
        },
      });
  }

  private applyDefaultsAndQueryParams(masters: MasterData): void {
    const query = this.route.snapshot.queryParamMap;
    const fromQuestionId = query.get('fromQuestionId');
    const qTextbookId = query.get('textbookId');

    const defaultQt =
      (query.get('questionTypeId')
        ? masters.questionTypes.find((q) => q.id === query.get('questionTypeId'))
        : undefined) ?? masters.questionTypes.find((q) => q.status === 'active');
    const defaultDiff =
      (query.get('difficultyLevelId')
        ? masters.difficultyLevels.find((d) => d.id === query.get('difficultyLevelId'))
        : undefined) ?? masters.difficultyLevels.find((d) => d.status === 'active');
    const qBloomId = query.get('bloomLevelId');
    const qCount = Number(query.get('count'));

    if (defaultQt) {
      this.configForm.controls.questionTypeId.setValue(defaultQt.id);
    }

    if (defaultDiff) {
      this.configForm.controls.difficultyLevelId.setValue(defaultDiff.id);
    }

    if (qBloomId && masters.bloomLevels.some((b) => b.id === qBloomId)) {
      this.configForm.controls.bloomLevelId.setValue(qBloomId);
    }

    if (Number.isFinite(qCount) && qCount > 0) {
      this.setCount(qCount);
    }

    if (qTextbookId) {
      this.mode.set('textbook_rag');
      this.loadReadyTextbooks(qTextbookId);
    }

    if (fromQuestionId) {
      this.mode.set('variation');
      this.questionsApi
        .get(fromQuestionId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (question) => this.applySourceQuestion(question),
          error: (err: Error) => this.toast.error(err.message),
        });
      return;
    }

    const qChapterId = query.get('chapterId');
    const qSubjectId = query.get('subjectId');
    const qStandardId = query.get('standardId');
    const qMediumId = query.get('mediumId');
    const qTopicId = query.get('topicId');

    if (qChapterId) {
      const ch = masters.chapters.find((c) => c.id === qChapterId);

      if (ch) {
        this.applyCurriculumIds(ch.mediumId, ch.standardId, ch.subjectId, ch.id, qTopicId ?? '');
        return;
      }
    }

    const firstMedium = masters.mediums.find((m) => m.status === 'active');
    const chosenMediumId = qMediumId ?? firstMedium?.id ?? '';

    this.mediumId.set(chosenMediumId);
    this.configForm.controls.mediumId.setValue(chosenMediumId, { emitEvent: false });

    const firstStandard =
      (qStandardId ? masters.standards.find((s) => s.id === qStandardId) : undefined) ??
      masters.standards.find((s) => s.status === 'active' && s.mediumId === chosenMediumId);
    const chosenStandardId = firstStandard?.id ?? '';

    this.standardId.set(chosenStandardId);
    this.configForm.controls.standardId.setValue(chosenStandardId, { emitEvent: false });

    const firstSubject =
      (qSubjectId ? masters.subjects.find((s) => s.id === qSubjectId) : undefined) ??
      masters.subjects.find((s) => s.status === 'active' && s.standardId === chosenStandardId);
    const chosenSubjectId = firstSubject?.id ?? '';

    this.subjectId.set(chosenSubjectId);
    this.configForm.controls.subjectId.setValue(chosenSubjectId, { emitEvent: false });

    const firstChapter = masters.chapters.find(
      (c) => c.status === 'active' && c.subjectId === chosenSubjectId,
    );
    const chosenChapterId = firstChapter?.id ?? '';

    this.chapterId.set(chosenChapterId);
    this.configForm.controls.chapterId.setValue(chosenChapterId, { emitEvent: false });

    if (chosenChapterId !== '') {
      this.loadTopics(chosenChapterId, qTopicId);
    }
  }

  private applySourceQuestion(question: QuestionRecord): void {
    this.selectedSourceQuestion.set(question);
    this.applyCurriculumIds(
      question.mediumId,
      question.standardId,
      question.subjectId,
      question.chapterId,
      question.topicId ?? '',
    );
    this.configForm.controls.questionTypeId.setValue(question.questionTypeId);
    this.configForm.controls.difficultyLevelId.setValue(question.difficultyLevelId);
    this.configForm.controls.bloomLevelId.setValue(question.bloomLevelId ?? '');
  }

  private applyCurriculumIds(
    mediumId: string,
    standardId: string,
    subjectId: string,
    chapterId: string,
    topicId: string,
  ): void {
    this.mediumId.set(mediumId);
    this.standardId.set(standardId);
    this.subjectId.set(subjectId);
    this.chapterId.set(chapterId);
    this.topicId.set(topicId);

    this.configForm.patchValue(
      {
        mediumId,
        standardId,
        subjectId,
        chapterId,
        topicId,
      },
      { emitEvent: false },
    );
    this.loadTopics(chapterId, topicId || null);

    if (this.includeBilingual()) {
      this.resolveTargetMapping();
    }
  }

  private wireCascadeListeners(): void {
    const controls = this.configForm.controls;

    controls.mediumId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((mediumId) => {
        this.mediumId.set(mediumId);
        const firstStd = this.standards().find(
          (s) => s.status === 'active' && (mediumId === '' || s.mediumId === mediumId),
        );
        const stdId = firstStd?.id ?? '';

        controls.standardId.setValue(stdId);
      });

    controls.standardId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((standardId) => {
        this.standardId.set(standardId);
        const firstSub = this.subjects().find(
          (s) => s.status === 'active' && s.standardId === standardId,
        );
        const subId = firstSub?.id ?? '';

        controls.subjectId.setValue(subId);
      });

    controls.subjectId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((subjectId) => {
        this.subjectId.set(subjectId);
        const firstCh = this.chapters().find(
          (c) => c.status === 'active' && c.subjectId === subjectId,
        );
        const chId = firstCh?.id ?? '';

        controls.chapterId.setValue(chId);
      });

    controls.chapterId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((chapterId) => {
        this.chapterId.set(chapterId);
        this.topicId.set('');
        controls.topicId.setValue('', { emitEvent: false });
        this.loadTopics(chapterId, null);

        if (this.includeBilingual() && chapterId !== '') {
          this.resolveTargetMapping();
        }
      });

    controls.topicId.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((topicId) => {
      this.topicId.set(topicId);

      if (this.includeBilingual() && this.chapterId() !== '') {
        this.resolveTargetMapping();
      }
    });
  }

  private wireSourceSearch(): void {
    this.sourceSearchInput$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((query) => {
        this.searchSourceQuestions(query);
      });
  }

  private searchSourceQuestions(query: string): void {
    this.sourceSearching.set(true);
    this.questionsApi
      .list({
        search: query.trim() || undefined,
        chapterId: this.chapterId() || undefined,
        pageSize: 10,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.sourceSearching.set(false)),
      )
      .subscribe({
        next: (page) => {
          this.sourceSearchResults.set(page.items);
        },
        error: () => {
          this.sourceSearchResults.set([]);
        },
      });
  }

  private loadTopics(chapterId: string, selectedTopicId: string | null): void {
    this.topicsRequestId += 1;
    const reqId = this.topicsRequestId;

    if (chapterId === '') {
      this.topics.set([]);
      return;
    }

    this.topicsLoading.set(true);
    this.configForm.controls.topicId.disable({ emitEvent: false });
    this.topicsApi
      .list({ chapterId, page: 1, pageSize: MASTER_FETCH_LIMIT })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (reqId === this.topicsRequestId) {
            this.topicsLoading.set(false);
            this.configForm.controls.topicId.enable({ emitEvent: false });
          }
        }),
      )
      .subscribe({
        next: (page) => {
          if (reqId !== this.topicsRequestId) {
            return;
          }

          const active = page.items.filter((t) => t.status === 'active');

          this.topics.set(active);
          if (selectedTopicId && active.some((t) => t.id === selectedTopicId)) {
            this.topicId.set(selectedTopicId);
            this.configForm.controls.topicId.setValue(selectedTopicId, { emitEvent: false });
          }
        },
        error: () => {
          if (reqId === this.topicsRequestId) {
            this.topics.set([]);
          }
        },
      });
  }

  private loadTargetTopics(chapterId: string, selectedTopicId: string | null): void {
    this.targetTopicsRequestId += 1;
    const reqId = this.targetTopicsRequestId;

    if (chapterId === '') {
      this.targetTopics.set([]);
      return;
    }

    this.targetTopicsLoading.set(true);
    this.topicsApi
      .list({ chapterId, page: 1, pageSize: MASTER_FETCH_LIMIT })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (reqId === this.targetTopicsRequestId) {
            this.targetTopicsLoading.set(false);
          }
        }),
      )
      .subscribe({
        next: (page) => {
          if (reqId !== this.targetTopicsRequestId) {
            return;
          }

          const active = page.items.filter((t) => t.status === 'active');

          this.targetTopics.set(active);
          if (selectedTopicId && active.some((t) => t.id === selectedTopicId)) {
            this.targetTopicId.set(selectedTopicId);
          }
        },
        error: () => {
          if (reqId === this.targetTopicsRequestId) {
            this.targetTopics.set([]);
          }
        },
      });
  }

  private resolveTargetMapping(): void {
    const chId = this.chapterId();

    if (chId === '') {
      return;
    }

    this.mappingTarget.set(true);
    this.targetMappingNote.set(null);

    this.questionsApi
      .mapTarget(chId, this.targetLanguage(), this.topicId() || null)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.mappingTarget.set(false)),
      )
      .subscribe({
        next: (mapping) => {
          if (mapping.chapterId) {
            this.targetChapterId.set(mapping.chapterId);
            this.targetTopicId.set(mapping.topicId ?? '');
            this.loadTargetTopics(mapping.chapterId, mapping.topicId);
            this.targetMappingNote.set(
              `Auto-mapped (${mapping.matchedBy}): ${mapping.standardName ?? ''} -> ${mapping.subjectName ?? ''} -> ${mapping.chapterName ?? ''}`,
            );
          } else {
            this.targetChapterId.set('');
            this.targetTopicId.set('');
            this.targetMappingNote.set(
              `No automatic ${this.languageLabel(this.targetLanguage())} chapter match found. Pick Target Chapter below.`,
            );
          }
        },
        error: () => {
          this.targetMappingNote.set('Could not resolve target medium chapter automatically.');
        },
      });
  }

  private loadQuestionCounts(): void {
    this.aiApi
      .getQuestionCounts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (counts) => {
          this.questionCounts.set(counts);
        },
        error: () => {
          // Non-blocking: keep previous or default zero counts if fetch fails.
        },
      });
  }

  private loadHistory(): void {
    this.historyLoading.set(true);
    this.aiApi
      .listBatches(1, 20)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.historyLoading.set(false)),
      )
      .subscribe({
        next: (page) => {
          this.batches.set(page.items);
        },
        error: () => {
          this.batches.set([]);
        },
      });
  }

  private loadReadyTextbooks(preselectId?: string): void {
    this.textbooksLoading.set(true);
    this.textbooksApi
      .list('school', { readyOnly: true, page: 1, pageSize: 50 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.textbooksLoading.set(false)),
      )
      .subscribe({
        next: (page) => {
          this.readyTextbooks.set(page.items);
          const pick =
            (preselectId ? page.items.find((b) => b.id === preselectId)?.id : undefined) ??
            page.items[0]?.id ??
            '';

          this.selectedTextbookId.set(pick);
        },
        error: () => {
          this.readyTextbooks.set([]);
        },
      });
  }

  private loadBatchIntoWorkbench(batch: AiGenerationBatchRecord): void {
    this.activeBatch.set(batch);
    this.drafts.set(batch.items.map(toEditableDraft));
    this.saveStatus.set('inactive');
  }

  private fetchAll<T>(
    loader: (page: number, limit: number) => Observable<{ items: T[]; total: number }>,
  ): Observable<T[]> {
    return loader(1, MASTER_FETCH_LIMIT).pipe(
      expand((pageData, index) => {
        const nextPage = index + 2;
        const fetched = (index + 1) * MASTER_FETCH_LIMIT;

        return fetched < pageData.total ? loader(nextPage, MASTER_FETCH_LIMIT) : EMPTY;
      }),
      map((pageData) => pageData.items),
      reduce((all, items) => [...all, ...items], [] as T[]),
    );
  }
}

function toEditableDraft(item: AiGeneratedDraftItem): EditableDraftState {
  return {
    draftId: item.draftId,
    selected: item.status === 'pending',
    editing: false,
    status: item.status,
    savedQuestionId: item.savedQuestionId,
    savedSecondaryQuestionId: item.savedSecondaryQuestionId,
    duplicateWarning: item.duplicateWarning,
    sourcePage: item.sourcePage ?? null,
    sourceExcerpt: item.sourceExcerpt ?? '',
    text: item.text,
    options: item.options.map((opt) => ({ ...opt })),
    answer: item.answer,
    explanation: item.explanation,
    tagsText: item.tags.join(', '),
    translated: item.translated
      ? {
          text: item.translated.text,
          options: item.translated.options.map((opt) => ({ ...opt })),
          answer: item.translated.answer,
          explanation: item.translated.explanation,
        }
      : null,
  };
}
