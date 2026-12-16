import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminSchoolsService } from '../../core/api/admin-schools.service';
import type { AdminSchoolSummary } from '../../core/api/admin-schools.types';
import { type TextbookPortalMode, TextbooksService } from '../../core/api/textbooks.service';
import type {
  S3ProviderPreset,
  TenantStorageMode,
  TenantStorageSettings,
  TextbookBoard,
  TextbookChapterRange,
  TextbookLanguage,
  TextbookMaterialType,
  TextbookScope,
  TextbookSummary,
} from '../../core/api/textbooks.types';
import { AuthService } from '../../core/auth/auth.service';
import { Icon } from '../../shared/icon/icon';
import { ToastService } from '../../shared/toast/toast.service';
import { TooltipDirective } from '../../shared/tooltip/tooltip';

interface ChapterEditRow {
  chapterOrder: number;
  title: string;
  equivalenceKey: string | null;
  startPage: number;
  endPage: number;
}

const PROCESSING_STATUSES = new Set(['queued', 'extracting', 'ocr_processing', 'embedding']);

@Component({
  selector: 'app-textbooks-library',
  imports: [ReactiveFormsModule, RouterLink, Icon, TooltipDirective],
  templateUrl: './textbooks-library.html',
  styleUrl: './textbooks-library.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextbooksLibrary {
  private readonly textbooksApi = inject(TextbooksService);
  private readonly adminSchoolsApi = inject(AdminSchoolsService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toast = inject(ToastService);

  protected readonly portal: TextbookPortalMode =
    this.route.snapshot.data['portal'] === 'admin' ? 'admin' : 'school';
  protected readonly isAdmin = this.portal === 'admin';

  protected readonly canUpload = computed(() => this.isAdmin || this.auth.can('masters.manage'));
  protected readonly canManageStorage = computed(
    () => !this.isAdmin && this.auth.can('settings.manage'),
  );
  protected readonly canGenerateAi = computed(
    () => !this.isAdmin && this.auth.can('questions.manage'),
  );

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly books = signal<TextbookSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly page = signal(1);

  protected readonly schools = signal<AdminSchoolSummary[]>([]);
  protected readonly selectedAdminStorageSchoolId = signal('');

  protected readonly searchFilter = signal('');
  protected readonly scopeFilter = signal<TextbookScope | ''>('');
  protected readonly tenantFilter = signal('');
  protected readonly standardFilter = signal<number | null>(null);
  protected readonly boardFilter = signal<TextbookBoard | ''>('');
  protected readonly languageFilter = signal<TextbookLanguage | ''>('');

  protected readonly uploadOpen = signal(false);
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal<string | null>(null);

  protected readonly storageOpen = signal(false);
  protected readonly storageLoading = signal(false);
  protected readonly storageSaving = signal(false);
  protected readonly storageTesting = signal(false);
  protected readonly storageSettings = signal<TenantStorageSettings | null>(null);
  protected readonly storageTestMessage = signal<{ ok: boolean; text: string } | null>(null);

  protected readonly editingChaptersBook = signal<TextbookSummary | null>(null);
  protected readonly chapterDraftRows = signal<ChapterEditRow[]>([]);
  protected readonly savingChapters = signal(false);

  protected readonly busyBookId = signal<string | null>(null);
  protected readonly confirmDeleteId = signal<string | null>(null);

  protected readonly uploadForm = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    board: new FormControl<TextbookBoard>('ncert', { nonNullable: true }),
    language: new FormControl<TextbookLanguage>('en', { nonNullable: true }),
    materialType: new FormControl<TextbookMaterialType>('textbook', { nonNullable: true }),
    standardOrder: new FormControl(10, { nonNullable: true }),
    subjectName: new FormControl('', { nonNullable: true }),
    editionYear: new FormControl('', { nonNullable: true }),
  });

  protected readonly storageForm = new FormGroup({
    provider: new FormControl<TenantStorageMode>('platform_default', { nonNullable: true }),
    s3ProviderLabel: new FormControl<S3ProviderPreset>('backblaze_b2', { nonNullable: true }),
    endpoint: new FormControl('', { nonNullable: true }),
    region: new FormControl('auto', { nonNullable: true }),
    bucket: new FormControl('', { nonNullable: true }),
    accessKeyId: new FormControl('', { nonNullable: true }),
    secretAccessKey: new FormControl('', { nonNullable: true }),
    prefix: new FormControl('', { nonNullable: true }),
  });

  protected readonly standardsList = Array.from({ length: 12 }, (_, idx) => idx + 1);

  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    if (this.isAdmin) {
      this.loadAdminSchools();
    }

    this.storageForm.controls.endpoint.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((endpoint) => {
        const b2Match = /^(?:https?:\/\/)?s3\.([a-z0-9-]+)\.backblazeb2\.com/i.exec(
          endpoint.trim(),
        );

        if (b2Match?.[1]) {
          this.storageForm.controls.region.setValue(b2Match[1].toLowerCase(), {
            emitEvent: false,
          });
        }
      });

    this.loadBooks();
    this.destroyRef.onDestroy(() => this.stopPolling());
  }

  protected loadBooks(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.textbooksApi
      .list(this.portal, {
        search: this.searchFilter() || undefined,
        scope: this.scopeFilter() || undefined,
        tenantId: this.isAdmin && this.tenantFilter() ? this.tenantFilter() : undefined,
        board: this.boardFilter() || undefined,
        language: this.languageFilter() || undefined,
        standardOrder: this.standardFilter(),
        page: this.page(),
        pageSize: 20,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.books.set(res.items);
          this.total.set(res.total);
          this.syncPolling(res.items);
        },
        error: (err: Error) => {
          this.loadError.set(err.message);
        },
      });
  }

  protected toggleUpload(): void {
    this.uploadOpen.update((v) => !v);
    this.uploadError.set(null);
  }

  protected onFilePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (file && file.size > 300 * 1024 * 1024) {
      this.selectedFile.set(null);
      this.uploadError.set('PDF exceeds maximum allowed size (300 MB).');
      input.value = '';
      return;
    }

    this.selectedFile.set(file);
    this.uploadError.set(null);

    if (file && this.uploadForm.controls.title.value.trim() === '') {
      const cleanName = file.name
        .replace(/\.pdf$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim();

      this.uploadForm.controls.title.setValue(cleanName.slice(0, 120));
    }
  }

  protected submitUpload(): void {
    const file = this.selectedFile();

    if (!file) {
      this.uploadError.set('Choose a PDF file first.');
      return;
    }

    const raw = this.uploadForm.getRawValue();

    if (raw.title.trim().length < 2 || raw.subjectName.trim().length < 2) {
      this.uploadError.set('Title and subject name are required.');
      return;
    }

    this.uploading.set(true);
    this.uploadError.set(null);

    this.textbooksApi
      .upload(this.portal, file, {
        title: raw.title.trim(),
        board: raw.board,
        language: raw.language,
        materialType: raw.materialType,
        standardOrder: Number(raw.standardOrder),
        subjectName: raw.subjectName.trim(),
        editionYear: raw.editionYear.trim() || undefined,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.uploading.set(false)),
      )
      .subscribe({
        next: () => {
          this.toast.success('PDF uploaded. Extraction and RAG indexing started.');
          this.selectedFile.set(null);
          this.uploadForm.patchValue({ title: '', subjectName: '', editionYear: '' });
          this.uploadOpen.set(false);
          this.loadBooks();
        },
        error: (err: Error) => {
          this.uploadError.set(err.message);
          this.toast.error(err.message);
        },
      });
  }

  protected toggleStoragePanel(): void {
    const next = !this.storageOpen();

    this.storageOpen.set(next);
    if (next) {
      this.loadStorageSettings();
    }
  }

  protected onAdminStorageSchoolChange(schoolId: string): void {
    this.selectedAdminStorageSchoolId.set(schoolId);
    if (schoolId !== '') {
      this.loadStorageSettings();
    }
  }

  protected applyStoragePreset(preset: S3ProviderPreset): void {
    this.storageForm.patchValue({
      provider: 's3_custom',
      s3ProviderLabel: preset,
      endpoint:
        preset === 'backblaze_b2'
          ? 'https://s3.us-west-004.backblazeb2.com'
          : preset === 'cloudflare_r2'
            ? 'https://<ACCOUNT_ID>.r2.cloudflarestorage.com'
            : '',
      region: preset === 'cloudflare_r2' ? 'auto' : 'us-west-004',
    });
  }

  protected testStorageConnection(): void {
    const raw = this.storageForm.getRawValue();
    const payload = {
      endpoint: raw.endpoint.trim() || undefined,
      region: raw.region.trim() || undefined,
      bucket: raw.bucket.trim() || undefined,
      accessKeyId: raw.accessKeyId.trim() || undefined,
      secretAccessKey: raw.secretAccessKey.trim() || undefined,
    };

    this.storageTesting.set(true);
    this.storageTestMessage.set(null);

    const request$ = this.isAdmin
      ? this.textbooksApi.testAdminSchoolStorage(this.selectedAdminStorageSchoolId(), payload)
      : this.textbooksApi.testSchoolStorage(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.storageTesting.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.storageTestMessage.set({ ok: res.ok, text: res.message });
          if (res.ok) {
            this.toast.success(res.message);
          } else {
            this.toast.error(res.message);
          }
        },
        error: (err: Error) => {
          this.storageTestMessage.set({ ok: false, text: err.message });
          this.toast.error(err.message);
        },
      });
  }

  protected saveStorageSettings(): void {
    const raw = this.storageForm.getRawValue();
    const payload = {
      provider: raw.provider,
      s3ProviderLabel: raw.s3ProviderLabel,
      endpoint: raw.endpoint.trim(),
      region: raw.region.trim() || 'auto',
      bucket: raw.bucket.trim(),
      accessKeyId: raw.accessKeyId.trim() || undefined,
      secretAccessKey: raw.secretAccessKey.trim() || undefined,
      prefix: raw.prefix.trim() || undefined,
    };

    this.storageSaving.set(true);

    const request$ = this.isAdmin
      ? this.textbooksApi.updateAdminSchoolStorage(this.selectedAdminStorageSchoolId(), payload)
      : this.textbooksApi.updateSchoolStorage(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.storageSaving.set(false)),
      )
      .subscribe({
        next: (view) => {
          this.storageSettings.set(view);
          this.storageForm.controls.secretAccessKey.setValue('');
          this.toast.success('School storage profile saved (AES-256 encrypted).');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected openPdf(book: TextbookSummary): void {
    this.busyBookId.set(book.id);

    this.textbooksApi
      .downloadBlob(this.portal, book.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyBookId.set(null)),
      )
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const opened = window.open(url, '_blank', 'noopener');

          if (!opened) {
            const link = document.createElement('a');

            link.href = url;
            link.download = book.fileName;
            link.click();
          }

          setTimeout(() => URL.revokeObjectURL(url), 30_000);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected canModifyBook(book: TextbookSummary): boolean {
    return this.isAdmin || (this.canUpload() && book.scope === 'school');
  }

  protected openChapterMap(book: TextbookSummary): void {
    this.editingChaptersBook.set(book);
    this.chapterDraftRows.set(
      book.chaptersMap.length > 0
        ? book.chaptersMap.map((c: TextbookChapterRange) => ({
            chapterOrder: c.chapterOrder,
            title: c.title,
            equivalenceKey: c.equivalenceKey,
            startPage: c.startPage,
            endPage: c.endPage,
          }))
        : [
            {
              chapterOrder: 1,
              title: 'Chapter 1',
              equivalenceKey: `std-${book.standardOrder}-sub-1-ch-1`,
              startPage: 1,
              endPage: Math.max(1, book.totalPages || 1),
            },
          ],
    );
  }

  protected addChapterRow(): void {
    const rows = this.chapterDraftRows();
    const last = rows[rows.length - 1];
    const nextOrder = (last?.chapterOrder ?? 0) + 1;
    const book = this.editingChaptersBook();

    this.chapterDraftRows.set([
      ...rows,
      {
        chapterOrder: nextOrder,
        title: `Chapter ${nextOrder}`,
        equivalenceKey: book ? `std-${book.standardOrder}-sub-1-ch-${nextOrder}` : null,
        startPage: (last?.endPage ?? 0) + 1,
        endPage: Math.max((last?.endPage ?? 0) + 1, book?.totalPages ?? 1),
      },
    ]);
  }

  protected updateChapterRow(
    index: number,
    field: 'chapterOrder' | 'title' | 'startPage' | 'endPage',
    value: string,
  ): void {
    this.chapterDraftRows.update((rows) =>
      rows.map((row, idx) => {
        if (idx !== index) {
          return row;
        }

        if (field === 'title') {
          return { ...row, title: value };
        }

        const num = Math.max(1, Math.round(Number(value) || 1));

        return { ...row, [field]: num };
      }),
    );
  }

  protected removeChapterRow(index: number): void {
    this.chapterDraftRows.update((rows) => rows.filter((_, idx) => idx !== index));
  }

  protected saveChapterMap(): void {
    const book = this.editingChaptersBook();

    if (!book || this.savingChapters()) {
      return;
    }

    this.savingChapters.set(true);

    this.textbooksApi
      .updateChapters(this.portal, book.id, this.chapterDraftRows())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingChapters.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.books.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
          this.editingChaptersBook.set(null);
          this.toast.success('Chapter page ranges updated.');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected reprocess(book: TextbookSummary): void {
    this.busyBookId.set(book.id);

    this.textbooksApi
      .reprocess(this.portal, book.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyBookId.set(null)),
      )
      .subscribe({
        next: (updated) => {
          this.books.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
          this.syncPolling(this.books());
          this.toast.success('Re-indexing started.');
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

  protected confirmDelete(book: TextbookSummary): void {
    this.busyBookId.set(book.id);

    this.textbooksApi
      .delete(this.portal, book.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busyBookId.set(null)),
      )
      .subscribe({
        next: () => {
          this.confirmDeleteId.set(null);
          this.books.update((list) => list.filter((b) => b.id !== book.id));
          this.toast.success('PDF removed and RAG index space reclaimed.');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected sizeLabel(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  protected statusLabel(book: TextbookSummary): string {
    switch (book.ingestionStatus) {
      case 'queued':
        return 'Queued';
      case 'extracting':
        return `Extracting (${book.ingestionProgress}%)`;
      case 'ocr_processing':
        return `OCR (${book.ingestionProgress}%)`;
      case 'embedding':
        return `Indexing (${book.ingestionProgress}%)`;
      case 'ready':
        return 'Ready';
      case 'failed':
        return 'Failed';
    }
  }

  private loadAdminSchools(): void {
    this.adminSchoolsApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.schools.set(list);
          if (list.length > 0 && this.selectedAdminStorageSchoolId() === '') {
            this.selectedAdminStorageSchoolId.set(list[0]!.id);
          }
        },
      });
  }

  private loadStorageSettings(): void {
    const request$ = this.isAdmin
      ? this.selectedAdminStorageSchoolId() !== ''
        ? this.textbooksApi.getAdminSchoolStorage(this.selectedAdminStorageSchoolId())
        : null
      : this.textbooksApi.getSchoolStorage();

    if (!request$) {
      return;
    }

    this.storageLoading.set(true);
    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.storageLoading.set(false)),
      )
      .subscribe({
        next: (view) => {
          this.storageSettings.set(view);
          this.storageForm.patchValue({
            provider: view.provider,
            s3ProviderLabel: view.s3ProviderLabel,
            endpoint: view.endpoint,
            region: view.region || 'auto',
            bucket: view.bucket,
            accessKeyId: '',
            secretAccessKey: '',
            prefix: view.prefix,
          });
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  private syncPolling(items: TextbookSummary[]): void {
    const hasProcessing = items.some((b) => PROCESSING_STATUSES.has(b.ingestionStatus));

    if (hasProcessing && !this.pollTimer) {
      this.pollTimer = setInterval(() => {
        this.textbooksApi
          .list(this.portal, {
            search: this.searchFilter() || undefined,
            scope: this.scopeFilter() || undefined,
            tenantId: this.isAdmin && this.tenantFilter() ? this.tenantFilter() : undefined,
            board: this.boardFilter() || undefined,
            language: this.languageFilter() || undefined,
            standardOrder: this.standardFilter(),
            page: this.page(),
            pageSize: 20,
          })
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (res) => {
              this.books.set(res.items);
              if (!res.items.some((b) => PROCESSING_STATUSES.has(b.ingestionStatus))) {
                this.stopPolling();
              }
            },
          });
      }, 4000);
    } else if (!hasProcessing) {
      this.stopPolling();
    }
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
