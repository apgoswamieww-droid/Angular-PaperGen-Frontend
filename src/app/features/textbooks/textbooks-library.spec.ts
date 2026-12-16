import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { TextbooksPage, TextbookSummary } from '../../core/api/textbooks.types';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { TextbooksLibrary } from './textbooks-library';

const SAMPLE_BOOK: TextbookSummary = {
  id: 'book-1',
  scope: 'platform',
  tenantId: null,
  tenantName: null,
  title: 'NCERT Physics Std 11',
  board: 'ncert',
  language: 'en',
  materialType: 'textbook',
  standardOrder: 11,
  subjectName: 'Physics',
  subjectKey: 'std-11-physics',
  editionYear: '2026',
  fileName: 'physics-11.pdf',
  fileSizeBytes: 2048000,
  storageDriver: 'local',
  storageBucket: '',
  totalPages: 120,
  processedPages: 120,
  ocrPagesCount: 0,
  chunkCount: 45,
  ingestionStatus: 'ready',
  ingestionProgress: 100,
  errorMessage: '',
  chaptersMap: [
    {
      chapterOrder: 1,
      title: 'Laws of Motion',
      equivalenceKey: 'std-11-sub-1-ch-1',
      startPage: 1,
      endPage: 20,
      chunkCount: 15,
    },
  ],
  createdAt: '2026-11-27T10:00:00.000Z',
  updatedAt: '2026-11-27T10:05:00.000Z',
};

describe('TextbooksLibrary', () => {
  let fixture: ComponentFixture<TextbooksLibrary>;
  let httpMock: HttpTestingController;
  let portalMode: 'admin' | 'school';

  function setup(portal: 'admin' | 'school', permissions: string[] = []): void {
    portalMode = portal;

    TestBed.configureTestingModule({
      imports: [TextbooksLibrary],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { portal: portalMode },
              queryParamMap: { get: () => null },
            },
          },
        },
        ...(portal === 'school'
          ? [
              {
                provide: AuthService,
                useValue: {
                  can: (perm: string) => permissions.includes(perm),
                  user: () => ({
                    id: 'u1',
                    name: 'User',
                    email: 'u@school.test',
                    role: permissions.includes('masters.manage') ? 'school_admin' : 'teacher',
                    permissions,
                  }),
                },
              },
            ]
          : []),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TextbooksLibrary);
    fixture.detectChanges();
  }

  afterEach(() => {
    TestBed.inject(ToastService).close();
    httpMock.verify();
  });

  it('shows ready books to teachers with AI Generator link and hides upload/storage controls', () => {
    setup('school', ['masters.view', 'questions.manage']);

    const req = httpMock.expectOne((r) => r.url === '/api/textbooks');
    const page: TextbooksPage = {
      items: [SAMPLE_BOOK],
      total: 1,
      page: 1,
      pageSize: 20,
    };

    req.flush(page);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('NCERT Physics Std 11');
    expect(el.querySelector('[data-testid="toggle-upload-btn"]')).toBeNull();
    expect(el.querySelector('[data-testid="toggle-storage-btn"]')).toBeNull();
    expect(el.querySelector('a[href^="/ai-generator"]')).not.toBeNull();
  });

  it('lets school_admin configure Backblaze B2 BYOS storage and upload school custom PDFs', () => {
    setup('school', ['masters.view', 'masters.manage', 'settings.manage', 'questions.manage']);

    httpMock
      .expectOne((r) => r.url === '/api/textbooks')
      .flush({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
      });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('[data-testid="toggle-upload-btn"]')).not.toBeNull();

    const storageBtn = el.querySelector<HTMLButtonElement>('[data-testid="toggle-storage-btn"]');

    storageBtn?.click();
    fixture.detectChanges();

    httpMock.expectOne('/api/textbooks/storage').flush({
      provider: 'platform_default',
      s3ProviderLabel: 'backblaze_b2',
      endpoint: '',
      region: 'auto',
      bucket: '',
      accessKeyIdMasked: '',
      hasSecretKey: false,
      prefix: 'tenants/t1',
      forcePathStyle: true,
      updatedAt: null,
    });
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="storage-settings-panel"]')).not.toBeNull();
  });

  it('loads all platform and school files in super admin portal', () => {
    setup('admin');

    httpMock.expectOne('/api/admin/schools').flush([
      {
        id: 't1',
        name: 'Greenwood High',
        slug: 'greenwood',
      },
    ]);
    httpMock
      .expectOne((r) => r.url === '/api/admin/textbooks')
      .flush({
        items: [
          {
            ...SAMPLE_BOOK,
            id: 'book-school-1',
            scope: 'school',
            tenantId: 't1',
            tenantName: 'Greenwood High',
            storageDriver: 's3',
            storageBucket: 'greenwood-b2-bucket',
          },
        ],
        total: 1,
        page: 1,
        pageSize: 20,
      });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Greenwood High');
    expect(el.textContent).toContain('S3: greenwood-b2-bucket');
  });
});
