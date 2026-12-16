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
import { catchError, EMPTY, expand, finalize, forkJoin, type Observable, of, reduce } from 'rxjs';
import { AutoMcqService } from '../../core/api/auto-mcq.service';
import type {
  AutoMcqRunLogRecord,
  AutoMcqStatusResponse,
  AutoMcqWeightEntry,
} from '../../core/api/auto-mcq.types';
import { BloomLevelsService } from '../../core/api/bloom-levels.service';
import type { BloomLevelRecord } from '../../core/api/bloom-levels.types';
import { DifficultyLevelsService } from '../../core/api/difficulty-levels.service';
import type { DifficultyLevelRecord } from '../../core/api/difficulty-levels.types';
import { MediumsService } from '../../core/api/mediums.service';
import type { MediumRecord } from '../../core/api/mediums.types';
import { StandardsService } from '../../core/api/standards.service';
import type { StandardRecord } from '../../core/api/standards.types';
import { SubjectsService } from '../../core/api/subjects.service';
import type { SubjectRecord } from '../../core/api/subjects.types';
import { Icon } from '../../shared/icon/icon';
import { StatusSwitch } from '../../shared/status-switch/status-switch';
import { ToastService } from '../../shared/toast/toast.service';

const MASTER_FETCH_LIMIT = 50;

