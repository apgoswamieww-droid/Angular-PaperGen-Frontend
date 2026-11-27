import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, expand, finalize, forkJoin, map, reduce, type Observable } from 'rxjs';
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
  LinkedTranslationSummary,
  QuestionLanguage,
  QuestionOption,
  QuestionRecord,
  QuestionStatus,
  TranslationStatus,
} from '../../core/api/questions.types';
import { StandardsService } from '../../core/api/standards.service';
import type { StandardRecord } from '../../core/api/standards.types';
import { SubjectsService } from '../../core/api/subjects.service';
import type { SubjectRecord } from '../../core/api/subjects.types';
import { TopicsService } from '../../core/api/topics.service';
import type { TopicRecord } from '../../core/api/topics.types';
import { requiredValidator } from '../../shared/forms/validators';
import { Icon } from '../../shared/icon/icon';
import { MathContent } from '../../shared/math/math-content';
import { mathTextFromHtml } from '../../shared/math/mathml-paste';
import { recognizeImage, type OcrLanguage } from '../../shared/ocr/image-ocr';
import { ToastService } from '../../shared/toast/toast.service';

interface OptionControls {
  key: FormControl<string>;
  text: FormControl<string>;
  isCorrect: FormControl<boolean>;
}

type OptionForm = FormGroup<OptionControls>;

type SaveMode = 'redirect' | 'new';

interface MasterData {
  mediums: MediumRecord[];
  standards: StandardRecord[];
  subjects: SubjectRecord[];
  chapters: ChapterRecord[];
  questionTypes: QuestionTypeRecord[];
  difficultyLevels: DifficultyLevelRecord[];
  bloomLevels: BloomLevelRecord[];
}

interface PreviewOption {
  key: string;
  text: string;
}

interface QuestionPreview {
  text: string;
  options: PreviewOption[];
}

interface InsertTarget {
  start: number;
  end: number;
  optionIndex: number | null;
}

const BLOOM_BY_DIFFICULTY: Record<string, string> = {
  easy: 'remember',
  medium: 'apply',
  hard: 'evaluate',
};

const MASTER_FETCH_LIMIT = 50;
const MAX_OPTIONS = 10;
const OPTION_TEXT_MAX = 1000;
const TAGS_MAX = 20;
const TAG_MAX_LENGTH = 30;

