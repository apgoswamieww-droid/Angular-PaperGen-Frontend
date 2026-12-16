import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize, forkJoin, Subject } from 'rxjs';
import { BlueprintsService } from '../../core/api/blueprints.service';
import type {
  BlueprintExamCategory,
  BlueprintExamTrack,
  BlueprintListItem,
  BlueprintsPage,
  BlueprintStatus,
  BlueprintSummary,
} from '../../core/api/blueprints.types';
import { ExamTypesService } from '../../core/api/exam-types.service';
import type { ExamTypeRecord } from '../../core/api/exam-types.types';
import { MediumsService } from '../../core/api/mediums.service';
import type { MediumRecord } from '../../core/api/mediums.types';
import { StandardsService } from '../../core/api/standards.service';
import type { StandardRecord } from '../../core/api/standards.types';
import { SubjectsService } from '../../core/api/subjects.service';
import type { SubjectRecord } from '../../core/api/subjects.types';
import { AuthService } from '../../core/auth/auth.service';
import { Icon } from '../../shared/icon/icon';
import { StatusSwitch } from '../../shared/status-switch/status-switch';
import { ToastService } from '../../shared/toast/toast.service';
import { TooltipDirective } from '../../shared/tooltip/tooltip';
import { EXAM_TRACK_LABELS } from './blueprint-presets';

type StatusFilter = BlueprintStatus | 'all';
type CategoryFilter = BlueprintExamCategory | 'all';

const MASTER_LIMIT = 50;

