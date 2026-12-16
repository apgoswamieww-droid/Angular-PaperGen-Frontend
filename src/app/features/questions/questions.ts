import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  expand,
  finalize,
  forkJoin,
  type Observable,
  of,
  reduce,
  Subject,
} from 'rxjs';
import type { BloomLevelRecord } from '../../core/api/bloom-levels.types';
import { BloomLevelsService } from '../../core/api/bloom-levels.service';
import type { ChapterRecord } from '../../core/api/chapters.types';
import { ChaptersService } from '../../core/api/chapters.service';
import type { DifficultyLevelRecord } from '../../core/api/difficulty-levels.types';
import { DifficultyLevelsService } from '../../core/api/difficulty-levels.service';
import type { MediumRecord } from '../../core/api/mediums.types';
import { MediumsService } from '../../core/api/mediums.service';
import type { QuestionTypeRecord } from '../../core/api/question-types.types';
import { QuestionTypesService } from '../../core/api/question-types.service';
import type {
  QuestionLanguage,
  QuestionListItem,
  QuestionOption,
  QuestionRecord,
  QuestionsPage,
  QuestionSortDirection,
  QuestionSortField,
  QuestionStatus,
  TranslationStateFilter,
} from '../../core/api/questions.types';
import { QuestionsService } from '../../core/api/questions.service';
import type { StandardRecord } from '../../core/api/standards.types';
import { StandardsService } from '../../core/api/standards.service';
import type { SubjectRecord } from '../../core/api/subjects.types';
import { SubjectsService } from '../../core/api/subjects.service';
import type { TopicRecord } from '../../core/api/topics.types';
import { TopicsService } from '../../core/api/topics.service';
import { AuthService } from '../../core/auth/auth.service';
import { Icon } from '../../shared/icon/icon';
import { MathContent } from '../../shared/math/math-content';
import { plainMathText } from '../../shared/math/math-text';
import { StatusSwitch } from '../../shared/status-switch/status-switch';
import { ToastService } from '../../shared/toast/toast.service';
import { TooltipDirective } from '../../shared/tooltip/tooltip';

type StatusFilter = QuestionStatus | 'all';
export type QuestionColumnKey =
  'question' | 'location' | 'type' | 'difficulty' | 'status' | 'updatedAt' | 'actions';

interface QuestionColumnConfig {
  key: QuestionColumnKey;
  label: string;
  defaultVisible: boolean;
  locked?: boolean;
}

const MASTER_FETCH_LIMIT = 50;
const TOPIC_FETCH_LIMIT = 50;
const COLUMNS_STORAGE_KEY = 'pg.questions.columns';

const QUESTION_COLUMNS: readonly QuestionColumnConfig[] = [
  { key: 'question', label: 'Question', defaultVisible: true, locked: true },
  { key: 'location', label: 'Location', defaultVisible: true },
  { key: 'type', label: 'Type', defaultVisible: true },
  { key: 'difficulty', label: 'Difficulty', defaultVisible: true },
  { key: 'status', label: 'Status', defaultVisible: true },
  { key: 'updatedAt', label: 'Updated', defaultVisible: false },
  { key: 'actions', label: 'Actions', defaultVisible: true },
];

const DEFAULT_VISIBLE_COLUMNS = QUESTION_COLUMNS.filter((column) => column.defaultVisible).map(
  (column) => column.key,
);

const LOCKED_COLUMN_KEYS = new Set<QuestionColumnKey>(
  QUESTION_COLUMNS.filter((column) => column.locked === true).map((column) => column.key),
);

const ALL_COLUMN_KEYS = new Set<QuestionColumnKey>(QUESTION_COLUMNS.map((column) => column.key));

function normalizeVisibleColumns(
  keys: readonly QuestionColumnKey[],
): ReadonlySet<QuestionColumnKey> {
  const next = new Set<QuestionColumnKey>(LOCKED_COLUMN_KEYS);

  for (const key of keys) {
    if (ALL_COLUMN_KEYS.has(key)) {
      next.add(key);
    }
  }

  return next;
}