@Component({
  selector: 'app-question-form',
  imports: [ReactiveFormsModule, RouterLink, Icon, MathContent],
  templateUrl: './question-form.html',
  styleUrl: './question-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionForm {
  private readonly questionsApi = inject(QuestionsService);
  private readonly mediumsApi = inject(MediumsService);
  private readonly standardsApi = inject(StandardsService);
  private readonly subjectsApi = inject(SubjectsService);
  private readonly chaptersApi = inject(ChaptersService);
  private readonly topicsApi = inject(TopicsService);
  private readonly questionTypesApi = inject(QuestionTypesService);
  private readonly difficultyLevelsApi = inject(DifficultyLevelsService);
  private readonly bloomLevelsApi = inject(BloomLevelsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly toast = inject(ToastService);

  private readonly questionId = this.route.snapshot.paramMap.get('id');
  private readonly translateFromId =
    this.route.snapshot.queryParamMap?.get('translateFrom') ?? null;
  protected readonly editing = this.questionId !== null;
  protected readonly translatingExisting =
    this.questionId === null && this.translateFromId !== null;

  private topicsRequestId = 0;
  private secondaryTopicsRequestId = 0;
  private activeOptionIndex: number | null = null;
  private equationTarget: InsertTarget | null = null;

  private readonly questionInput = viewChild<ElementRef<HTMLTextAreaElement>>('questionText');
  private readonly equationInput = viewChild<ElementRef<HTMLTextAreaElement>>('equationInput');

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly savingMode = signal<SaveMode | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly saveNotice = signal<string | null>(null);
  protected readonly topicsLoading = signal(false);
  protected readonly topicsError = signal<string | null>(null);
  protected readonly secondaryTopicsLoading = signal(false);
  protected readonly preview = signal<QuestionPreview>({
    text: '',
    options: [],
  });
  protected readonly secondaryPreview = signal<QuestionPreview>({
    text: '',
    options: [],
  });
  protected readonly sourceQuestion = signal<QuestionRecord | null>(null);
  protected readonly linkedTranslations = signal<LinkedTranslationSummary[]>([]);
  protected readonly currentTranslationStatus = signal<TranslationStatus>('original');
  protected readonly bilingualEnabled = signal(false);
  protected readonly translating = signal(false);
  protected readonly translationError = signal<string | null>(null);
  protected readonly translationMeta = signal<{ provider: string; model: string } | null>(null);
  protected readonly secondaryTranslationStatus = signal<TranslationStatus>('verified');
  protected readonly ocrBusy = signal(false);
  protected readonly ocrStatus = signal('');
  protected readonly ocrError = signal<string | null>(null);
  protected readonly ocrLanguage = signal<OcrLanguage>('eng+guj');
  protected readonly equationOpen = signal(false);
  protected readonly equationLatex = signal('');
  protected readonly equationDisplay = signal(false);
  protected readonly equationPreview = computed(() => {
    const latex = this.equationLatex().trim();

    return latex === ''
      ? ''
      : `${this.equationDisplay() ? '$$' : '$'}${latex}${this.equationDisplay() ? '$$' : '$'}`;
  });

  protected readonly mediums = signal<MediumRecord[]>([]);
  protected readonly standards = signal<StandardRecord[]>([]);
  protected readonly subjects = signal<SubjectRecord[]>([]);
  protected readonly chapters = signal<ChapterRecord[]>([]);
  protected readonly topics = signal<TopicRecord[]>([]);
  protected readonly secondaryTopics = signal<TopicRecord[]>([]);
  protected readonly questionTypes = signal<QuestionTypeRecord[]>([]);
  protected readonly difficultyLevels = signal<DifficultyLevelRecord[]>([]);
  protected readonly bloomLevels = signal<BloomLevelRecord[]>([]);

  protected readonly selectedMedium = signal('');
  protected readonly selectedStandard = signal('');
  protected readonly selectedSubject = signal('');
  protected readonly selectedChapter = signal('');
  protected readonly secondarySelectedMedium = signal('');
  protected readonly secondarySelectedStandard = signal('');
  protected readonly secondarySelectedSubject = signal('');
  protected readonly secondarySelectedChapter = signal('');
  protected readonly selectedQuestionType = signal('');
  protected readonly selectedDifficulty = signal('');
  protected readonly selectedBloom = signal('');

  protected readonly primaryLanguage = computed<QuestionLanguage>(() =>
    this.languageOfMedium(this.selectedMedium()),
  );
  protected readonly targetLanguage = computed<QuestionLanguage>(() =>
    this.primaryLanguage() === 'en' ? 'gu' : 'en',
  );

  protected readonly form = new FormGroup({
    text: new FormControl('', {
      nonNullable: true,
      validators: [requiredValidator, Validators.maxLength(5000)],
    }),
    mediumId: new FormControl('', {
      nonNullable: true,
      validators: [requiredValidator],
    }),
    standardId: new FormControl('', {
      nonNullable: true,
      validators: [requiredValidator],
    }),
    subjectId: new FormControl('', {
      nonNullable: true,
      validators: [requiredValidator],
    }),
    chapterId: new FormControl('', {
      nonNullable: true,
      validators: [requiredValidator],
    }),
    topicId: new FormControl('', { nonNullable: true }),
    questionTypeId: new FormControl('', {
      nonNullable: true,
      validators: [requiredValidator],
    }),
    difficultyLevelId: new FormControl('', {
      nonNullable: true,
      validators: [requiredValidator],
    }),
    bloomLevelId: new FormControl('', { nonNullable: true }),
    options: new FormArray<OptionForm>([]),
    answer: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(5000)],
    }),
    explanation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(5000)],
    }),
    source: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
    tags: new FormControl('', { nonNullable: true }),
    status: new FormControl<QuestionStatus>('active', { nonNullable: true }),
  });

  protected readonly secondaryForm = new FormGroup({
    text: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(5000)],
    }),
    mediumId: new FormControl('', { nonNullable: true }),
    standardId: new FormControl('', { nonNullable: true }),
    subjectId: new FormControl('', { nonNullable: true }),
    chapterId: new FormControl('', { nonNullable: true }),
    topicId: new FormControl('', { nonNullable: true }),
    options: new FormArray<OptionForm>([]),
    answer: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(5000)],
    }),
    explanation: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(5000)],
    }),
    status: new FormControl<QuestionStatus>('inactive', { nonNullable: true }),
  });

  protected readonly mediumOptions = computed(() =>
    this.mediums().filter(
      (medium) => medium.status === 'active' || medium.id === this.selectedMedium(),
    ),
  );

  protected readonly standardOptions = computed(() =>
    this.standards().filter(
      (standard) =>
        standard.mediumId === this.selectedMedium() &&
        (standard.status === 'active' || standard.id === this.selectedStandard()),
    ),
  );

  protected readonly subjectOptions = computed(() =>
    this.subjects().filter(
      (subject) =>
        subject.standardId === this.selectedStandard() &&
        (subject.status === 'active' || subject.id === this.selectedSubject()),
    ),
  );

  protected readonly chapterOptions = computed(() =>
    this.chapters().filter(
      (chapter) =>
        chapter.subjectId === this.selectedSubject() &&
        (chapter.status === 'active' || chapter.id === this.selectedChapter()),
    ),
  );

  protected readonly topicOptions = computed(() =>
    this.topics().filter(
      (topic) => topic.status === 'active' || topic.id === this.form.controls.topicId.value,
    ),
  );

  protected readonly secondaryMediumOptions = computed(() =>
    this.mediums().filter(
      (medium) => medium.status === 'active' || medium.id === this.secondarySelectedMedium(),
    ),
  );

  protected readonly secondaryStandardOptions = computed(() =>
    this.standards().filter(
      (standard) =>
        standard.mediumId === this.secondarySelectedMedium() &&
        (standard.status === 'active' || standard.id === this.secondarySelectedStandard()),
    ),
  );

  protected readonly secondarySubjectOptions = computed(() =>
    this.subjects().filter(
      (subject) =>
        subject.standardId === this.secondarySelectedStandard() &&
        (subject.status === 'active' || subject.id === this.secondarySelectedSubject()),
    ),
  );

  protected readonly secondaryChapterOptions = computed(() =>
    this.chapters().filter(
      (chapter) =>
        chapter.subjectId === this.secondarySelectedSubject() &&
        (chapter.status === 'active' || chapter.id === this.secondarySelectedChapter()),
    ),
  );

  protected readonly secondaryTopicOptions = computed(() =>
    this.secondaryTopics().filter(
      (topic) =>
        topic.status === 'active' || topic.id === this.secondaryForm.controls.topicId.value,
    ),
  );

  protected readonly questionTypeOptions = computed(() =>
    this.questionTypes().filter(
      (type) => type.status === 'active' || type.id === this.selectedQuestionType(),
    ),
  );

  protected readonly difficultyOptions = computed(() =>
    this.difficultyLevels().filter(
      (level) => level.status === 'active' || level.id === this.selectedDifficulty(),
    ),
  );

  protected readonly bloomOptions = computed(() =>
    this.bloomLevels().filter(
      (level) => level.status === 'active' || level.id === this.selectedBloom(),
    ),
  );

  constructor() {
    this.bindCascade();
    this.bindPreview();
    this.load();
  }

  protected get options(): FormArray<OptionForm> {
    return this.form.controls.options;
  }

  protected get secondaryOptions(): FormArray<OptionForm> {
    return this.secondaryForm.controls.options;
  }

  protected get canAddOption(): boolean {
    return this.options.length < MAX_OPTIONS;
  }

  protected addOption(): void {
    if (!this.canAddOption) {
      return;
    }

    this.options.push(
      this.createOption({
        key: this.nextOptionKey(),
        text: '',
        isCorrect: false,
      }),
    );
  }

  protected removeOption(index: number): void {
    this.options.removeAt(index);

    if (this.activeOptionIndex === null) {
      return;
    }

    this.activeOptionIndex =
      this.activeOptionIndex === index
        ? null
        : this.activeOptionIndex > index
          ? this.activeOptionIndex - 1
          : this.activeOptionIndex;
  }

  protected optionError(index: number, control: 'text'): boolean {
    const field = this.options.at(index).controls[control];

    return field.invalid && field.touched;
  }

  protected isFieldInvalid(
    control:
      | 'text'
      | 'mediumId'
      | 'standardId'
      | 'subjectId'
      | 'chapterId'
      | 'questionTypeId'
      | 'difficultyLevelId'
      | 'answer'
      | 'explanation'
      | 'source',
  ): boolean {
    const field = this.form.controls[control];

    return field.invalid && field.touched;
  }

  protected onMediumChange(): void {
    this.resetHierarchy('standard');
  }

  protected onStandardChange(): void {
    this.resetHierarchy('subject');
  }

  protected onSubjectChange(): void {
    this.resetHierarchy('chapter');
  }

  protected onChapterChange(): void {
    this.form.controls.topicId.setValue('', { emitEvent: false });
  }

  protected onSecondaryMediumChange(): void {
    this.secondaryForm.patchValue({ standardId: '', subjectId: '', chapterId: '' });
    this.secondaryForm.controls.topicId.setValue('', { emitEvent: false });
  }

  protected onSecondaryStandardChange(): void {
    this.secondaryForm.patchValue({ subjectId: '', chapterId: '' });
    this.secondaryForm.controls.topicId.setValue('', { emitEvent: false });
  }

  protected onSecondarySubjectChange(): void {
    this.secondaryForm.patchValue({ chapterId: '' });
    this.secondaryForm.controls.topicId.setValue('', { emitEvent: false });
  }

  protected onSecondaryChapterChange(): void {
    this.secondaryForm.controls.topicId.setValue('', { emitEvent: false });
  }

  protected languageLabel(language: QuestionLanguage): string {
    return language === 'gu' ? 'Gujarati (ગુજરાતી)' : 'English';
  }

  protected onBilingualToggle(enabled: boolean): void {
    this.bilingualEnabled.set(enabled);
    this.translationError.set(null);

    if (!enabled) {
      return;
    }

    this.syncSecondaryOptionsFromPrimary();
    this.prefillSecondaryMapping(
      this.form.controls.chapterId.value,
      this.form.controls.topicId.value || null,
      this.targetLanguage(),
    );
    this.refreshPreview();
  }

  protected autoTranslateSecondary(): void {
    if (this.translating()) {
      return;
    }

    const sourceRecord = this.sourceQuestion();
    const isSourceMode = this.translatingExisting && sourceRecord !== null;
    const primaryValue = this.form.getRawValue();
    const sourceText = isSourceMode ? sourceRecord.text : primaryValue.text.trim();

    if (sourceText === '') {
      const message = 'Enter the question prompt first before auto-translating.';
      this.translationError.set(message);
      this.toast.error(message);
      return;
    }

    const sourceOptions = isSourceMode
      ? sourceRecord.options
      : primaryValue.options.map((opt, index) => ({
          key: opt.key.trim().toUpperCase() || this.optionLetter(index),
          text: opt.text.trim(),
          isCorrect: opt.isCorrect,
        }));
    const sourceAnswer = isSourceMode ? sourceRecord.answer : primaryValue.answer.trim();
    const sourceExplanation = isSourceMode
      ? sourceRecord.explanation
      : primaryValue.explanation.trim();
    const sourceChapterId = isSourceMode ? sourceRecord.chapterId : primaryValue.chapterId;
    const sourceTopicId = isSourceMode ? sourceRecord.topicId : primaryValue.topicId || null;
    const sourceLanguage: QuestionLanguage = isSourceMode
      ? (sourceRecord.language ?? this.languageOfMedium(sourceRecord.mediumId))
      : this.primaryLanguage();
    const targetLang: QuestionLanguage = sourceLanguage === 'en' ? 'gu' : 'en';

    this.translating.set(true);
    this.translationError.set(null);

    this.questionsApi
      .translateDraft({
        sourceLanguage,
        targetLanguage: targetLang,
        text: sourceText,
        chapterId: sourceChapterId || undefined,
        topicId: sourceTopicId,
        options: sourceOptions.filter((opt) => opt.text !== ''),
        answer: sourceAnswer,
        explanation: sourceExplanation,
      })
      .pipe(
        finalize(() => this.translating.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (result) => {
          this.translationMeta.set({ provider: result.provider, model: result.model });

          if (isSourceMode) {
            this.applyTranslatedIntoPrimaryForm(result);
            this.currentTranslationStatus.set('ai_draft');
          } else {
            this.applyTranslatedIntoSecondaryForm(result);
            this.secondaryTranslationStatus.set('ai_draft');
          }

          this.toast.success(
            `Draft translated to ${this.languageLabel(targetLang)}. Review and save.`,
          );
        },
        error: (error: unknown) => {
          const message = this.messageOf(error);
          this.translationError.set(message);
          this.toast.error(message);
        },
      });
  }

  protected markSecondaryVerified(): void {
    this.secondaryTranslationStatus.set('verified');
  }

  protected retry(): void {
    this.load();
  }

  protected dismissError(): void {
    this.saveError.set(null);
  }

  protected optionLetter(index: number): string {
    return String.fromCharCode(65 + index);
  }

  protected focusQuestion(): void {
    this.activeOptionIndex = null;
  }

  protected focusOption(index: number): void {
    this.activeOptionIndex = index;
  }

  protected onOcrLanguageChange(event: Event): void {
    this.ocrLanguage.set((event.target as HTMLSelectElement).value as OcrLanguage);
  }

  protected insertFraction(): void {
    this.insertLatexTemplate('\\frac{}{}', 6);
  }

  protected insertPower(): void {
    this.insertLatexTemplate('x^{2}', 3, 4);
  }

  protected insertSubscript(): void {
    this.insertLatexTemplate('x_{2}', 3, 4);
  }

  protected insertRoot(): void {
    this.insertLatexTemplate('\\sqrt{}', 6);
  }

  protected insertSum(): void {
    this.insertLatexTemplate('\\sum_{i=1}^{n}');
  }

  protected insertIntegral(): void {
    this.insertLatexTemplate('\\int_{a}^{b}');
  }

  protected insertSymbol(
    symbol: 'pi' | 'times' | 'divide' | 'le' | 'ge' | 'ne' | 'pm' | 'infinity' | 'degree',
  ): void {
    const symbols = {
      pi: '\\pi',
      times: '\\times',
      divide: '\\div',
      le: '\\le',
      ge: '\\ge',
      ne: '\\ne',
      pm: '\\pm',
      infinity: '\\infty',
      degree: '^\\circ',
    } as const;

    this.insertLatexTemplate(symbols[symbol]);
  }

  protected openEquation(): void {
    const target = this.currentTarget();
    const selected = this.targetControl(target.optionIndex).value.slice(target.start, target.end);
    const latex = this.stripMathDelimiters(selected);

    this.equationTarget = target;
    this.equationLatex.set(latex);
    this.equationDisplay.set(selected.trim().startsWith('$$'));
    this.equationOpen.set(true);

    setTimeout(() => this.equationInput()?.nativeElement.focus());
  }

  protected closeEquation(): void {
    this.equationOpen.set(false);
    this.equationTarget = null;
  }

  protected onEquationInput(event: Event): void {
    this.equationLatex.set((event.target as HTMLTextAreaElement).value);
  }

  protected onEquationDisplayChange(event: Event): void {
    this.equationDisplay.set((event.target as HTMLInputElement).checked);
  }

  protected insertEquation(): void {
    const latex = this.equationLatex().trim();

    if (latex === '') {
      return;
    }

    const target = this.equationTarget ?? this.currentTarget();
    const snippet = this.equationDisplay() ? `$$${latex}$$` : `$${latex}$`;

    this.insertText(snippet, target.start, target.end, target.optionIndex);
    this.closeEquation();
  }

  protected onQuestionPaste(event: ClipboardEvent): void {
    this.activeOptionIndex = null;
    this.handlePaste(event);
  }

  protected onOptionPaste(event: ClipboardEvent, index: number): void {
    this.activeOptionIndex = index;
    this.handlePaste(event);
  }

  private handlePaste(event: ClipboardEvent): void {
    const clipboard = event.clipboardData;

    if (clipboard === null) {
      return;
    }

    const image = Array.from(clipboard.items).find((item) => item.type.startsWith('image/'));

    if (image !== undefined) {
      const file = image.getAsFile();

      if (file !== null) {
        event.preventDefault();
        this.readImage(file, this.currentTarget());
        return;
      }
    }

    const html = clipboard.getData('text/html');

    if (/<math[\s>]/i.test(html)) {
      event.preventDefault();
      void this.pasteMathHtml(html, this.currentTarget());
      return;
    }

    const plain = clipboard.getData('text/plain');

    if (/<math[\s>]/i.test(plain)) {
      event.preventDefault();
      void this.pasteMathHtml(plain, this.currentTarget());
    }
  }

  protected dismissOcrError(): void {
    this.ocrError.set(null);
  }

  protected save(mode: SaveMode = 'redirect'): void {
    if (this.saving()) {
      return;
    }

    this.saveError.set(null);
    this.saveNotice.set(null);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      const message = 'Please complete the required fields before saving.';
      this.saveError.set(message);
      this.toast.error(message);
      return;
    }

    const value = this.form.getRawValue();
    const options = value.options.map((option, index) => ({
      key: option.key.trim().toUpperCase() || this.optionLetter(index),
      text: option.text.trim(),
      isCorrect: option.isCorrect,
    }));

    if (options.length > 0 && options.length < 2) {
      const message = 'Add at least two options, or remove options entirely.';
      this.saveError.set(message);
      this.toast.error(message);
      return;
    }

    if (options.length > 0 && !options.some((option) => option.isCorrect)) {
      const message = 'Mark at least one option as correct.';
      this.saveError.set(message);
      this.toast.error(message);
      return;
    }

    const answer = value.answer.trim();
    const hasCorrectOption = options.some((option) => option.isCorrect);

    if (value.status === 'active' && answer === '' && !hasCorrectOption) {
      const message =
        'Active questions need an answer key. Enter an answer or mark a correct option.';
      this.saveError.set(message);
      this.toast.error(message);
      return;
    }

    const tags = this.parseTags(value.tags);

    if (tags.length > TAGS_MAX) {
      const message = `Use ${TAGS_MAX} tags or fewer.`;
      this.saveError.set(message);
      this.toast.error(message);
      return;
    }

    if (tags.some((tag) => tag.length > TAG_MAX_LENGTH)) {
      const message = `Each tag must be ${TAG_MAX_LENGTH} characters or fewer.`;
      this.saveError.set(message);
      this.toast.error(message);
      return;
    }

    const payload = {
      text: value.text.trim(),
      chapterId: value.chapterId,
      topicId: value.topicId || null,
      questionTypeId: value.questionTypeId,
      difficultyLevelId: value.difficultyLevelId,
      bloomLevelId: value.bloomLevelId || null,
      options,
      answer,
      explanation: value.explanation.trim(),
      source: value.source.trim(),
      tags,
      status: value.status,
    };

    this.savingMode.set(mode);
    this.saving.set(true);

    let request: Observable<QuestionRecord>;

    if (this.editing && this.questionId !== null) {
      request = this.questionsApi.update(this.questionId, payload);
    } else if (this.translatingExisting && this.translateFromId !== null) {
      const source = this.sourceQuestion();
      const targetLang: QuestionLanguage = source
        ? (source.language ?? this.languageOfMedium(source.mediumId)) === 'en'
          ? 'gu'
          : 'en'
        : this.primaryLanguage();

      request = this.questionsApi.generateTranslation(this.translateFromId, {
        targetLanguage: targetLang,
        targetChapterId: payload.chapterId,
        targetTopicId: payload.topicId,
        text: payload.text,
        options: payload.options,
        answer: payload.answer,
        explanation: payload.explanation,
        status: payload.status,
        translationStatus:
          this.currentTranslationStatus() === 'ai_draft' && payload.status === 'active'
            ? 'verified'
            : this.currentTranslationStatus(),
      });
    } else if (this.bilingualEnabled()) {
      const secondaryPayload = this.validateAndBuildSecondaryPayload(payload);

      if (secondaryPayload === null) {
        this.saving.set(false);
        this.savingMode.set(null);
        return;
      }

      const secondaryStatus =
        this.secondaryTranslationStatus() === 'ai_draft' && secondaryPayload.status === 'active'
          ? 'verified'
          : this.secondaryTranslationStatus();

      request = this.questionsApi
        .createBilingual({
          primary: payload,
          secondary: secondaryPayload,
          secondaryTranslationStatus: secondaryStatus,
        })
        .pipe(map((res) => res.primary));
    } else {
      request = this.questionsApi.create(payload);
    }

    request
      .pipe(
        finalize(() => {
          this.saving.set(false);
          this.savingMode.set(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (question) => {
          if (mode === 'new') {
            this.resetForNextQuestion();
            const message = this.bilingualEnabled()
              ? 'Bilingual questions created. Add another when you are ready.'
              : 'Question created. Add another when you are ready.';
            this.saveNotice.set(message);
            this.toast.success(message);
            return;
          }

          void this.router.navigate(['/questions', question.id], {
            state: {
              notice: this.editing
                ? 'Question updated.'
                : this.translatingExisting
                  ? 'Translation created and linked.'
                  : this.bilingualEnabled()
                    ? 'Bilingual questions created.'
                    : 'Question created.',
            },
          });
        },
        error: (error: unknown) => {
          const message = this.messageOf(error);
          this.saveError.set(message);
          this.toast.error(message);
        },
      });
  }

  protected saveAndNew(): void {
    if (this.editing) {
      return;
    }

    this.save('new');
  }

  protected dismissNotice(): void {
    this.saveNotice.set(null);
  }

  private resetForNextQuestion(): void {
    this.form.patchValue(
      {
        text: '',
        answer: '',
        explanation: '',
        source: '',
        tags: '',
      },
      { emitEvent: false },
    );
    this.options.clear();
    this.secondaryOptions.clear();
    this.secondaryForm.patchValue({ text: '', answer: '', explanation: '', status: 'inactive' });
    this.secondaryTranslationStatus.set('verified');
    this.translationMeta.set(null);
    this.translationError.set(null);
    this.activeOptionIndex = null;
    this.ocrBusy.set(false);
    this.ocrStatus.set('');
    this.ocrError.set(null);
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.refreshPreview();
    queueMicrotask(() => this.questionInput()?.nativeElement.focus());
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    const masters$ = this.fetchMasters();

    if (this.editing && this.questionId !== null) {
      forkJoin({
        masters: masters$,
        question: this.questionsApi.get(this.questionId),
      })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: ({ masters, question }) => {
            this.applyMasters(masters);
            this.fillForm(question);
            this.loading.set(false);
          },
          error: (error: unknown) => {
            this.loadError.set(this.messageOf(error));
            this.loading.set(false);
          },
        });

      return;
    }

    if (this.translatingExisting && this.translateFromId !== null) {
      forkJoin({
        masters: masters$,
        source: this.questionsApi.get(this.translateFromId),
      })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: ({ masters, source }) => {
            this.applyMasters(masters);
            this.prefillFromSourceQuestion(source);
            this.loading.set(false);
          },
          error: (error: unknown) => {
            this.loadError.set(this.messageOf(error));
            this.loading.set(false);
          },
        });

      return;
    }

    masters$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (masters) => {
        this.applyMasters(masters);
        this.applyDefaults();
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loadError.set(this.messageOf(error));
        this.loading.set(false);
      },
    });
  }

  private fetchMasters(): Observable<MasterData> {
    return forkJoin({
      mediums: this.fetchAll((page) =>
        this.mediumsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          sort: 'name',
          dir: 'asc',
        }),
      ),
      standards: this.fetchAll((page) =>
        this.standardsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          sort: 'order',
          dir: 'asc',
        }),
      ),
      subjects: this.fetchAll((page) =>
        this.subjectsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          sort: 'order',
          dir: 'asc',
        }),
      ),
      chapters: this.fetchAll((page) =>
        this.chaptersApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          sort: 'order',
          dir: 'asc',
        }),
      ),
      questionTypes: this.fetchAll((page) =>
        this.questionTypesApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          sort: 'order',
          dir: 'asc',
        }),
      ),
      difficultyLevels: this.fetchAll((page) =>
        this.difficultyLevelsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          sort: 'order',
          dir: 'asc',
        }),
      ),
      bloomLevels: this.fetchAll((page) =>
        this.bloomLevelsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          sort: 'order',
          dir: 'asc',
        }),
      ),
    });
  }

  private fetchAll<T>(
    load: (page: number) => Observable<{
      items: T[];
      total: number;
      page: number;
      pageSize: number;
    }>,
  ): Observable<T[]> {
    return load(1).pipe(
      expand((page) =>
        page.items.length > 0 && page.page * page.pageSize < page.total
          ? load(page.page + 1)
          : EMPTY,
      ),
      reduce((all, page) => all.concat(page.items), [] as T[]),
    );
  }

  private applyMasters(masters: MasterData): void {
    this.mediums.set(masters.mediums);
    this.standards.set(masters.standards);
    this.subjects.set(masters.subjects);
    this.chapters.set(masters.chapters);
    this.questionTypes.set(masters.questionTypes);
    this.difficultyLevels.set(masters.difficultyLevels);
    this.bloomLevels.set(masters.bloomLevels);
  }

  private applyDefaults(): void {
    const medium = this.firstActive(this.mediums());
    const standard = this.firstActive(
      this.standards().filter((item) => item.mediumId === medium?.id),
    );
    const subject = this.firstActive(
      this.subjects().filter((item) => item.standardId === standard?.id),
    );
    const chapter = this.firstActive(
      this.chapters().filter((item) => item.subjectId === subject?.id),
    );
    const questionType = this.firstActive(this.questionTypes());
    const difficulty = this.firstActive(this.difficultyLevels());

    this.form.patchValue({
      mediumId: medium?.id ?? '',
      standardId: standard?.id ?? '',
      subjectId: subject?.id ?? '',
      chapterId: chapter?.id ?? '',
      questionTypeId: questionType?.id ?? '',
      difficultyLevelId: difficulty?.id ?? '',
      bloomLevelId: this.bloomForDifficulty(difficulty?.id ?? ''),
      status: 'active',
    });
  }

  private fillForm(question: QuestionRecord): void {
    this.activeOptionIndex = null;
    this.form.patchValue(
      {
        text: question.text,
        mediumId: question.mediumId,
        standardId: question.standardId,
        subjectId: question.subjectId,
        chapterId: question.chapterId,
        questionTypeId: question.questionTypeId,
        difficultyLevelId: question.difficultyLevelId,
        bloomLevelId: question.bloomLevelId ?? '',
        answer: question.answer,
        explanation: question.explanation,
        source: question.source,
        tags: question.tags.join(', '),
        status: question.status,
      },
      { emitEvent: false },
    );

    this.selectedMedium.set(question.mediumId);
    this.selectedStandard.set(question.standardId);
    this.selectedSubject.set(question.subjectId);
    this.selectedChapter.set(question.chapterId);
    this.selectedQuestionType.set(question.questionTypeId);
    this.selectedDifficulty.set(question.difficultyLevelId);
    this.selectedBloom.set(question.bloomLevelId ?? '');
    this.linkedTranslations.set(question.linkedTranslations ?? []);
    this.currentTranslationStatus.set(question.translationStatus ?? 'original');
    this.form.controls.topicId.setValue(question.topicId ?? '', {
      emitEvent: false,
    });

    this.options.clear();
    question.options.forEach((option) => this.options.push(this.createOption(option)));
    this.loadTopics(question.chapterId);
    this.refreshPreview();
  }

  private bindPreview(): void {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refreshPreview());
    this.secondaryForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refreshSecondaryPreview());
    this.refreshPreview();
    this.refreshSecondaryPreview();
  }

  private refreshPreview(): void {
    const value = this.form.getRawValue();
    const options = value.options
      .filter((option) => option.text.trim() !== '')
      .map((option, index) => ({
        key: option.key.trim() || this.optionLetter(index),
        text: option.text,
      }));

    this.preview.set({
      text: value.text,
      options,
    });
  }

  private refreshSecondaryPreview(): void {
    const value = this.secondaryForm.getRawValue();
    const options = value.options
      .filter((option) => option.text.trim() !== '')
      .map((option, index) => ({
        key: option.key.trim() || this.optionLetter(index),
        text: option.text,
      }));

    this.secondaryPreview.set({
      text: value.text,
      options,
    });
  }

  private bloomForDifficulty(difficultyId: string): string {
    if (difficultyId === '') {
      return '';
    }

    const blooms = this.bloomLevels()
      .filter((bloom) => bloom.status === 'active')
      .sort((left, right) => left.order - right.order);
    const difficulty = this.difficultyLevels().find((item) => item.id === difficultyId);

    if (difficulty !== undefined) {
      const expected = BLOOM_BY_DIFFICULTY[difficulty.name.trim().toLowerCase()];

      if (expected !== undefined) {
        const match = blooms.find((bloom) => bloom.name.trim().toLowerCase() === expected);

        if (match !== undefined) {
          return match.id;
        }
      }
    }

    const difficulties = this.difficultyLevels()
      .filter((item) => item.status === 'active')
      .sort((left, right) => left.order - right.order);
    const difficultyIndex = difficulties.findIndex((item) => item.id === difficultyId);

    if (difficultyIndex < 0 || blooms.length === 0) {
      return '';
    }

    const position =
      difficulties.length === 1
        ? 0
        : Math.floor((difficultyIndex / (difficulties.length - 1)) * (blooms.length - 1));

    return blooms[position]?.id ?? '';
  }

  private insertLatexTemplate(
    latex: string,
    selectStart = latex.length,
    selectEnd = selectStart,
  ): void {
    const snippet = `$${latex}$`;

    this.insertAtSelection(snippet, 1 + selectStart, 1 + selectEnd);
  }

  private insertAtSelection(text: string, selectStart?: number, selectEnd?: number): void {
    const target = this.currentTarget();

    this.insertText(text, target.start, target.end, target.optionIndex, selectStart, selectEnd);
  }

  private currentTarget(): InsertTarget {
    const input = this.targetInput(this.activeOptionIndex);

    const end = this.targetControl(this.activeOptionIndex).value.length;

    if (input === null) {
      return { start: end, end, optionIndex: this.activeOptionIndex };
    }

    return {
      start: input.selectionStart ?? end,
      end: input.selectionEnd ?? end,
      optionIndex: this.activeOptionIndex,
    };
  }

  private targetInput(optionIndex: number | null): HTMLInputElement | HTMLTextAreaElement | null {
    if (optionIndex === null) {
      return this.questionInput()?.nativeElement ?? null;
    }

    return this.element.nativeElement.querySelector<HTMLInputElement>(
      `[data-testid="option-text-${optionIndex}"]`,
    );
  }

  private targetControl(optionIndex: number | null): FormControl<string> {
    if (optionIndex !== null) {
      const option = this.options.at(optionIndex);

      if (option !== undefined) {
        return option.controls.text;
      }
    }

    return this.form.controls.text;
  }

  private insertText(
    text: string,
    start: number,
    end: number,
    optionIndex: number | null,
    selectStart?: number,
    selectEnd?: number,
  ): void {
    const control = this.targetControl(optionIndex);
    const value = control.value;
    const from = Math.min(start, value.length);
    const to = Math.min(Math.max(end, from), value.length);
    const next = value.slice(0, from) + text + value.slice(to);

    control.setValue(next);
    control.markAsDirty();
    this.saveError.set(null);

    const cursorStart = selectStart === undefined ? from + text.length : from + selectStart;
    const cursorEnd = selectEnd === undefined ? cursorStart : from + selectEnd;

    queueMicrotask(() => {
      const input = this.targetInput(optionIndex);

      if (input === null) {
        return;
      }

      input.focus();
      input.setSelectionRange(cursorStart, cursorEnd);
    });
  }

  private stripMathDelimiters(value: string): string {
    return value
      .trim()
      .replace(/^\$\$?/, '')
      .replace(/\$\$?$/, '')
      .replace(/^\\\[/, '')
      .replace(/\\\]$/, '')
      .replace(/^\\\(/, '')
      .replace(/\\\)$/, '')
      .trim();
  }

  private async pasteMathHtml(html: string, target: InsertTarget): Promise<void> {
    try {
      const text = await mathTextFromHtml(html);

      if (text !== null) {
        this.insertText(text, target.start, target.end, target.optionIndex);
      }
    } catch {
      this.ocrError.set('The copied equation could not be converted. Try inserting it manually.');
    }
  }

  private readImage(file: File, target: InsertTarget): void {
    this.ocrBusy.set(true);
    this.ocrError.set(null);
    this.ocrStatus.set('Preparing image…');

    void recognizeImage(
      file,
      (progress) => {
        if (progress > 0 && progress < 1) {
          this.ocrStatus.set(`Reading image… ${Math.round(progress * 100)}%`);
        }
      },
      this.ocrLanguage(),
    )
      .then((text) => {
        const value = this.targetControl(target.optionIndex).value;
        const before = value.slice(Math.max(0, target.start - 1), target.start);
        const after = value.slice(target.end, target.end + 1);
        const prefix = before !== '' && !/\s/.test(before) ? '\n' : '';
        const suffix = after !== '' && !/\s/.test(after) ? '\n' : '';

        this.insertText(`${prefix}${text}${suffix}`, target.start, target.end, target.optionIndex);
      })
      .catch(() => {
        this.ocrError.set(
          'The image could not be read. Use a clear, high-resolution screenshot or type the text instead.',
        );
      })
      .finally(() => {
        this.ocrBusy.set(false);
        this.ocrStatus.set('');
      });
  }

  private bindCascade(): void {
    this.form.controls.mediumId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selectedMedium.set(value));
    this.form.controls.standardId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selectedStandard.set(value));
    this.form.controls.subjectId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selectedSubject.set(value));
    this.form.controls.questionTypeId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selectedQuestionType.set(value));
    this.form.controls.difficultyLevelId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.selectedDifficulty.set(value);
        this.form.controls.bloomLevelId.setValue(this.bloomForDifficulty(value));
      });
    this.form.controls.bloomLevelId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.selectedBloom.set(value));
    this.form.controls.chapterId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.selectedChapter.set(value);
        this.form.controls.topicId.setValue('', { emitEvent: false });
        this.loadTopics(value);
      });

    this.secondaryForm.controls.mediumId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.secondarySelectedMedium.set(value));
    this.secondaryForm.controls.standardId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.secondarySelectedStandard.set(value));
    this.secondaryForm.controls.subjectId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.secondarySelectedSubject.set(value));
    this.secondaryForm.controls.chapterId.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.secondarySelectedChapter.set(value);
        this.secondaryForm.controls.topicId.setValue('', { emitEvent: false });
        this.loadSecondaryTopics(value);
      });
  }

  private resetHierarchy(level: 'standard' | 'subject' | 'chapter'): void {
    if (level === 'standard') {
      this.form.patchValue({ standardId: '', subjectId: '', chapterId: '' });
    } else if (level === 'subject') {
      this.form.patchValue({ subjectId: '', chapterId: '' });
    } else {
      this.form.patchValue({ chapterId: '' });
    }

    this.form.controls.topicId.setValue('', { emitEvent: false });
  }

  private loadTopics(chapterId: string, preferredTopicId?: string | null): void {
    const requestId = ++this.topicsRequestId;

    this.topics.set([]);
    this.topicsError.set(null);

    if (chapterId === '') {
      this.topicsLoading.set(false);
      return;
    }

    this.topicsLoading.set(true);

    this.fetchAll((page) =>
      this.topicsApi.list({
        chapterId,
        page,
        pageSize: MASTER_FETCH_LIMIT,
        sort: 'order',
        dir: 'asc',
      }),
    )
      .pipe(
        finalize(() => {
          if (requestId === this.topicsRequestId) {
            this.topicsLoading.set(false);
          }
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (topics) => {
          if (requestId !== this.topicsRequestId) {
            return;
          }

          this.topics.set(topics);

          if (preferredTopicId) {
            const matched = topics.find((t) => t.id === preferredTopicId);

            if (matched !== undefined) {
              this.form.controls.topicId.setValue(matched.id, { emitEvent: false });
            }
          }
        },
        error: () => {
          if (requestId === this.topicsRequestId) {
            this.topicsError.set('Topics could not be loaded.');
          }
        },
      });
  }

  private createOption(option: QuestionOption): OptionForm {
    return new FormGroup<OptionControls>({
      key: new FormControl(option.key, { nonNullable: true }),
      text: new FormControl(option.text, {
        nonNullable: true,
        validators: [requiredValidator, Validators.maxLength(OPTION_TEXT_MAX)],
      }),
      isCorrect: new FormControl(option.isCorrect, { nonNullable: true }),
    });
  }

  private nextOptionKey(): string {
    const used = new Set(
      this.options.controls.map((option) => option.controls.key.value.trim().toUpperCase()),
    );

    for (let index = 0; index < MAX_OPTIONS; index += 1) {
      const key = String.fromCharCode(65 + index);

      if (!used.has(key)) {
        return key;
      }
    }

    return String(this.options.length + 1);
  }

  private firstActive<T extends { id: string; status: string }>(items: T[]): T | undefined {
    return items.find((item) => item.status === 'active') ?? items[0];
  }

  private parseTags(raw: string): string[] {
    const seen = new Set<string>();
    const tags: string[] = [];

    for (const value of raw.split(/[\n,]+/)) {
      const tag = value.trim();

      if (tag === '') {
        continue;
      }

      const key = tag.toLowerCase();

      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      tags.push(tag);
    }

    return tags;
  }

  private messageOf(error: unknown): string {
    return (error as { message?: string }).message ?? 'Something went wrong. Please try again.';
  }

  private languageOfMedium(mediumId: string): QuestionLanguage {
    const medium = this.mediums().find((entry) => entry.id === mediumId);

    if (medium === undefined) {
      return 'en';
    }

    const code = medium.code?.trim().toLowerCase();

    if (code === 'gu') {
      return 'gu';
    }

    if (code === 'en') {
      return 'en';
    }

    const normalized = medium.name.trim().toLowerCase();

    return normalized.includes('guj') || medium.name.includes('ગુજરાતી') ? 'gu' : 'en';
  }

  private syncSecondaryOptionsFromPrimary(): void {
    const primary = this.options.getRawValue();
    const existing = this.secondaryOptions.getRawValue();

    this.secondaryOptions.clear();
    primary.forEach((opt, index) => {
      this.secondaryOptions.push(
        this.createOption({
          key: opt.key.trim().toUpperCase() || this.optionLetter(index),
          text: existing[index]?.text ?? '',
          isCorrect: opt.isCorrect,
        }),
      );
    });
  }

  private prefillFromSourceQuestion(source: QuestionRecord): void {
    this.sourceQuestion.set(source);
    const sourceLang: QuestionLanguage = source.language ?? this.languageOfMedium(source.mediumId);
    const targetLang: QuestionLanguage = sourceLang === 'en' ? 'gu' : 'en';
    const mapping = this.findLocalTargetMapping(source.chapterId, targetLang);

    this.form.patchValue(
      {
        mediumId: mapping.mediumId,
        standardId: mapping.standardId,
        subjectId: mapping.subjectId,
        chapterId: mapping.chapterId,
        questionTypeId: source.questionTypeId,
        difficultyLevelId: source.difficultyLevelId,
        bloomLevelId: source.bloomLevelId ?? '',
        source: source.source,
        tags: source.tags.join(', '),
        status: 'inactive',
      },
      { emitEvent: false },
    );

    this.selectedMedium.set(mapping.mediumId);
    this.selectedStandard.set(mapping.standardId);
    this.selectedSubject.set(mapping.subjectId);
    this.selectedChapter.set(mapping.chapterId);
    this.selectedQuestionType.set(source.questionTypeId);
    this.selectedDifficulty.set(source.difficultyLevelId);
    this.selectedBloom.set(source.bloomLevelId ?? '');
    this.currentTranslationStatus.set('verified');

    this.options.clear();
    source.options.forEach((opt) =>
      this.options.push(
        this.createOption({
          key: opt.key,
          text: '',
          isCorrect: opt.isCorrect,
        }),
      ),
    );

    if (mapping.chapterId !== '') {
      this.loadTopics(mapping.chapterId, source.topicId);
    }

    this.refreshPreview();
  }

  private findLocalTargetMapping(
    sourceChapterId: string,
    targetLang: QuestionLanguage,
  ): { mediumId: string; standardId: string; subjectId: string; chapterId: string } {
    const targetMedium =
      this.mediums().find(
        (m) => m.status === 'active' && this.languageOfMedium(m.id) === targetLang,
      ) ?? this.mediums().find((m) => this.languageOfMedium(m.id) === targetLang);

    if (targetMedium === undefined) {
      return { mediumId: '', standardId: '', subjectId: '', chapterId: '' };
    }

    const sourceChapter = this.chapters().find((c) => c.id === sourceChapterId);
    const sourceSubject = sourceChapter
      ? this.subjects().find((s) => s.id === sourceChapter.subjectId)
      : undefined;
    const sourceStandard = sourceSubject
      ? this.standards().find((s) => s.id === sourceSubject.standardId)
      : undefined;

    const targetStandards = this.standards().filter(
      (s) => s.mediumId === targetMedium.id && s.status === 'active',
    );
    const targetSubjects = this.subjects().filter(
      (s) => targetStandards.some((st) => st.id === s.standardId) && s.status === 'active',
    );
    const targetChapters = this.chapters().filter(
      (c) => targetSubjects.some((sub) => sub.id === c.subjectId) && c.status === 'active',
    );

    let matchedChapter = sourceChapter?.equivalenceKey
      ? targetChapters.find((c) => c.equivalenceKey === sourceChapter.equivalenceKey)
      : undefined;

    if (matchedChapter === undefined && sourceStandard && sourceSubject && sourceChapter) {
      const matchedStandard =
        (sourceStandard.equivalenceKey
          ? targetStandards.find((s) => s.equivalenceKey === sourceStandard.equivalenceKey)
          : undefined) ??
        targetStandards.find(
          (s) =>
            s.name.trim().toLowerCase() === sourceStandard.name.trim().toLowerCase() ||
            s.order === sourceStandard.order,
        );
      const matchedSubject =
        (sourceSubject.equivalenceKey
          ? targetSubjects.find((s) => s.equivalenceKey === sourceSubject.equivalenceKey)
          : undefined) ??
        (matchedStandard
          ? targetSubjects.find(
              (s) => s.standardId === matchedStandard.id && s.order === sourceSubject.order,
            )
          : undefined);

      if (matchedSubject !== undefined) {
        matchedChapter = targetChapters.find(
          (c) => c.subjectId === matchedSubject.id && c.order === sourceChapter.order,
        );
      }
    }

    if (matchedChapter === undefined) {
      const fallbackStandard = targetStandards[0];
      const fallbackSubject = fallbackStandard
        ? targetSubjects.find((s) => s.standardId === fallbackStandard.id)
        : undefined;

      return {
        mediumId: targetMedium.id,
        standardId: fallbackStandard?.id ?? '',
        subjectId: fallbackSubject?.id ?? '',
        chapterId: '',
      };
    }

    const matchedSubject = targetSubjects.find((s) => s.id === matchedChapter.subjectId);
    const matchedStandard = matchedSubject
      ? targetStandards.find((s) => s.id === matchedSubject.standardId)
      : undefined;

    return {
      mediumId: targetMedium.id,
      standardId: matchedStandard?.id ?? '',
      subjectId: matchedSubject?.id ?? '',
      chapterId: matchedChapter.id,
    };
  }

  private prefillSecondaryMapping(
    sourceChapterId: string,
    sourceTopicId: string | null,
    targetLang: QuestionLanguage,
  ): void {
    const mapping = this.findLocalTargetMapping(sourceChapterId, targetLang);

    this.secondaryForm.patchValue(
      {
        mediumId: mapping.mediumId,
        standardId: mapping.standardId,
        subjectId: mapping.subjectId,
        chapterId: mapping.chapterId,
      },
      { emitEvent: false },
    );
    this.secondarySelectedMedium.set(mapping.mediumId);
    this.secondarySelectedStandard.set(mapping.standardId);
    this.secondarySelectedSubject.set(mapping.subjectId);
    this.secondarySelectedChapter.set(mapping.chapterId);

    if (mapping.chapterId !== '') {
      this.loadSecondaryTopics(mapping.chapterId, sourceTopicId);
    }
  }

  private applyTranslatedIntoSecondaryForm(result: {
    text: string;
    options: QuestionOption[];
    answer: string;
    explanation: string;
    targetMapping: {
      mediumId: string | null;
      standardId: string | null;
      subjectId: string | null;
      chapterId: string | null;
      topicId: string | null;
    };
  }): void {
    const { targetMapping } = result;

    this.secondaryForm.patchValue(
      {
        text: result.text,
        answer: result.answer,
        explanation: result.explanation,
        status: 'inactive',
        ...(targetMapping.mediumId ? { mediumId: targetMapping.mediumId } : {}),
        ...(targetMapping.standardId ? { standardId: targetMapping.standardId } : {}),
        ...(targetMapping.subjectId ? { subjectId: targetMapping.subjectId } : {}),
        ...(targetMapping.chapterId ? { chapterId: targetMapping.chapterId } : {}),
        ...(targetMapping.topicId ? { topicId: targetMapping.topicId } : {}),
      },
      { emitEvent: false },
    );

    if (targetMapping.mediumId) {
      this.secondarySelectedMedium.set(targetMapping.mediumId);
    }
    if (targetMapping.standardId) {
      this.secondarySelectedStandard.set(targetMapping.standardId);
    }
    if (targetMapping.subjectId) {
      this.secondarySelectedSubject.set(targetMapping.subjectId);
    }
    if (targetMapping.chapterId) {
      this.secondarySelectedChapter.set(targetMapping.chapterId);
      this.loadSecondaryTopics(targetMapping.chapterId, targetMapping.topicId);
    }

    this.secondaryOptions.clear();
    result.options.forEach((opt) => this.secondaryOptions.push(this.createOption(opt)));
    this.refreshSecondaryPreview();
  }

  private applyTranslatedIntoPrimaryForm(result: {
    text: string;
    options: QuestionOption[];
    answer: string;
    explanation: string;
    targetMapping: {
      mediumId: string | null;
      standardId: string | null;
      subjectId: string | null;
      chapterId: string | null;
      topicId: string | null;
    };
  }): void {
    const { targetMapping } = result;

    this.form.patchValue(
      {
        text: result.text,
        answer: result.answer,
        explanation: result.explanation,
        ...(targetMapping.mediumId ? { mediumId: targetMapping.mediumId } : {}),
        ...(targetMapping.standardId ? { standardId: targetMapping.standardId } : {}),
        ...(targetMapping.subjectId ? { subjectId: targetMapping.subjectId } : {}),
        ...(targetMapping.chapterId ? { chapterId: targetMapping.chapterId } : {}),
        ...(targetMapping.topicId ? { topicId: targetMapping.topicId } : {}),
      },
      { emitEvent: false },
    );

    if (targetMapping.mediumId) {
      this.selectedMedium.set(targetMapping.mediumId);
    }
    if (targetMapping.standardId) {
      this.selectedStandard.set(targetMapping.standardId);
    }
    if (targetMapping.subjectId) {
      this.selectedSubject.set(targetMapping.subjectId);
    }
    if (targetMapping.chapterId) {
      this.selectedChapter.set(targetMapping.chapterId);
      this.loadTopics(targetMapping.chapterId, targetMapping.topicId);
    }

    this.options.clear();
    result.options.forEach((opt) => this.options.push(this.createOption(opt)));
    this.refreshPreview();
  }

  private validateAndBuildSecondaryPayload(primaryPayload: {
    questionTypeId: string;
    difficultyLevelId: string;
    bloomLevelId: string | null;
    source: string;
    tags: string[];
  }) {
    this.secondaryForm.markAllAsTouched();
    const sec = this.secondaryForm.getRawValue();
    const secText = sec.text.trim();

    if (secText === '') {
      const message = 'Enter the translated question prompt for the second language.';
      this.saveError.set(message);
      this.toast.error(message);
      return null;
    }

    if (sec.chapterId === '') {
      const message = 'Choose a target chapter for the second language version.';
      this.saveError.set(message);
      this.toast.error(message);
      return null;
    }

    const secOptions = sec.options.map((opt, index) => ({
      key: opt.key.trim().toUpperCase() || this.optionLetter(index),
      text: opt.text.trim(),
      isCorrect: opt.isCorrect,
    }));

    if (secOptions.some((opt) => opt.text === '')) {
      const message = 'Every option in the second language version needs text.';
      this.saveError.set(message);
      this.toast.error(message);
      return null;
    }

    const secAnswer = sec.answer.trim();
    const hasCorrect = secOptions.some((opt) => opt.isCorrect);

    if (sec.status === 'active' && secAnswer === '' && !hasCorrect) {
      const message = 'Active second-language questions need an answer key or a correct option.';
      this.saveError.set(message);
      this.toast.error(message);
      return null;
    }

    return {
      text: secText,
      chapterId: sec.chapterId,
      topicId: sec.topicId || null,
      questionTypeId: primaryPayload.questionTypeId,
      difficultyLevelId: primaryPayload.difficultyLevelId,
      bloomLevelId: primaryPayload.bloomLevelId,
      options: secOptions,
      answer: secAnswer,
      explanation: sec.explanation.trim(),
      source: primaryPayload.source,
      tags: primaryPayload.tags,
      status: sec.status,
    };
  }

  private loadSecondaryTopics(chapterId: string, sourceTopicId?: string | null): void {
    const requestId = ++this.secondaryTopicsRequestId;

    this.secondaryTopics.set([]);

    if (chapterId === '') {
      this.secondaryTopicsLoading.set(false);
      return;
    }

    this.secondaryTopicsLoading.set(true);

    this.fetchAll((page) =>
      this.topicsApi.list({
        chapterId,
        page,
        pageSize: MASTER_FETCH_LIMIT,
        sort: 'order',
        dir: 'asc',
      }),
    )
      .pipe(
        finalize(() => {
          if (requestId === this.secondaryTopicsRequestId) {
            this.secondaryTopicsLoading.set(false);
          }
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (topics) => {
          if (requestId !== this.secondaryTopicsRequestId) {
            return;
          }

          this.secondaryTopics.set(topics);

          if (sourceTopicId) {
            const sourceTopic = this.topics().find((t) => t.id === sourceTopicId);
            const matched =
              (sourceTopic?.equivalenceKey
                ? topics.find((t) => t.equivalenceKey === sourceTopic.equivalenceKey)
                : undefined) ??
              (sourceTopic ? topics.find((t) => t.order === sourceTopic.order) : undefined);

            if (matched !== undefined) {
              this.secondaryForm.controls.topicId.setValue(matched.id, { emitEvent: false });
            }
          }
        },
      });
  }
}