@Component({
  selector: 'app-blueprints',
  imports: [RouterLink, Icon, StatusSwitch, TooltipDirective],
  templateUrl: './blueprints.html',
  styleUrl: './blueprints.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Blueprints {
  private readonly blueprintsApi = inject(BlueprintsService);
  private readonly mediumsApi = inject(MediumsService);
  private readonly standardsApi = inject(StandardsService);
  private readonly subjectsApi = inject(SubjectsService);
  private readonly examTypesApi = inject(ExamTypesService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canManage = computed(() => this.auth.can('blueprints.manage'));
  protected readonly canGeneratePaper = computed(() => this.auth.can('papers.manage'));

  protected readonly statuses: readonly StatusFilter[] = ['all', 'active', 'draft', 'inactive'];
  protected readonly categories: readonly CategoryFilter[] = ['all', 'competitive', 'board'];
  protected readonly tracks: readonly BlueprintExamTrack[] = [
    'jee_main',
    'jee_advanced',
    'neet',
    'gujcet',
    'gseb',
    'cbse',
    'icse',
    'ncert',
    'custom',
  ];
  protected readonly trackLabels = EXAM_TRACK_LABELS;

  protected readonly items = signal<BlueprintListItem[]>([]);
  protected readonly summary = signal<BlueprintSummary | null>(null);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(20);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  protected readonly search = signal('');
  protected readonly categoryFilter = signal<CategoryFilter>('all');
  protected readonly trackFilter = signal<BlueprintExamTrack | ''>('');
  protected readonly mediumFilter = signal('');
  protected readonly standardFilter = signal('');
  protected readonly subjectFilter = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');

  protected readonly mediums = signal<MediumRecord[]>([]);
  protected readonly standards = signal<StandardRecord[]>([]);
  protected readonly subjects = signal<SubjectRecord[]>([]);
  protected readonly examTypes = signal<ExamTypeRecord[]>([]);

  protected readonly standardOptions = computed(() => {
    const mediumId = this.mediumFilter();

    return this.standards().filter(
      (s) => s.status === 'active' && (mediumId === '' || s.mediumId === mediumId),
    );
  });

  protected readonly subjectOptions = computed(() => {
    const standardId = this.standardFilter();
    const visibleStds = new Set(this.standardOptions().map((s) => s.id));

    return this.subjects().filter(
      (s) =>
        s.status === 'active' &&
        (standardId !== '' ? s.standardId === standardId : visibleStds.has(s.standardId)),
    );
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.pageSize()))),
  );

  protected readonly cloneTarget = signal<BlueprintListItem | null>(null);
  protected readonly cloneName = signal('');
  protected readonly cloneMediumId = signal('');
  protected readonly cloneExamTypeId = signal('');
  protected readonly cloning = signal(false);

  protected readonly confirmDeleteId = signal<string | null>(null);
  protected readonly pendingActionId = signal<string | null>(null);

  private readonly searchInput$ = new Subject<string>();

  constructor() {
    this.searchInput$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((term) => {
        this.search.set(term);
        this.page.set(1);
        this.loadBlueprints();
      });

    this.loadMasters();
    this.loadBlueprints();
  }

  protected onSearch(value: string): void {
    this.searchInput$.next(value.trim());
  }

  protected setCategory(cat: CategoryFilter): void {
    this.categoryFilter.set(cat);
    this.page.set(1);
    this.loadBlueprints();
  }

  protected setTrack(track: string): void {
    this.trackFilter.set(track as BlueprintExamTrack | '');
    this.page.set(1);
    this.loadBlueprints();
  }

  protected setMedium(mediumId: string): void {
    this.mediumFilter.set(mediumId);
    this.standardFilter.set('');
    this.subjectFilter.set('');
    this.page.set(1);
    this.loadBlueprints();
  }

  protected setStandard(standardId: string): void {
    this.standardFilter.set(standardId);
    this.subjectFilter.set('');
    this.page.set(1);
    this.loadBlueprints();
  }

  protected setSubject(subjectId: string): void {
    this.subjectFilter.set(subjectId);
    this.page.set(1);
    this.loadBlueprints();
  }

  protected setStatus(status: StatusFilter): void {
    this.statusFilter.set(status);
    this.page.set(1);
    this.loadBlueprints();
  }

  protected goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) {
      return;
    }

    this.page.set(nextPage);
    this.loadBlueprints();
  }

  protected toggleStatus(item: BlueprintListItem): void {
    const nextStatus: BlueprintStatus = item.status === 'active' ? 'inactive' : 'active';

    this.pendingActionId.set(item.id);
    this.blueprintsApi
      .updateStatus(item.id, nextStatus)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pendingActionId.set(null)),
      )
      .subscribe({
        next: () => {
          this.toast.success(`Blueprint marked as ${nextStatus}.`);
          this.loadBlueprints();
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected openCloneModal(item: BlueprintListItem): void {
    this.cloneTarget.set(item);
    this.cloneName.set(`${item.name} (Copy)`);
    this.cloneMediumId.set(item.mediumId);
    this.cloneExamTypeId.set(item.examTypeId);
  }

  protected closeCloneModal(): void {
    this.cloneTarget.set(null);
  }

  protected submitClone(): void {
    const source = this.cloneTarget();

    if (!source || this.cloning()) {
      return;
    }

    this.cloning.set(true);
    this.blueprintsApi
      .clone(source.id, {
        name: this.cloneName().trim() || undefined,
        targetMediumId:
          this.cloneMediumId() !== '' && this.cloneMediumId() !== source.mediumId
            ? this.cloneMediumId()
            : undefined,
        examTypeId:
          this.cloneExamTypeId() !== '' && this.cloneExamTypeId() !== source.examTypeId
            ? this.cloneExamTypeId()
            : undefined,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.cloning.set(false)),
      )
      .subscribe({
        next: (cloned) => {
          this.toast.success(`Cloned "${cloned.name}" as Draft.`);
          this.cloneTarget.set(null);
          void this.router.navigate(['/blueprints', cloned.id, 'edit']);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected requestDelete(id: string): void {
    this.confirmDeleteId.set(id);
  }

  protected cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  protected confirmDelete(id: string): void {
    this.pendingActionId.set(id);
    this.blueprintsApi
      .remove(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.pendingActionId.set(null);
          this.confirmDeleteId.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.toast.success('Blueprint deleted.');
          this.loadBlueprints();
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected trackLabel(track: BlueprintExamTrack): string {
    return this.trackLabels[track] ?? track;
  }

  protected loadBlueprints(): void {
    this.loading.set(true);
    this.loadError.set(null);

    const category = this.categoryFilter();
    const status = this.statusFilter();

    this.blueprintsApi
      .list({
        search: this.search() || undefined,
        examCategory: category === 'all' ? '' : category,
        examBoardOrTrack: this.trackFilter(),
        mediumId: this.mediumFilter() || undefined,
        standardId: this.standardFilter() || undefined,
        subjectId: this.subjectFilter() || undefined,
        status: status === 'all' ? '' : status,
        page: this.page(),
        pageSize: this.pageSize(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res: BlueprintsPage) => {
          this.items.set(res.items);
          this.summary.set(res.summary);
          this.total.set(res.total);
        },
        error: (err: Error) => {
          this.loadError.set(err.message);
        },
      });
  }

  private loadMasters(): void {
    forkJoin({
      mediums: this.mediumsApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      standards: this.standardsApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      subjects: this.subjectsApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      examTypes: this.examTypesApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.mediums.set(data.mediums.items);
          this.standards.set(data.standards.items);
          this.subjects.set(data.subjects.items);
          this.examTypes.set(data.examTypes.items);
        },
        error: () => undefined,
      });
  }
}
