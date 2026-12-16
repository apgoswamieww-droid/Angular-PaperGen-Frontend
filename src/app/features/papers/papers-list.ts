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
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import type { BlueprintExamCategory, BlueprintExamTrack } from '../../core/api/blueprints.types';
import { PapersService } from '../../core/api/papers.service';
import type {
  PaperListItem,
  PapersPage,
  PapersSummary,
  PaperStatus,
} from '../../core/api/papers.types';
import { AuthService } from '../../core/auth/auth.service';
import { Icon } from '../../shared/icon/icon';
import { ToastService } from '../../shared/toast/toast.service';
import { TooltipDirective } from '../../shared/tooltip/tooltip';
import { EXAM_TRACK_LABELS } from '../blueprints/blueprint-presets';

type StatusFilter = PaperStatus | 'all';
type CategoryFilter = BlueprintExamCategory | 'all';

@Component({
  selector: 'app-papers-list',
  imports: [RouterLink, Icon, TooltipDirective],
  templateUrl: './papers-list.html',
  styleUrl: './papers-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PapersList {
  private readonly papersApi = inject(PapersService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canManage = computed(() => this.auth.can('papers.manage'));
  protected readonly trackLabels = EXAM_TRACK_LABELS;
  protected readonly statuses: readonly StatusFilter[] = ['all', 'draft', 'finalized'];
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

  protected readonly items = signal<PaperListItem[]>([]);
  protected readonly summary = signal<PapersSummary | null>(null);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(20);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  protected readonly search = signal('');
  protected readonly categoryFilter = signal<CategoryFilter>('all');
  protected readonly trackFilter = signal<BlueprintExamTrack | ''>('');
  protected readonly statusFilter = signal<StatusFilter>('all');

  protected readonly pendingActionId = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<string | null>(null);

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(1, this.pageSize()))),
  );

  private readonly searchInput$ = new Subject<string>();

  constructor() {
    this.searchInput$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((term) => {
        this.search.set(term);
        this.page.set(1);
        this.loadPapers();
      });

    this.loadPapers();
  }

  protected onSearch(value: string): void {
    this.searchInput$.next(value.trim());
  }

  protected setCategory(cat: CategoryFilter): void {
    this.categoryFilter.set(cat);
    this.page.set(1);
    this.loadPapers();
  }

  protected setTrack(track: string): void {
    this.trackFilter.set(track as BlueprintExamTrack | '');
    this.page.set(1);
    this.loadPapers();
  }

  protected setStatus(status: StatusFilter): void {
    this.statusFilter.set(status);
    this.page.set(1);
    this.loadPapers();
  }

  protected goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;

    this.page.set(nextPage);
    this.loadPapers();
  }

  protected duplicatePaper(item: PaperListItem): void {
    this.pendingActionId.set(item.id);
    this.papersApi
      .duplicate(item.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pendingActionId.set(null)),
      )
      .subscribe({
        next: (created) => {
          this.toast.success(`Created new draft "${created.title}".`);
          void this.router.navigate(['/papers', created.id]);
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
    this.papersApi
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
          this.toast.success('Paper deleted.');
          this.loadPapers();
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected loadPapers(): void {
    const category = this.categoryFilter();
    const status = this.statusFilter();

    this.loading.set(true);
    this.loadError.set(null);

    this.papersApi
      .list({
        search: this.search() || undefined,
        examCategory: category === 'all' ? '' : category,
        examBoardOrTrack: this.trackFilter(),
        status: status === 'all' ? '' : status,
        page: this.page(),
        pageSize: this.pageSize(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res: PapersPage) => {
          this.items.set(res.items);
          this.summary.set(res.summary);
          this.total.set(res.total);
        },
        error: (err: Error) => {
          this.loadError.set(err.message);
        },
      });
  }
}