@Component({
  selector: 'app-auto-mcq-studio',
  imports: [RouterLink, Icon, StatusSwitch],
  templateUrl: './auto-mcq-studio.html',
  styleUrl: './auto-mcq-studio.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AutoMcqStudio {
  private readonly autoMcqApi = inject(AutoMcqService);
  private readonly mediumsApi = inject(MediumsService);
  private readonly standardsApi = inject(StandardsService);
  private readonly subjectsApi = inject(SubjectsService);
  private readonly difficultyApi = inject(DifficultyLevelsService);
  private readonly bloomApi = inject(BloomLevelsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly runningNow = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly statusData = signal<AutoMcqStatusResponse | null>(null);
  protected readonly runs = signal<AutoMcqRunLogRecord[]>([]);
  protected readonly expandedRunId = signal<string | null>(null);

  protected readonly mediums = signal<MediumRecord[]>([]);
  protected readonly standards = signal<StandardRecord[]>([]);
  protected readonly subjects = signal<SubjectRecord[]>([]);
  protected readonly difficulties = signal<DifficultyLevelRecord[]>([]);
  protected readonly blooms = signal<BloomLevelRecord[]>([]);

  // Form state signals
  protected readonly enabled = signal(false);
  protected readonly questionsPerRun = signal(10);
  protected readonly intervalMinutes = signal(60);
  protected readonly dailyCap = signal(120);
  protected readonly defaultStatus = signal<'active' | 'inactive'>('inactive');
  protected readonly selectedMediumIds = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedStandardIds = signal<ReadonlySet<string>>(new Set());
  protected readonly selectedSubjectIds = signal<ReadonlySet<string>>(new Set());
  protected readonly difficultyWeightMap = signal<ReadonlyMap<string, number>>(new Map());
  protected readonly bloomWeightMap = signal<ReadonlyMap<string, number>>(new Map());
  protected readonly customInstructions = signal('');

  protected readonly filteredStandards = computed(() => {
    const selectedMed = this.selectedMediumIds();
    return selectedMed.size === 0
      ? this.standards()
      : this.standards().filter((s) => selectedMed.has(s.mediumId));
  });

  protected readonly filteredSubjects = computed(() => {
    const selectedMed = this.selectedMediumIds();
    const selectedStd = this.selectedStandardIds();
    return this.subjects().filter(
      (sub) =>
        (selectedMed.size === 0 || selectedMed.has(sub.mediumId)) &&
        (selectedStd.size === 0 || selectedStd.has(sub.standardId)),
    );
  });

  constructor() {
    this.loadAll();
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      status: this.autoMcqApi.getStatus(),
      runs: this.autoMcqApi.listRuns(1, 10),
      mediums: this.fetchAll((page) =>
        this.mediumsApi.list({ page, pageSize: MASTER_FETCH_LIMIT, status: 'active' }),
      ),
      standards: this.fetchAll((page) =>
        this.standardsApi.list({ page, pageSize: MASTER_FETCH_LIMIT, status: 'active' }),
      ),
      subjects: this.fetchAll((page) =>
        this.subjectsApi.list({ page, pageSize: MASTER_FETCH_LIMIT, status: 'active' }),
      ),
      difficulties: this.fetchAll((page) =>
        this.difficultyApi.list({ page, pageSize: MASTER_FETCH_LIMIT, status: 'active' }),
      ),
      blooms: this.fetchAll((page) =>
        this.bloomApi.list({ page, pageSize: MASTER_FETCH_LIMIT, status: 'active' }),
      ),
    })
      .pipe(
        catchError((err: unknown) => {
          const msg = this.messageOf(err);
          this.error.set(msg);
          this.toast.error(msg);
          return of(null);
        }),
        finalize(() => this.loading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        if (res === null) {
          return;
        }
        this.mediums.set(res.mediums);
        this.standards.set(res.standards);
        this.subjects.set(res.subjects);
        this.difficulties.set(res.difficulties);
        this.blooms.set(res.blooms);
        this.runs.set(res.runs.items);
        this.applyStatus(res.status);
      });
  }

  protected toggleEnabled(): void {
    this.enabled.update((v) => !v);
    this.saveConfig();
  }

  protected saveConfig(): void {
    if (this.saving()) {
      return;
    }
    this.saving.set(true);

    const diffWeights: AutoMcqWeightEntry[] = this.difficulties().map((d) => ({
      id: d.id,
      weight: this.difficultyWeight(d.id),
    }));
    const bloomWeights: AutoMcqWeightEntry[] = this.blooms().map((b) => ({
      id: b.id,
      weight: this.bloomWeight(b.id),
    }));

    this.autoMcqApi
      .updateConfig({
        enabled: this.enabled(),
        questionsPerRun: Math.max(1, Math.min(25, this.questionsPerRun())),
        intervalMinutes: Math.max(15, Math.min(1440, this.intervalMinutes())),
        dailyCap: Math.max(1, Math.min(500, this.dailyCap())),
        defaultStatus: this.defaultStatus(),
        mediumIds: [...this.selectedMediumIds()],
        standardIds: [...this.selectedStandardIds()],
        subjectIds: [...this.selectedSubjectIds()],
        difficultyWeights: diffWeights,
        bloomWeights,
        customInstructions: this.customInstructions().trim(),
      })
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (updated) => {
          this.applyStatus(updated);
          this.toast.success('Auto-generation settings saved.');
        },
        error: (err: unknown) => {
          this.toast.error(this.messageOf(err));
        },
      });
  }

  protected runNow(): void {
    if (this.runningNow()) {
      return;
    }
    this.runningNow.set(true);

    this.autoMcqApi
      .runNow(this.questionsPerRun())
      .pipe(
        finalize(() => this.runningNow.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (log) => {
          this.runs.update((prev) => [log, ...prev]);
          this.expandedRunId.set(log.id);
          if (log.savedCount > 0) {
            this.toast.success(`Generated and saved ${log.savedCount} MCQs.`);
          } else {
            this.toast.info(log.errorMessage || `Run finished with status: ${log.status}`);
          }
          this.autoMcqApi
            .getStatus()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((status) => this.applyStatus(status));
        },
        error: (err: unknown) => {
          this.toast.error(this.messageOf(err));
        },
      });
  }

  protected toggleRunBreakdown(id: string): void {
    this.expandedRunId.update((current) => (current === id ? null : id));
  }

  protected toggleMediumScope(id: string, checked: boolean): void {
    this.selectedMediumIds.update((set) => this.toggleSetItem(set, id, checked));
  }

  protected toggleStandardScope(id: string, checked: boolean): void {
    this.selectedStandardIds.update((set) => this.toggleSetItem(set, id, checked));
  }

  protected toggleSubjectScope(id: string, checked: boolean): void {
    this.selectedSubjectIds.update((set) => this.toggleSetItem(set, id, checked));
  }

  protected difficultyWeight(id: string): number {
    return this.difficultyWeightMap().get(id) ?? 1;
  }

  protected setDifficultyWeight(id: string, value: string): void {
    const parsed = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    this.difficultyWeightMap.update((m) => {
      const next = new Map(m);
      next.set(id, parsed);
      return next;
    });
  }

  protected bloomWeight(id: string): number {
    return this.bloomWeightMap().get(id) ?? 1;
  }

  protected setBloomWeight(id: string, value: string): void {
    const parsed = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    this.bloomWeightMap.update((m) => {
      const next = new Map(m);
      next.set(id, parsed);
      return next;
    });
  }

  protected dateLabel(iso: string | null): string {
    if (!iso) {
      return '—';
    }
    return new Date(iso).toLocaleString();
  }

  private applyStatus(data: AutoMcqStatusResponse): void {
    this.statusData.set(data);
    this.enabled.set(data.config.enabled);
    this.questionsPerRun.set(data.config.questionsPerRun);
    this.intervalMinutes.set(data.config.intervalMinutes);
    this.dailyCap.set(data.config.dailyCap);
    this.defaultStatus.set(data.config.defaultStatus);
    this.selectedMediumIds.set(new Set(data.config.mediumIds));
    this.selectedStandardIds.set(new Set(data.config.standardIds));
    this.selectedSubjectIds.set(new Set(data.config.subjectIds));
    this.difficultyWeightMap.set(
      new Map(data.config.difficultyWeights.map((w) => [w.id, w.weight])),
    );
    this.bloomWeightMap.set(new Map(data.config.bloomWeights.map((w) => [w.id, w.weight])));
    this.customInstructions.set(data.config.customInstructions);
  }

  private toggleSetItem(set: ReadonlySet<string>, id: string, checked: boolean): Set<string> {
    const next = new Set(set);
    if (checked) {
      next.add(id);
    } else {
      next.delete(id);
    }
    return next;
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

  private messageOf(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return 'Unable to complete auto-generation request.';
  }
}
