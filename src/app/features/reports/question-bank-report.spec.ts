import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { MediumRecord } from '../../core/api/mediums.types';
import type { QuestionBankReportResponse } from '../../core/api/reports.types';
import type { StandardRecord } from '../../core/api/standards.types';
import { ToastService } from '../../shared/toast/toast.service';
import { QuestionBankReport } from './question-bank-report';

const MEDIUMS: MediumRecord[] = [
  {
    id: 'med1',
    name: 'English',
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const STANDARDS: StandardRecord[] = [
  {
    id: 'std1',
    name: 'Std 12',
    mediumId: 'med1',
    mediumName: 'English',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const SAMPLE_REPORT: QuestionBankReportResponse = {
  school: {
    name: 'Sigma Vidyalaya',
    city: 'Rajkot',
    generatedAt: '2026-12-02T10:00:00.000Z',
  },
  filters: {
    mediumId: null,
    mediumName: null,
    standardId: null,
    standardName: null,
    subjectId: null,
    subjectName: null,
    chapterId: null,
    chapterName: null,
    language: null,
    includeEmpty: true,
  },
  summary: {
    total: 40,
    active: 32,
    inactive: 8,
    deleted: 2,
    englishCount: 25,
    gujaratiCount: 15,
    manualCount: 28,
    aiGeneratedCount: 12,
    mediumCount: 2,
    standardCount: 4,
    subjectCount: 6,
    chapterCount: 12,
    emptyChapterCount: 2,
    topicCount: 18,
  },
  byMedium: [
    {
      mediumId: 'med1',
      mediumName: 'English',
      total: 25,
      active: 20,
      inactive: 5,
      englishCount: 25,
      gujaratiCount: 0,
      sharePct: 62.5,
    },
    {
      mediumId: 'med2',
      mediumName: 'Gujarati',
      total: 15,
      active: 12,
      inactive: 3,
      englishCount: 0,
      gujaratiCount: 15,
      sharePct: 37.5,
    },
  ],
  byStandard: [
    {
      standardId: 'std1',
      standardName: 'Std 12',
      mediumId: 'med1',
      mediumName: 'English',
      order: 1,
      total: 25,
      active: 20,
      inactive: 5,
      sharePct: 62.5,
    },
  ],
  bySubject: [
    {
      subjectId: 'sub1',
      subjectName: 'Physics',
      standardId: 'std1',
      standardName: 'Std 12',
      mediumId: 'med1',
      mediumName: 'English',
      order: 1,
      total: 25,
      active: 20,
      inactive: 5,
      chapterCount: 3,
      emptyChapterCount: 0,
      sharePct: 62.5,
    },
  ],
  byChapter: [
    {
      chapterId: 'ch1',
      chapterName: 'Electrostatics',
      referenceType: 'ncert',
      subjectId: 'sub1',
      subjectName: 'Physics',
      standardId: 'std1',
      standardName: 'Std 12',
      mediumId: 'med1',
      mediumName: 'English',
      order: 1,
      total: 25,
      active: 20,
      inactive: 5,
      unassignedTopicCount: 5,
      sharePct: 62.5,
    },
  ],
  byTopic: [
    {
      topicId: 't1',
      topicName: 'Coulomb Law',
      chapterId: 'ch1',
      chapterName: 'Electrostatics',
      subjectId: 'sub1',
      subjectName: 'Physics',
      standardId: 'std1',
      standardName: 'Std 12',
      mediumId: 'med1',
      mediumName: 'English',
      order: 1,
      isUnassigned: false,
      total: 20,
      active: 16,
      inactive: 4,
      sharePct: 50,
    },
    {
      topicId: null,
      topicName: 'General / Unassigned Topic',
      chapterId: 'ch1',
      chapterName: 'Electrostatics',
      subjectId: 'sub1',
      subjectName: 'Physics',
      standardId: 'std1',
      standardName: 'Std 12',
      mediumId: 'med1',
      mediumName: 'English',
      order: 9999,
      isUnassigned: true,
      total: 5,
      active: 4,
      inactive: 1,
      sharePct: 12.5,
    },
  ],
};

describe('QuestionBankReport', () => {
  let fixture: ComponentFixture<QuestionBankReport>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuestionBankReport],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(QuestionBankReport);
  });

  afterEach(() => {
    TestBed.inject(ToastService).close();
    httpMock.verify();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function flushInitial(): void {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url === '/api/mediums' && r.method === 'GET')
      .flush({
        items: MEDIUMS,
        total: 1,
        page: 1,
        pageSize: 50,
        summary: { active: 1, inactive: 0, deleted: 0 },
      });
    httpMock
      .expectOne((r) => r.url === '/api/reports/question-bank' && r.method === 'GET')
      .flush(SAMPLE_REPORT);
    fixture.detectChanges();
  }

  it('renders KPI counts and switches across Medium, Standard, Subject, Chapter and Topic tabs', () => {
    flushInitial();

    expect(element().querySelector('[data-testid="kpi-total"]')?.textContent?.trim()).toBe('40');
    expect(element().querySelector('[data-testid="kpi-active"]')?.textContent?.trim()).toBe('32');
    expect(element().querySelector('[data-testid="kpi-inactive"]')?.textContent?.trim()).toBe('8');
    expect(element().querySelector('[data-testid="section-medium"]')?.textContent).toContain(
      'English',
    );

    element().querySelector<HTMLButtonElement>('[data-testid="tab-topic"]')?.click();
    fixture.detectChanges();

    const topicText = element().querySelector('[data-testid="section-topic"]')?.textContent ?? '';
    expect(topicText).toContain('Coulomb Law');
    expect(topicText).toContain('General / Unassigned Topic');
  });

  it('cascades filters, downloads Excel blob, and triggers PDF print', () => {
    flushInitial();

    const stdSelect = element().querySelector<HTMLSelectElement>(
      '[data-testid="report-standard-filter"]',
    );
    expect(stdSelect?.disabled).toBe(true);

    const medSelect = element().querySelector<HTMLSelectElement>(
      '[data-testid="report-medium-filter"]',
    )!;
    medSelect.value = 'med1';
    medSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpMock
      .expectOne((r) => r.url === '/api/standards' && r.params.get('mediumId') === 'med1')
      .flush({
        items: STANDARDS,
        total: 1,
        page: 1,
        pageSize: 50,
        summary: { active: 1, inactive: 0, deleted: 0 },
      });
    httpMock
      .expectOne(
        (r) => r.url === '/api/reports/question-bank' && r.params.get('mediumId') === 'med1',
      )
      .flush(SAMPLE_REPORT);
    fixture.detectChanges();

    expect(stdSelect?.disabled).toBe(false);

    // Export Excel
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-xlsx');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    element().querySelector<HTMLButtonElement>('[data-testid="export-excel"]')?.click();
    const exportReq = httpMock.expectOne(
      (r) => r.url === '/api/reports/question-bank/export' && r.params.get('format') === 'xlsx',
    );
    exportReq.flush(new Blob(['xlsx-bytes']));
    fixture.detectChanges();

    expect(createUrlSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-xlsx');

    // Export PDF
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    element().querySelector<HTMLButtonElement>('[data-testid="export-pdf"]')?.click();
    expect(printSpy).toHaveBeenCalled();

    createUrlSpy.mockRestore();
    revokeSpy.mockRestore();
    clickSpy.mockRestore();
    printSpy.mockRestore();
  });
});
