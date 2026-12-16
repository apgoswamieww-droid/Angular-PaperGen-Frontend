import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { QuestionTypesService } from '../../../core/api/question-types.service';
import type {
  QuestionTypeRecord,
  QuestionTypesPage,
  QuestionTypeSortDirection,
  QuestionTypeSortField,
  QuestionTypeStatus,
} from '../../../core/api/question-types.types';
import { AuthService } from '../../../core/auth/auth.service';
import { requiredValidator } from '../../../shared/forms/validators';
import { Icon } from '../../../shared/icon/icon';
import { StatusSwitch } from '../../../shared/status-switch/status-switch';
import { ToastService } from '../../../shared/toast/toast.service';
import { TooltipDirective } from '../../../shared/tooltip/tooltip';

type StatusFilter = QuestionTypeStatus | 'all';

const NAME_MAX_LENGTH = 60;
const ORDER_MAX = 100;

@Component({
  selector: 'app-question-types',
  imports: [ReactiveFormsModule, RouterLink, Icon, StatusSwitch, TooltipDirective],
  templateUrl: './question-types.html',
  styleUrl: './question-types.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionTypes {
  private readonly questionTypesApi = inject(QuestionTypesService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  private readonly searchInput = new Subject<string>();

  protected readonly query = signal('');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly includeDeleted = signal(false);
  protected readonly sort = signal<QuestionTypeSortField>('order');
  protected readonly dir = signal<QuestionTypeSortDirection>('asc');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly confirmId = signal<string | null>(null);
  protected readonly result = signal<QuestionTypesPage | null>(null);

  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly canManage = computed(() => this.auth.can('masters.manage'));
  protected readonly editing = computed(() => this.editingId() !== null);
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
  protected readonly nextOrder = computed(() => {
    const orders = this.rows().map((row) => row.order);

    return orders.length === 0 ? 1 : Math.min(ORDER_MAX, Math.max(...orders) + 1);
  });
  protected readonly hasFilters = computed(
    () => this.query() !== '' || this.statusFilter() !== 'all' || this.includeDeleted(),
  );

  protected readonly statuses: StatusFilter[] = ['all', 'active', 'inactive'];
  protected readonly pageSizes = [10, 25, 50];

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [
        requiredValidator,
        Validators.minLength(2),
        Validators.maxLength(NAME_MAX_LENGTH),
      ],
    }),
    order: new FormControl(1, {
      nonNullable: true,
      validators: [requiredValidator, Validators.min(1), Validators.max(ORDER_MAX)],
    }),
    status: new FormControl<QuestionTypeStatus>('active', { nonNullable: true }),
  });

  constructor() {
    this.searchInput
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.query.set(value);
        this.page.set(1);
        this.load();
      });

    this.load();
  }

  protected load(quiet = false): void {
    if (!quiet) {
      this.loading.set(true);
    }

    this.error.set(null);

    const status = this.statusFilter();

    this.questionTypesApi
      .list({
        search: this.query().trim(),
        status: status === 'all' ? '' : status,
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
        next: (result) => this.result.set(result),
        error: (error: unknown) => this.error.set(this.messageOf(error)),
      });
  }

  protected onSearch(value: string): void {
    this.searchInput.next(value);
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

  protected sortBy(field: QuestionTypeSortField): void {
    if (this.sort() === field) {
      this.dir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sort.set(field);
      this.dir.set(field === 'createdAt' ? 'desc' : 'asc');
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

  protected openCreate(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', order: this.nextOrder(), status: 'active' });
    this.formError.set(null);
    this.actionError.set(null);
    this.notice.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(questionType: QuestionTypeRecord): void {
    this.editingId.set(questionType.id);
    this.form.reset({
      name: questionType.name,
      order: questionType.order,
      status: questionType.status,
    });
    this.formError.set(null);
    this.actionError.set(null);
    this.notice.set(null);
    this.confirmId.set(null);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
    this.formError.set(null);
  }

  protected nameError(): string | null {
    const control = this.form.controls.name;

    if (control.valid || !(control.touched || control.dirty)) {
      return null;
    }

    if (control.hasError('required')) {
      return 'Name is required.';
    }

    if (control.hasError('minlength')) {
      return 'Use at least 2 characters.';
    }

    if (control.hasError('maxlength')) {
      return `Use ${NAME_MAX_LENGTH} characters or fewer.`;
    }

    return 'This name is not valid.';
  }

  protected orderError(): string | null {
    const control = this.form.controls.order;

    if (control.valid || !(control.touched || control.dirty)) {
      return null;
    }

    return control.hasError('required')
      ? 'Order is required.'
      : `Enter a whole number between 1 and ${ORDER_MAX}.`;
  }

  protected submit(): void {
    this.save(false);
  }

  protected submitAndNew(): void {
    this.save(true);
  }

  private save(keepOpen: boolean): void {
    this.formError.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const editingId = this.editingId();
    const payload = {
      name: value.name.trim(),
      order: Number(value.order),
      status: value.status,
    };

    this.saving.set(true);
    this.actionError.set(null);

    const request =
      editingId === null
        ? this.questionTypesApi.create(payload)
        : this.questionTypesApi.update(editingId, payload);

    request
      .pipe(
        finalize(() => this.saving.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          if (keepOpen && editingId === null) {
            this.form.patchValue({
              name: '',
              order: Math.min(ORDER_MAX, Number(value.order) + 1),
            });
            this.form.markAsPristine();
            this.form.markAsUntouched();
            this.formError.set(null);
          } else {
            this.closeForm();
          }

          const message = editingId === null ? 'Question type added.' : 'Question type updated.';
          this.notice.set(message);
          this.toast.success(message);
          this.load(true);
        },
        error: (error: unknown) => {
          const message = this.messageOf(error);
          this.formError.set(message);
          this.toast.error(message);
        },
      });
  }

  protected toggleStatus(questionType: QuestionTypeRecord): void {
    if (this.busyId() !== null) {
      return;
    }

    const next: QuestionTypeStatus = questionType.status === 'active' ? 'inactive' : 'active';

    this.busyId.set(questionType.id);
    this.actionError.set(null);
    this.notice.set(null);
    this.confirmId.set(null);

    this.questionTypesApi
      .update(questionType.id, { status: next })
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.toast.success(
            next === 'active' ? 'Question type activated.' : 'Question type deactivated.',
          );
          this.load(true);
        },
        error: (error: unknown) => {
          const message = this.messageOf(error);
          this.actionError.set(message);
          this.toast.error(message);
        },
      });
  }

  protected requestDelete(questionType: QuestionTypeRecord): void {
    if (this.busyId() !== null) {
      return;
    }

    this.actionError.set(null);
    this.notice.set(null);
    this.confirmId.set(questionType.id);
  }

  protected cancelDelete(): void {
    this.confirmId.set(null);
  }

  protected confirmDelete(questionType: QuestionTypeRecord): void {
    this.busyId.set(questionType.id);
    this.actionError.set(null);

    this.questionTypesApi
      .remove(questionType.id)
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.confirmId.set(null);
          this.notice.set('Question type deleted.');
          this.toast.success('Question type deleted.');

          if (this.rows().length === 1 && this.page() > 1) {
            this.page.update((page) => page - 1);
          }

          this.load(true);
        },
        error: (error: unknown) => {
          const message = this.messageOf(error);
          this.actionError.set(message);
          this.toast.error(message);
        },
      });
  }

  protected restore(questionType: QuestionTypeRecord): void {
    if (this.busyId() !== null) {
      return;
    }

    this.busyId.set(questionType.id);
    this.actionError.set(null);
    this.notice.set(null);

    this.questionTypesApi
      .restore(questionType.id)
      .pipe(
        finalize(() => this.busyId.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.notice.set('Question type restored.');
          this.toast.success('Question type restored.');
          this.load(true);
        },
        error: (error: unknown) => {
          const message = this.messageOf(error);
          this.actionError.set(message);
          this.toast.error(message);
        },
      });
  }

  protected dismissNotice(): void {
    this.notice.set(null);
  }

  protected dateLabel(value: string | null): string {
    if (value === null) {
      return '—';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? '—'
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