function readVisibleColumns(): ReadonlySet<QuestionColumnKey> {
  try {
    const raw = localStorage.getItem(COLUMNS_STORAGE_KEY);

    if (raw === null) {
      return new Set(DEFAULT_VISIBLE_COLUMNS);
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return new Set(DEFAULT_VISIBLE_COLUMNS);
    }

    const valid = parsed.filter(
      (value): value is QuestionColumnKey =>
        typeof value === 'string' && ALL_COLUMN_KEYS.has(value as QuestionColumnKey),
    );

    return valid.length > 0 ? normalizeVisibleColumns(valid) : new Set(DEFAULT_VISIBLE_COLUMNS);
  } catch {
    return new Set(DEFAULT_VISIBLE_COLUMNS);
  }
}

@Component({
  selector: 'app-questions',
  imports: [RouterLink, Icon, MathContent, StatusSwitch, TooltipDirective],
  templateUrl: './questions.html',
  styleUrl: './questions.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Questions {
  private readonly questionsApi = inject(QuestionsService);
  private readonly mediumsApi = inject(MediumsService);
  private readonly standardsApi = inject(StandardsService);
  private readonly subjectsApi = inject(SubjectsService);
  private readonly chaptersApi = inject(ChaptersService);
  private readonly topicsApi = inject(TopicsService);
  private readonly questionTypesApi = inject(QuestionTypesService);
  private readonly difficultyLevelsApi = inject(DifficultyLevelsService);
  private readonly bloomLevelsApi = inject(BloomLevelsService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  private readonly searchInput = new Subject<string>();
  private standardsRequestId = 0;
  private subjectsRequestId = 0;
  private chaptersRequestId = 0;
  private topicsRequestId = 0;

  protected readonly query = signal('');
  protected readonly mediumFilter = signal('all');
  protected readonly standardFilter = signal('all');
  protected readonly subjectFilter = signal('all');
  protected readonly chapterFilter = signal('all');
  protected readonly topicFilter = signal('all');
  protected readonly questionTypeFilter = signal('all');
  protected readonly difficultyFilter = signal('all');
  protected readonly bloomFilter = signal('all');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly languageFilter = signal<QuestionLanguage | 'all'>('all');
  protected readonly translationStateFilter = signal<TranslationStateFilter>('all');
  protected readonly includeDeleted = signal(false);
  protected readonly sort = signal<QuestionSortField>('updatedAt');
  protected readonly dir = signal<QuestionSortDirection>('desc');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly confirmId = signal<string | null>(null);
  protected readonly selectedIds = signal<ReadonlySet<string>>(new Set());
  protected readonly bulkBusy = signal(false);
  protected readonly result = signal<QuestionsPage | null>(null);
  protected readonly columnsMenuOpen = signal(false);
  protected readonly visibleColumns = signal<ReadonlySet<QuestionColumnKey>>(readVisibleColumns());
  protected readonly expandedIds = signal<ReadonlySet<string>>(new Set());
  protected readonly detailCache = signal<ReadonlyMap<string, QuestionRecord>>(new Map());
  protected readonly detailLoadingIds = signal<ReadonlySet<string>>(new Set());
  protected readonly detailErrors = signal<ReadonlyMap<string, string>>(new Map());

  private readonly columnsMenuRef = viewChild<ElementRef<HTMLElement>>('columnsMenu');

  protected readonly mediums = signal<MediumRecord[]>([]);
  protected readonly standards = signal<StandardRecord[]>([]);
  protected readonly subjects = signal<SubjectRecord[]>([]);
  protected readonly chapters = signal<ChapterRecord[]>([]);
  protected readonly topics = signal<TopicRecord[]>([]);
  protected readonly questionTypes = signal<QuestionTypeRecord[]>([]);
  protected readonly difficultyLevels = signal<DifficultyLevelRecord[]>([]);
  protected readonly bloomLevels = signal<BloomLevelRecord[]>([]);
  protected readonly standardsLoading = signal(false);
  protected readonly subjectsLoading = signal(false);
  protected readonly chaptersLoading = signal(false);
  protected readonly topicsLoading = signal(false);
  protected readonly mastersError = signal<string | null>(null);

  protected readonly canManage = computed(() => this.auth.can('questions.manage'));
  protected readonly rows = computed(() => this.result()?.items ?? []);
  protected readonly summary = computed(() => this.result()?.summary ?? null);
  protected readonly total = computed(() => this.result()?.total ?? 0);
  protected readonly pageCount = computed(() =>
    Math.max(1, Math.ceil(this.total() / this.pageSize())),
  );
  protected readonly rangeStart = computed(() =>
    this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1,
  );
  protected readonly rangeEnd = computed(() =>
    Math.min(this.page() * this.pageSize(), this.total()),
  );
  protected readonly hasFilters = computed(
    () =>
      this.query() !== '' ||
      this.mediumFilter() !== 'all' ||
      this.standardFilter() !== 'all' ||
      this.subjectFilter() !== 'all' ||
      this.chapterFilter() !== 'all' ||
      this.topicFilter() !== 'all' ||
      this.questionTypeFilter() !== 'all' ||
      this.difficultyFilter() !== 'all' ||
      this.bloomFilter() !== 'all' ||
      this.statusFilter() !== 'all' ||
      this.languageFilter() !== 'all' ||
      this.translationStateFilter() !== 'all' ||
      this.includeDeleted(),
  );
  protected readonly selectedCount = computed(() => this.selectedIds().size);
  protected readonly selectableRows = computed(() =>
    this.rows().filter((row) => row.deletedAt === null),
  );
  protected readonly allSelectableSelected = computed(() => {
    const selectable = this.selectableRows();
    const selected = this.selectedIds();

    return selectable.length > 0 && selectable.every((row) => selected.has(row.id));
  });

  protected readonly standardOptions = computed(() => {
    const mediumId = this.mediumFilter();

    if (mediumId === 'all') {
      return [];
    }

    return this.standards().filter((standard) => standard.mediumId === mediumId);
  });
  protected readonly subjectOptions = computed(() => {
    const mediumId = this.mediumFilter();
    const standardId = this.standardFilter();

    if (mediumId === 'all' || standardId === 'all') {
      return [];
    }

    return this.subjects().filter(
      (subject) => subject.mediumId === mediumId && subject.standardId === standardId,
    );
  });
  protected readonly chapterOptions = computed(() => {
    const mediumId = this.mediumFilter();
    const standardId = this.standardFilter();
    const subjectId = this.subjectFilter();

    if (mediumId === 'all' || standardId === 'all' || subjectId === 'all') {
      return [];
    }

    return this.chapters().filter(
      (chapter) =>
        chapter.mediumId === mediumId &&
        chapter.standardId === standardId &&
        chapter.subjectId === subjectId,
    );
  });

  protected readonly statuses: StatusFilter[] = ['all', 'active', 'inactive'];
  protected readonly pageSizes = [10, 25, 50];
  protected readonly columns = QUESTION_COLUMNS;
  protected readonly visibleColumnCount = computed(() => this.visibleColumns().size);
  protected readonly tableColumnSpan = computed(() => 1 + this.visibleColumnCount());
  protected readonly allColumnsVisible = computed(
    () => this.visibleColumns().size === this.columns.length,
  );
  protected readonly isDefaultColumns = computed(() => {
    const current = this.visibleColumns();

    return (
      current.size === DEFAULT_VISIBLE_COLUMNS.length &&
      DEFAULT_VISIBLE_COLUMNS.every((key) => current.has(key))
    );
  });

  constructor() {
    const navigationNotice = this.router.getCurrentNavigation()?.extras.state?.['notice'];

    if (typeof navigationNotice === 'string') {
      this.toast.success(navigationNotice);
    }

    this.searchInput
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.query.set(value);
        this.page.set(1);
        this.load();
      });

    this.loadMasters();
    this.load();
  }

  protected loadMasters(): void {
    this.mastersError.set(null);

    forkJoin({
      mediums: this.fetchAll((page) =>
        this.mediumsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          status: 'active',
          sort: 'name',
          dir: 'asc',
        }),
      ),
      questionTypes: this.fetchAll((page) =>
        this.questionTypesApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          status: 'active',
          sort: 'order',
          dir: 'asc',
        }),
      ),
      difficultyLevels: this.fetchAll((page) =>
        this.difficultyLevelsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          status: 'active',
          sort: 'order',
          dir: 'asc',
        }),
      ),
      bloomLevels: this.fetchAll((page) =>
        this.bloomLevelsApi.list({
          page,
          pageSize: MASTER_FETCH_LIMIT,
          status: 'active',
          sort: 'order',
          dir: 'asc',
        }),
      ),
    })
      .pipe(
        catchError(() => {
          const message = 'Some filters could not be loaded. Refresh to try again.';
          this.mastersError.set(message);
          this.toast.error(message);
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((result) => {
        if (result === null) {
          return;
        }

        this.mediums.set(result.mediums);
        this.questionTypes.set(result.questionTypes);
        this.difficultyLevels.set(result.difficultyLevels);
        this.bloomLevels.set(result.bloomLevels);
      });
  }

  protected load(quiet = false): void {
    if (!quiet) {
      this.loading.set(true);
    }

    this.error.set(null);

    const status = this.statusFilter();
    const language = this.languageFilter();

    this.questionsApi
      .list({
        search: this.query().trim(),
        mediumId: this.mediumFilter() === 'all' ? '' : this.mediumFilter(),
        standardId: this.standardFilter() === 'all' ? '' : this.standardFilter(),
        subjectId: this.subjectFilter() === 'all' ? '' : this.subjectFilter(),
        chapterId: this.chapterFilter() === 'all' ? '' : this.chapterFilter(),
        topicId: this.topicFilter() === 'all' ? '' : this.topicFilter(),
        questionTypeId: this.questionTypeFilter() === 'all' ? '' : this.questionTypeFilter(),
        difficultyLevelId: this.difficultyFilter() === 'all' ? '' : this.difficultyFilter(),
        bloomLevelId: this.bloomFilter() === 'all' ? '' : this.bloomFilter(),
        status: status === 'all' ? '' : status,
        language: language === 'all' ? '' : language,
        translationState: this.translationStateFilter(),
        includeDeleted: this.includeDeleted(),
        page: this.page(),
        pageSize: this.pageSize(),
        sort: this.sort(),
        dir: this.dir(),
      })
      .pipe(
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (result) => {
          this.result.set(result);
          if (!quiet) {
            this.expandedIds.set(new Set());
          }
          this.detailCache.set(new Map());
          this.detailErrors.set(new Map());
          if (quiet) {
            for (const id of this.expandedIds()) {
              if (result.items.some((item) => item.id === id)) {
                this.loadQuestionDetail(id);
              }
            }
          }
        },
        error: (error: unknown) => {
          const message = this.messageOf(error);
          this.error.set(message);
          this.toast.error(message);
        },
      });
  }

  private fetchAll<T>(
    fetchPage: (page: number) => Observable<{
      items: T[];
      total: number;
      page: number;
      pageSize: number;
    }>,
  ): Observable<T[]> {
    return fetchPage(1).pipe(
      expand((page) =>
        page.items.length > 0 && page.page * page.pageSize < page.total
          ? fetchPage(page.page + 1)
          : EMPTY,
      ),
      reduce((all, page) => all.concat(page.items), [] as T[]),
    );
  }

  private loadDependentList<T>(options: {
    parentId: string;
    nextRequestId: () => number;
    currentRequestId: () => number;
    target: { set(value: T[]): void };
    loading: { set(value: boolean): void };
    fetchPage: (page: number) => Observable<{
      items: T[];
      total: number;
      page: number;
      pageSize: number;
    }>;
  }): void {
    const requestId = options.nextRequestId();
    options.target.set([]);

    if (options.parentId === 'all') {
      options.loading.set(false);
      return;
    }

    options.loading.set(true);

    this.fetchAll(options.fetchPage)
      .pipe(
        finalize(() => {
          if (requestId === options.currentRequestId()) {
            options.loading.set(false);
          }
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (items) => {
          if (requestId === options.currentRequestId()) {
            options.target.set(items);
          }
        },
        error: () => {
          if (requestId === options.currentRequestId()) {
            options.target.set([]);
          }
        },
      });
  }

  protected loadStandards(mediumId: string): void {
    this.loadDependentList({
      parentId: mediumId,
      nextRequestId: () => ++this.standardsRequestId,
      currentRequestId: () => this.standardsRequestId,
      target: this.standards,
      loading: this.standardsLoading,
      fetchPage: (page) =>
        this.standardsApi.list({
          mediumId,
          page,
          pageSize: MASTER_FETCH_LIMIT,
          status: 'active',
          sort: 'order',
          dir: 'asc',
        }),
    });
  }

  protected loadSubjects(standardId: string): void {
    this.loadDependentList({
      parentId: standardId,
      nextRequestId: () => ++this.subjectsRequestId,
      currentRequestId: () => this.subjectsRequestId,
      target: this.subjects,
      loading: this.subjectsLoading,
      fetchPage: (page) =>
        this.subjectsApi.list({
          standardId,
          page,
          pageSize: MASTER_FETCH_LIMIT,
          status: 'active',
          sort: 'order',
          dir: 'asc',
        }),
    });
  }

  protected loadChapters(subjectId: string): void {
    this.loadDependentList({
      parentId: subjectId,
      nextRequestId: () => ++this.chaptersRequestId,
      currentRequestId: () => this.chaptersRequestId,
      target: this.chapters,
      loading: this.chaptersLoading,
      fetchPage: (page) =>
        this.chaptersApi.list({
          subjectId,
          page,
          pageSize: MASTER_FETCH_LIMIT,
          status: 'active',
          sort: 'order',
          dir: 'asc',
        }),
    });
  }

  protected loadTopics(chapterId: string): void {
    this.loadDependentList({
      parentId: chapterId,
      nextRequestId: () => ++this.topicsRequestId,
      currentRequestId: () => this.topicsRequestId,
      target: this.topics,
      loading: this.topicsLoading,
      fetchPage: (page) =>
        this.topicsApi.list({
          chapterId,
          page,
          pageSize: TOPIC_FETCH_LIMIT,
          status: 'active',
          sort: 'order',
          dir: 'asc',
        }),
    });
  }

  protected onSearch(value: string): void {
    this.searchInput.next(value);
  }

  protected setMediumFilter(value: string): void {
    this.mediumFilter.set(value);
    this.standardFilter.set('all');
    this.subjectFilter.set('all');
    this.chapterFilter.set('all');
    this.topicFilter.set('all');
    this.loadStandards(value);
    this.loadSubjects('all');
    this.loadChapters('all');
    this.loadTopics('all');
    this.page.set(1);
    this.load();
  }

  protected setStandardFilter(value: string): void {
    this.standardFilter.set(value);
    this.subjectFilter.set('all');
    this.chapterFilter.set('all');
    this.topicFilter.set('all');
    this.loadSubjects(value);
    this.loadChapters('all');
    this.loadTopics('all');
    this.page.set(1);
    this.load();
  }

  protected setSubjectFilter(value: string): void {
    this.subjectFilter.set(value);
    this.chapterFilter.set('all');
    this.topicFilter.set('all');
    this.loadChapters(value);
    this.loadTopics('all');
    this.page.set(1);
    this.load();
  }

  protected setChapterFilter(value: string): void {
    this.chapterFilter.set(value);
    this.topicFilter.set('all');
    this.loadTopics(value);
    this.page.set(1);
    this.load();
  }

  protected setTopicFilter(value: string): void {
    this.topicFilter.set(value);
    this.page.set(1);
    this.load();
  }

  protected setQuestionTypeFilter(value: string): void {
    this.questionTypeFilter.set(value);
    this.page.set(1);
    this.load();
  }

  protected setDifficultyFilter(value: string): void {
    this.difficultyFilter.set(value);
    this.page.set(1);
    this.load();
  }

  protected setBloomFilter(value: string): void {
    this.bloomFilter.set(value);
    this.page.set(1);
    this.load();
  }

  protected setStatus(value: StatusFilter): void {
    this.statusFilter.set(value);
    this.page.set(1);
    this.load();
  }

  protected toggleDeleted(value: boolean): void {
    this.includeDeleted.set(value);
    this.page.set(1);
    this.load();
  }

  protected setLanguageFilter(value: string): void {
    this.languageFilter.set(value as QuestionLanguage | 'all');
    this.page.set(1);
    this.load();
  }

  protected setTranslationStateFilter(value: string): void {
    this.translationStateFilter.set(value as TranslationStateFilter);
    this.page.set(1);
    this.load();
  }

  protected clearFilters(): void {
    this.query.set('');
    this.mediumFilter.set('all');
    this.standardFilter.set('all');
    this.subjectFilter.set('all');
    this.chapterFilter.set('all');
    this.topicFilter.set('all');
    this.questionTypeFilter.set('all');
    this.difficultyFilter.set('all');
    this.bloomFilter.set('all');
    this.statusFilter.set('all');
    this.languageFilter.set('all');
    this.translationStateFilter.set('all');
    this.includeDeleted.set(false);
    this.loadStandards('all');
    this.loadSubjects('all');
    this.loadChapters('all');
    this.loadTopics('all');
    this.page.set(1);
    this.load();
  }

  protected languageOf(question: QuestionListItem): QuestionLanguage {
    if (question.language) {
      return question.language;
    }

    const name = question.mediumName.trim().toLowerCase();

    return name.includes('guj') || question.mediumName.includes('ગુજરાતી') ? 'gu' : 'en';
  }

  protected missingTargetLanguage(question: QuestionListItem): QuestionLanguage | null {
    const own = this.languageOf(question);
    const target: QuestionLanguage = own === 'en' ? 'gu' : 'en';
    const hasTarget = (question.linkedTranslations ?? []).some((item) => item.language === target);

    return hasTarget ? null : target;
  }

  protected languageBadgeLabel(lang: QuestionLanguage): string {
    return lang === 'gu' ? 'GU' : 'EN';
  }

  protected isRowSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  protected toggleRowSelection(id: string, checked: boolean): void {
    this.selectedIds.update((current) => {
      const next = new Set(current);

      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }

      return next;
    });
  }

  protected toggleSelectAll(checked: boolean): void {
    if (!checked) {
      this.selectedIds.set(new Set());
      return;
    }

    this.selectedIds.set(new Set(this.selectableRows().map((row) => row.id)));
  }

  protected clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  protected bulkTranslate(targetLanguage: QuestionLanguage): void {
    const ids = Array.from(this.selectedIds());

    if (ids.length === 0 || this.bulkBusy()) {
      return;
    }

    this.bulkBusy.set(true);

    this.questionsApi
      .bulkTranslate({
        questionIds: ids,
        targetLanguage,
        status: 'inactive',
      })
      .pipe(
        finalize(() => this.bulkBusy.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (result) => {
          this.clearSelection();
          const targetLabel = targetLanguage === 'gu' ? 'Gujarati' : 'English';

          if (result.createdCount > 0) {
            this.toast.success(
              `Generated ${result.createdCount} ${targetLabel} draft(s)` +
                (result.skippedCount > 0 ? `, skipped ${result.skippedCount}.` : '.'),
            );
          } else if (result.failedCount > 0) {
            this.toast.error(result.errors[0]?.message ?? 'Bulk translation failed.');
          } else {
            this.toast.info(`All selected questions already exist in ${targetLabel}.`);
          }

          this.load(true);
        },
        error: (error: unknown) => this.toast.error(this.messageOf(error)),
      });
  }

  protected sortBy(field: QuestionSortField): void {
    if (this.sort() === field) {
      this.dir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sort.set(field);
      this.dir.set(field === 'text' ? 'asc' : 'desc');
    }

    this.page.set(1);
    this.load();
  }

  protected setPageSize(value: string): void {
    this.pageSize.set(Number(value));
    this.page.set(1);
    this.load();
  }

  protected goToPage(page: number): void {
    if (page < 1 || page > this.pageCount() || page === this.page()) {
      return;
    }

    this.page.set(page);
    this.load();
  }

  protected lineageLabel(question: QuestionListItem): string {
    return `${question.subjectName} - ${question.standardName} - ${question.mediumName}`;
  }

  protected questionLocation(question: QuestionListItem): string {
    return question.topicName ?? question.chapterName;
  }

  protected toggleStatus(question: QuestionListItem): void {
    if (this.busyId() !== null) {
      return;
    }

    const next: QuestionStatus = question.status === 'active' ? 'inactive' : 'active';

    this.busyId.set(question.id);
    this.confirmId.set(null);

    this.questionsApi
      .update(question.id, { status: next })
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.toast.success(next === 'active' ? 'Question activated.' : 'Question deactivated.');
          this.load(true);
        },
        error: (error: unknown) => this.toast.error(this.messageOf(error)),
      });
  }

  protected requestDelete(question: QuestionListItem): void {
    if (this.busyId() !== null) {
      return;
    }

    this.confirmId.set(question.id);
  }

  protected cancelDelete(): void {
    this.confirmId.set(null);
  }

  protected confirmDelete(question: QuestionListItem): void {
    this.busyId.set(question.id);

    this.questionsApi
      .remove(question.id)
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.confirmId.set(null);
          this.toast.success('Question deleted.');

          if (this.rows().length === 1 && this.page() > 1) {
            this.page.update((page) => page - 1);
          }

          this.load(true);
        },
        error: (error: unknown) => this.toast.error(this.messageOf(error)),
      });
  }

  protected restore(question: QuestionListItem): void {
    if (this.busyId() !== null) {
      return;
    }

    this.busyId.set(question.id);

    this.questionsApi
      .restore(question.id)
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.toast.success('Question restored.');
          this.load(true);
        },
        error: (error: unknown) => this.toast.error(this.messageOf(error)),
      });
  }

  protected isColumnVisible(key: QuestionColumnKey): boolean {
    return this.visibleColumns().has(key);
  }

  protected isRowExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  protected toggleRowExpanded(question: QuestionListItem): void {
    const next = new Set(this.expandedIds());

    if (next.has(question.id)) {
      next.delete(question.id);
      this.expandedIds.set(next);
      return;
    }

    next.add(question.id);
    this.expandedIds.set(next);

    if (!this.detailCache().has(question.id) && !this.detailLoadingIds().has(question.id)) {
      this.loadQuestionDetail(question.id);
    }
  }

  protected retryQuestionDetail(id: string): void {
    this.loadQuestionDetail(id);
  }

  protected detailFor(id: string): QuestionRecord | null {
    return this.detailCache().get(id) ?? null;
  }

  protected isDetailLoading(id: string): boolean {
    return this.detailLoadingIds().has(id);
  }

  protected detailErrorFor(id: string): string | null {
    return this.detailErrors().get(id) ?? null;
  }

  protected optionLabel(option: QuestionOption): string {
    return option.key.trim() === '' ? 'Option' : option.key;
  }

  private loadQuestionDetail(id: string): void {
    this.detailLoadingIds.update((current) => {
      const next = new Set(current);
      next.add(id);
      return next;
    });
    this.detailErrors.update((current) => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });

    this.questionsApi
      .get(id)
      .pipe(
        finalize(() => {
          this.detailLoadingIds.update((current) => {
            const next = new Set(current);
            next.delete(id);
            return next;
          });
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (detail) => {
          this.detailCache.update((current) => {
            const next = new Map(current);
            next.set(id, detail);
            return next;
          });
        },
        error: (error: unknown) => {
          this.detailErrors.update((current) => {
            const next = new Map(current);
            next.set(id, this.messageOf(error));
            return next;
          });
        },
      });
  }

  protected toggleColumnsMenu(): void {
    this.columnsMenuOpen.update((open) => !open);
  }

  protected toggleColumn(key: QuestionColumnKey, visible: boolean): void {
    if (LOCKED_COLUMN_KEYS.has(key)) {
      return;
    }

    const next = new Set(this.visibleColumns());

    if (visible) {
      next.add(key);
    } else {
      next.delete(key);
    }

    this.setVisibleColumns(next);
  }

  protected showAllColumns(): void {
    this.setVisibleColumns(this.columns.map((column) => column.key));
  }

  protected resetColumns(): void {
    this.setVisibleColumns(DEFAULT_VISIBLE_COLUMNS);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: Event): void {
    if (!this.columnsMenuOpen()) {
      return;
    }

    const target = event.target as Node | null;
    const menu = this.columnsMenuRef()?.nativeElement;

    if (menu !== undefined && target !== null && menu.contains(target)) {
      return;
    }

    this.columnsMenuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.columnsMenuOpen.set(false);
  }

  private setVisibleColumns(keys: Iterable<QuestionColumnKey>): void {
    const next = normalizeVisibleColumns(Array.from(keys));
    this.visibleColumns.set(next);

    try {
      localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // Ignore storage failures (e.g. private browsing quota limits).
    }
  }

  protected displayText(value: string): string {
    return plainMathText(value);
  }

  protected dateLabel(value: string | null): string {
    if (value === null) {
      return '-';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? '-'
      : date.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
  }

  private messageOf(error: unknown): string {
    return (error as { message?: string }).message ?? 'Something went wrong. Please try again.';
  }
}
