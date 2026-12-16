import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { BlueprintsService } from '../../core/api/blueprints.service';
import type {
  BlueprintAvailabilityReport,
  BlueprintRecord,
  BlueprintStatus,
  RuleAvailabilityResult,
} from '../../core/api/blueprints.types';
import { AuthService } from '../../core/auth/auth.service';
import { Icon } from '../../shared/icon/icon';
import { ToastService } from '../../shared/toast/toast.service';
import { EXAM_TRACK_LABELS } from './blueprint-presets';

@Component({
  selector: 'app-blueprint-detail',
  imports: [RouterLink, Icon],
  templateUrl: './blueprint-detail.html',
  styleUrl: './blueprint-detail.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlueprintDetail {
  private readonly blueprintsApi = inject(BlueprintsService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canManage = computed(() => this.auth.can('blueprints.manage'));
  protected readonly canGeneratePaper = computed(() => this.auth.can('papers.manage'));
  protected readonly trackLabels = EXAM_TRACK_LABELS;

  protected readonly blueprint = signal<BlueprintRecord | null>(null);
  protected readonly availability = signal<BlueprintAvailabilityReport | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly toggling = signal(false);

  protected readonly availabilityByRule = computed(() => {
    const map = new Map<string, RuleAvailabilityResult>();
    const rep = this.availability();

    if (!rep) return map;

    for (const r of rep.rules) {
      map.set(r.ruleId, r);
    }

    return map;
  });

  constructor() {
    this.loadDetail();
  }

  protected printMatrix(): void {
    window.print();
  }

  protected toggleStatus(): void {
    const bp = this.blueprint();

    if (!bp || this.toggling()) return;

    const next: BlueprintStatus = bp.status === 'active' ? 'inactive' : 'active';

    this.toggling.set(true);
    this.blueprintsApi
      .updateStatus(bp.id, next)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.toggling.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.blueprint.set(updated);
          this.toast.success(`Blueprint status updated to ${updated.status}.`);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected cloneInPlace(): void {
    const bp = this.blueprint();

    if (!bp) return;

    this.blueprintsApi
      .clone(bp.id, { name: `${bp.name} (Copy)` })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cloned) => {
          this.toast.success(`Cloned "${cloned.name}" as Draft.`);
          void this.router.navigate(['/blueprints', cloned.id, 'edit']);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  private loadDetail(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.error.set('Blueprint ID missing.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    forkJoin({
      blueprint: this.blueprintsApi.get(id),
      availability: this.blueprintsApi.getAvailability(id),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ blueprint, availability }) => {
          this.blueprint.set(blueprint);
          this.availability.set(availability);
        },
        error: (err: Error) => {
          this.error.set(err.message);
        },
      });
  }
}
