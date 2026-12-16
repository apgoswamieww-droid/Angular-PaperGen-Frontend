import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, EMPTY, expand, finalize, type Observable, of, reduce } from 'rxjs';
import { ChaptersService } from '../../core/api/chapters.service';
import type { ChapterRecord } from '../../core/api/chapters.types';
import { MediumsService } from '../../core/api/mediums.service';
import type { MediumRecord } from '../../core/api/mediums.types';
import { ReportsService } from '../../core/api/reports.service';
import type {
  ChapterQuestionStat,
  MediumQuestionStat,
  QuestionBankReportQuery,
  QuestionBankReportResponse,
  ReportLanguage,
  StandardQuestionStat,
  SubjectQuestionStat,
  TopicQuestionStat,
} from '../../core/api/reports.types';
import { StandardsService } from '../../core/api/standards.service';
import type { StandardRecord } from '../../core/api/standards.types';
import { SubjectsService } from '../../core/api/subjects.service';
import type { SubjectRecord } from '../../core/api/subjects.types';
import { Icon } from '../../shared/icon/icon';
import { ToastService } from '../../shared/toast/toast.service';

export type ReportBreakdownTab = 'medium' | 'standard' | 'subject' | 'chapter' | 'topic';
export type ReportSortOption = 'order' | 'totalDesc' | 'totalAsc' | 'nameAsc';

const MASTER_FETCH_LIMIT = 50;

