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
import { finalize } from 'rxjs';
import { BlueprintsService } from '../../core/api/blueprints.service';
import type {
  BlueprintAvailabilityReport,
  BlueprintListItem,
} from '../../core/api/blueprints.types';
import { PapersService } from '../../core/api/papers.service';
import type { BilingualLayout, PaperLayout } from '../../core/api/papers.types';
import { Icon } from '../../shared/icon/icon';
import { ToastService } from '../../shared/toast/toast.service';
import { EXAM_TRACK_LABELS } from '../blueprints/blueprint-presets';

@Component({
  selector: 'app-paper-generate',
  imports: [RouterLink, Icon],
  templateUrl: './paper-generate.html',
  styleUrl: './paper-generate.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperGenerate {
  private readonly blueprintsApi = inject(BlueprintsService);
  private readonly papersApi = inject(PapersService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly trackLabels = EXAM_TRACK_LABELS;
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly blueprints = signal<BlueprintListItem[]>([]);
  protected readonly selectedBlueprintId = signal('');
  protected readonly availability = signal<BlueprintAvailabilityReport | null>(null);
  protected readonly checkingAvailability = signal(false);

  protected readonly title = signal('');
  protected readonly examDate = signal('');
  protected readonly batchOrShift = signal('');
  protected readonly excludeRecentPapersCount = signal(3);
  protected readonly setCount = signal(1);
  protected readonly shuffleOptions = signal(false);
  protected readonly paperLayout = signal<PaperLayout>('two_column');
  protected readonly bilingualLayout = signal<BilingualLayout>('stacked');
  protected readonly schoolName = signal('');
  protected readonly subtitle = signal('');
  protected readonly watermarkText = signal('');
  protected readonly showLogo = signal(true);
  protected readonly showExamDate = signal(true);
  protected readonly showStudentMetaBox = signal(true);
  protected readonly generating = signal(false);

  protected readonly selectedBlueprint = computed(
    () => this.blueprints().find((b) => b.id === this.selectedBlueprintId()) ?? null,
  );

  constructor() {
    this.loadActiveBlueprints();
  }

  protected selectBlueprint(id: string): void {
    this.selectedBlueprintId.set(id);
    const bp = this.blueprints().find((b) => b.id === id);

    if (bp) {
      this.paperLayout.set(bp.examCategory === 'competitive' ? 'two_column' : 'single_column');
      if (this.title().trim() === '') {
        this.title.set(`${bp.name} — Paper`);
      }
      this.checkSelectedAvailability(id);
    } else {
      this.availability.set(null);
    }
  }

  protected generate(): void {
    const bp = this.selectedBlueprint();

    if (!bp || this.generating()) {
      this.toast.error('Select an Active Blueprint first.');
      return;
    }

    this.generating.set(true);
    this.papersApi
      .generate({
        blueprintId: bp.id,
        title: this.title().trim() || undefined,
        examDate: this.examDate() ? new Date(this.examDate()).toISOString() : null,
        batchOrShift: this.batchOrShift().trim() || undefined,
        excludeRecentPapersCount: Number(this.excludeRecentPapersCount()),
        setCount: Number(this.setCount()),
        shuffleOptions: this.shuffleOptions(),
        paperLayout: this.paperLayout(),
        bilingualLayout: this.bilingualLayout(),
        headerConfig: {
          schoolName: this.schoolName().trim() || undefined,
          subtitle: this.subtitle().trim() || undefined,
          watermarkText: this.watermarkText().trim() || undefined,
          showLogo: this.showLogo(),
          showExamDate: this.showExamDate(),
          showStudentMetaBox: this.showStudentMetaBox(),
        },
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.generating.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.toast.success(`Paper "${created.title}" assembled as Draft.`);
          void this.router.navigate(['/papers', created.id]);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  private checkSelectedAvailability(id: string): void {
    this.checkingAvailability.set(true);
    this.blueprintsApi
      .getAvailability(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.checkingAvailability.set(false)),
      )
      .subscribe({
        next: (rep) => this.availability.set(rep),
        error: () => this.availability.set(null),
      });
  }

  private loadActiveBlueprints(): void {
    const preselectId = this.route.snapshot.queryParamMap.get('blueprintId');

    this.loading.set(true);
    this.blueprintsApi
      .list({ status: 'active', pageSize: 50 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.blueprints.set(res.items);

          if (preselectId && res.items.some((b) => b.id === preselectId)) {
            this.selectBlueprint(preselectId);
          } else if (res.items[0]) {
            this.selectBlueprint(res.items[0].id);
          }
        },
        error: (err: Error) => {
          this.loadError.set(err.message);
        },
      });
  }
}
