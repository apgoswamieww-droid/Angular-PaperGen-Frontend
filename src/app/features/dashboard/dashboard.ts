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
import { finalize } from 'rxjs';
import type { ApiError } from '../../core/api/api-error.interceptor';
import { DashboardService } from '../../core/api/dashboard.service';
import type { SchoolDashboardSummary } from '../../core/api/dashboard.types';
import { HealthService } from '../../core/api/health.service';
import type { HealthResponse } from '../../core/api/health.types';
import type { PaperStatus } from '../../core/api/papers.types';
import { Icon, type IconName } from '../../shared/icon/icon';

interface StatCard {
  label: string;
  value: string;
  delta: string;
  icon: IconName;
}

const PAPER_STATUS_LABELS: Record<PaperStatus, string> = {
  draft: 'Draft',
  finalized: 'Finalized',
};

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Icon],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  private readonly healthService = inject(HealthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly status = signal<'checking' | 'ok' | 'degraded' | 'unreachable'>('checking');
  protected readonly health = signal<HealthResponse | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly dataLoading = signal(true);
  protected readonly dataError = signal<string | null>(null);
  protected readonly summary = signal<SchoolDashboardSummary | null>(null);

  protected readonly stats = computed<StatCard[]>(() => {
    const current = this.summary();

    if (current === null) {
      return [
        { label: 'Papers generated', value: '—', delta: 'Loading…', icon: 'file-text' },
        { label: 'Question bank', value: '—', delta: 'Loading…', icon: 'help-circle' },
        { label: 'Blueprints', value: '—', delta: 'Loading…', icon: 'layers' },
        { label: 'Classes', value: '—', delta: 'Loading…', icon: 'users' },
      ];
    }

    const subjectWord = current.classes.subjectsTotal === 1 ? 'subject' : 'subjects';

    return [
      {
        label: 'Papers generated',
        value: this.formatCount(current.papers.total),
        delta: `+${this.formatCount(current.papers.thisMonth)} this month`,
        icon: 'file-text',
      },
      {
        label: 'Question bank',
        value: this.formatCount(current.questions.total),
        delta: `+${this.formatCount(current.questions.thisWeek)} this week · ${this.formatCount(current.questions.active)} active`,
        icon: 'help-circle',
      },
      {
        label: 'Blueprints',
        value: this.formatCount(current.blueprints.total),
        delta: `${this.formatCount(current.blueprints.active)} active · ${this.formatCount(current.blueprints.recentlyUpdated)} updated recently`,
        icon: 'layers',
      },
      {
        label: 'Classes',
        value: this.formatCount(current.classes.standardsTotal),
        delta: `Across ${this.formatCount(current.classes.subjectsTotal)} ${subjectWord}`,
        icon: 'users',
      },
    ];
  });

  protected readonly recentPapers = computed(() => this.summary()?.recentPapers ?? []);

  protected readonly uptime = computed(() => {
    const health = this.health();

    if (health === null) {
      return '—';
    }

    const minutes = Math.floor(health.uptime / 60);
    return minutes > 0 ? `${minutes} min` : `${health.uptime} s`;
  });

  protected readonly apiState = computed(() => {
    switch (this.status()) {
      case 'checking':
        return '—';
      case 'unreachable':
        return 'Offline';
      default:
        return 'Responding';
    }
  });

  constructor() {
    this.refresh();
    this.load();
  }

  protected load(): void {
    this.dataLoading.set(true);
    this.dataError.set(null);

    this.dashboardService
      .getSummary()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.dataLoading.set(false)),
      )
      .subscribe({
        next: (summary) => {
          this.summary.set(summary);
        },
        error: (err: ApiError) => {
          this.dataError.set(err.message);
        },
      });
  }

  protected refresh(): void {
    this.status.set('checking');
    this.health.set(null);
    this.error.set(null);

    this.healthService
      .check()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (health) => {
          this.health.set(health);
          this.status.set(health.database === 'up' ? 'ok' : 'degraded');
        },
        error: (err: ApiError) => {
          this.status.set('unreachable');
          this.error.set(err.message);
        },
      });
  }

  protected formatCount(value: number): string {
    return value.toLocaleString('en-IN');
  }

  protected statusLabel(status: PaperStatus): string {
    return PAPER_STATUS_LABELS[status];
  }

  protected dateLabel(iso: string | null): string {
    if (!iso) {
      return '—';
    }

    const parsed = new Date(iso);

    if (Number.isNaN(parsed.getTime())) {
      return '—';
    }

    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
  }
}