@Component({
  selector: 'app-question-bank-report',
  imports: [RouterLink, Icon],
  templateUrl: './question-bank-report.html',
  styleUrl: './question-bank-report.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionBankReport {
  private readonly reportsApi = inject(ReportsService);
  private readonly mediumsApi = inject(MediumsService);
  private readonly standardsApi = inject(StandardsService);
  private readonly subjectsApi = inject(SubjectsService);
  private readonly chaptersApi = inject(ChaptersService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  private reportRequestId = 0;
  private standardsRequestId = 0;
  private subjectsRequestId = 0;
  private chaptersRequestId = 0;

  protected readonly mediums = signal<MediumRecord[]>([]);
  protected readonly standards = signal<StandardRecord[]>([]);
  protected readonly subjects = signal<SubjectRecord[]>([]);
  protected readonly chapters = signal<ChapterRecord[]>([]);

  protected readonly standardsLoading = signal(false);
  protected readonly subjectsLoading = signal(false);
  protected readonly chaptersLoading = signal(false);

  protected readonly mediumFilter = signal('all');
  protected readonly standardFilter = signal('all');
  protected readonly subjectFilter = signal('all');
  protected readonly chapterFilter = signal('all');
  protected readonly languageFilter = signal<ReportLanguage | 'all'>('all');
  protected readonly includeEmpty = signal(true);

  protected readonly activeTab = signal<ReportBreakdownTab>('medium');
  protected readonly tableSearch = signal('');
  protected readonly sortBy = signal<ReportSortOption>('order');

  protected readonly loading = signal(true);
  protected readonly exportingExcel = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly report = signal<QuestionBankReportResponse | null>(null);

  protected readonly summary = computed(() => this.report()?.summary ?? null);
  protected readonly school = computed(() => this.report()?.school ?? null);

  protected readonly activePercent = computed(() => {
    const s = this.summary();
    if (!s || s.total === 0) {
      return 0;
    }
    return Math.round((s.active / s.total) * 1000) / 10;
  });

  protected readonly inactivePercent = computed(() => {
    const s = this.summary();
    if (!s || s.total === 0) {
      return 0;
    }
    return Math.round((s.inactive / s.total) * 1000) / 10;
  });

  protected readonly hasFilters = computed(
    () =>
      this.mediumFilter() !== 'all' ||
      this.standardFilter() !== 'all' ||
      this.subjectFilter() !== 'all' ||
      this.chapterFilter() !== 'all' ||
      this.languageFilter() !== 'all' ||
      !this.includeEmpty() ||
      this.tableSearch().trim() !== '',
  );

  protected readonly standardOptions = computed(() => {
    const mediumId = this.mediumFilter();
    return mediumId === 'all' ? [] : this.standards().filter((s) => s.mediumId === mediumId);
  });

  protected readonly subjectOptions = computed(() => {
    const mediumId = this.mediumFilter();
    const standardId = this.standardFilter();
    return mediumId === 'all' || standardId === 'all'
      ? []
      : this.subjects().filter((sub) => sub.mediumId === mediumId && sub.standardId === standardId);
  });

  protected readonly chapterOptions = computed(() => {
    const mediumId = this.mediumFilter();
    const standardId = this.standardFilter();
    const subjectId = this.subjectFilter();
    return mediumId === 'all' || standardId === 'all' || subjectId === 'all'
      ? []
      : this.chapters().filter(
          (ch) =>
            ch.mediumId === mediumId && ch.standardId === standardId && ch.subjectId === subjectId,
        );
  });

  protected readonly filteredMediumRows = computed<MediumQuestionStat[]>(() =>
    this.filterAndSortRows(this.report()?.byMedium ?? [], (r) => r.mediumName),
  );

  protected readonly filteredStandardRows = computed<StandardQuestionStat[]>(() =>
    this.filterAndSortRows(
      this.report()?.byStandard ?? [],
      (r) => `${r.mediumName} ${r.standardName}`,
    ),
  );

  protected readonly filteredSubjectRows = computed<SubjectQuestionStat[]>(() =>
    this.filterAndSortRows(
      this.report()?.bySubject ?? [],
      (r) => `${r.mediumName} ${r.standardName} ${r.subjectName}`,
    ),
  );

  protected readonly filteredChapterRows = computed<ChapterQuestionStat[]>(() =>
    this.filterAndSortRows(
      this.report()?.byChapter ?? [],
      (r) => `${r.mediumName} ${r.standardName} ${r.subjectName} ${r.chapterName}`,
    ),
  );

  protected readonly filteredTopicRows = computed<TopicQuestionStat[]>(() =>
    this.filterAndSortRows(
      this.report()?.byTopic ?? [],
      (r) => `${r.mediumName} ${r.standardName} ${r.subjectName} ${r.chapterName} ${r.topicName}`,
    ),
  );

  constructor() {
    this.loadMediums();
    this.loadReport();
  }

  protected loadReport(): void {
    const requestId = ++this.reportRequestId;
    this.loading.set(true);
    this.error.set(null);

    this.reportsApi
      .getQuestionBankReport(this.buildQuery())
      .pipe(
        finalize(() => {
          if (requestId === this.reportRequestId) {
            this.loading.set(false);
          }
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (data) => {
          if (requestId === this.reportRequestId) {
            this.report.set(data);
          }
        },
        error: (err: unknown) => {
          if (requestId === this.reportRequestId) {
            const message = this.messageOf(err);
            this.error.set(message);
            this.toast.error(message);
          }
        },
      });
  }

  protected setMediumFilter(value: string): void {
    this.mediumFilter.set(value);
    this.standardFilter.set('all');
    this.subjectFilter.set('all');
    this.chapterFilter.set('all');
    this.loadStandards(value);
    this.loadSubjects('all');
    this.loadChapters('all');
    this.loadReport();
  }

  protected setStandardFilter(value: string): void {
    this.standardFilter.set(value);
    this.subjectFilter.set('all');
    this.chapterFilter.set('all');
    this.loadSubjects(value);
    this.loadChapters('all');
    this.loadReport();
  }

  protected setSubjectFilter(value: string): void {
    this.subjectFilter.set(value);
    this.chapterFilter.set('all');
    this.loadChapters(value);
    this.loadReport();
  }

  protected setChapterFilter(value: string): void {
    this.chapterFilter.set(value);
    this.loadReport();
  }

  protected setLanguageFilter(value: string): void {
    this.languageFilter.set(value as ReportLanguage | 'all');
    this.loadReport();
  }

  protected toggleIncludeEmpty(checked: boolean): void {
    this.includeEmpty.set(checked);
    this.loadReport();
  }

  protected clearFilters(): void {
    this.mediumFilter.set('all');
    this.standardFilter.set('all');
    this.subjectFilter.set('all');
    this.chapterFilter.set('all');
    this.languageFilter.set('all');
    this.includeEmpty.set(true);
    this.tableSearch.set('');
    this.sortBy.set('order');
    this.loadStandards('all');
    this.loadSubjects('all');
    this.loadChapters('all');
    this.loadReport();
  }

  protected setTab(tab: ReportBreakdownTab): void {
    this.activeTab.set(tab);
  }

  protected drillDownMedium(row: MediumQuestionStat): void {
    this.activeTab.set('standard');
    this.setMediumFilter(row.mediumId);
  }

  protected drillDownStandard(row: StandardQuestionStat): void {
    this.mediumFilter.set(row.mediumId);
    this.loadStandards(row.mediumId);
    this.activeTab.set('subject');
    this.setStandardFilter(row.standardId);
  }

  protected drillDownSubject(row: SubjectQuestionStat): void {
    this.mediumFilter.set(row.mediumId);
    this.loadStandards(row.mediumId);
    this.standardFilter.set(row.standardId);
    this.loadSubjects(row.standardId);
    this.activeTab.set('chapter');
    this.setSubjectFilter(row.subjectId);
  }

  protected drillDownChapter(row: ChapterQuestionStat): void {
    this.mediumFilter.set(row.mediumId);
    this.loadStandards(row.mediumId);
    this.standardFilter.set(row.standardId);
    this.loadSubjects(row.standardId);
    this.subjectFilter.set(row.subjectId);
    this.loadChapters(row.subjectId);
    this.activeTab.set('topic');
    this.setChapterFilter(row.chapterId);
  }

  protected exportExcel(): void {
    if (this.exportingExcel()) {
      return;
    }

    this.exportingExcel.set(true);

    this.reportsApi
      .exportQuestionBankExcel(this.buildQuery())
      .pipe(
        finalize(() => this.exportingExcel.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (blob) => {
          const stamp = new Date().toISOString().slice(0, 10);
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `question-bank-report-${stamp}.xlsx`;
          anchor.click();
          URL.revokeObjectURL(url);
          this.toast.success('Excel report downloaded.');
        },
        error: (err: unknown) => {
          this.toast.error(this.messageOf(err));
        },
      });
  }

  protected exportPdf(): void {
    window.print();
  }

  protected barActiveWidth(row: { total: number; active: number }): number {
    return row.total > 0 ? Math.round((row.active / row.total) * 1000) / 10 : 0;
  }

  private buildQuery(): QuestionBankReportQuery {
    const lang = this.languageFilter();
    return {
      mediumId: this.mediumFilter() === 'all' ? '' : this.mediumFilter(),
      standardId: this.standardFilter() === 'all' ? '' : this.standardFilter(),
      subjectId: this.subjectFilter() === 'all' ? '' : this.subjectFilter(),
      chapterId: this.chapterFilter() === 'all' ? '' : this.chapterFilter(),
      language: lang === 'all' ? '' : lang,
      includeEmpty: this.includeEmpty(),
    };
  }

  private loadMediums(): void {
    this.fetchAll((page) =>
      this.mediumsApi.list({
        page,
        pageSize: MASTER_FETCH_LIMIT,
        status: 'active',
        sort: 'name',
        dir: 'asc',
      }),
    )
      .pipe(
        catchError(() => of([] as MediumRecord[])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((items) => this.mediums.set(items));
  }

  private loadStandards(mediumId: string): void {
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

  private loadSubjects(standardId: string): void {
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

  private loadChapters(subjectId: string): void {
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

  private filterAndSortRows<T extends { total: number }>(
    rows: readonly T[],
    searchText: (row: T) => string,
  ): T[] {
    const term = this.tableSearch().trim().toLowerCase();
    const filtered = term
      ? rows.filter((row) => searchText(row).toLowerCase().includes(term))
      : [...rows];

    const sort = this.sortBy();
    if (sort === 'totalDesc') {
      return filtered.sort((a, b) => b.total - a.total);
    }
    if (sort === 'totalAsc') {
      return filtered.sort((a, b) => a.total - b.total);
    }
    if (sort === 'nameAsc') {
      return filtered.sort((a, b) => searchText(a).localeCompare(searchText(b)));
    }
    return filtered;
  }

  private messageOf(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return 'Unable to load the question bank report.';
  }
}
