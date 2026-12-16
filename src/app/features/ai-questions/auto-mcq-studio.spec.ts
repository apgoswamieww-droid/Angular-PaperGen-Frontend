import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { AutoMcqRunLogRecord, AutoMcqStatusResponse } from '../../core/api/auto-mcq.types';
import { ToastService } from '../../shared/toast/toast.service';
import { AutoMcqStudio } from './auto-mcq-studio';

const EMPTY_PAGE = { items: [], total: 0, page: 1, pageSize: 50 };

const INITIAL_STATUS: AutoMcqStatusResponse = {
  config: {
    id: 'cfg1',
    enabled: false,
    questionsPerRun: 10,
    intervalMinutes: 60,
    dailyCap: 120,
    defaultStatus: 'inactive',
    mediumIds: [],
    standardIds: [],
    subjectIds: [],
    difficultyWeights: [],
    bloomWeights: [],
    customInstructions: '',
    lastRunAt: null,
    lastSuccessAt: null,
    nextEligibleAt: null,
    cursorIndex: 0,
  },
  schedulerEnabledInEnv: true,
  aiHealth: {
    online: true,
    provider: 'free_llm_router',
    baseUrl: 'http://localhost:3001/v1',
    reason: null,
  },
  readyTextbooksCount: 2,
  matchedChaptersCount: 8,
  todaySavedCount: 0,
};

describe('AutoMcqStudio', () => {
  let fixture: ComponentFixture<AutoMcqStudio>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AutoMcqStudio],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AutoMcqStudio);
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
    httpMock.expectOne('/api/ai-questions/auto/config').flush(INITIAL_STATUS);
    httpMock
      .expectOne((r) => r.url === '/api/ai-questions/auto/runs')
      .flush({ items: [], total: 0, page: 1, pageSize: 10 });
    httpMock.expectOne((r) => r.url === '/api/mediums').flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url === '/api/standards').flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url === '/api/subjects').flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url === '/api/difficulty-levels').flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url === '/api/bloom-levels').flush(EMPTY_PAGE);
    fixture.detectChanges();
  }

  it('displays live AI health, ready textbook count, toggles hourly scheduler and runs 10 MCQs', () => {
    flushInitial();

    expect(element().querySelector('[data-testid="ai-health-state"]')?.textContent).toContain(
      'Connected',
    );
    expect(element().querySelector('[data-testid="ready-books-count"]')?.textContent).toContain(
      '2 book(s)',
    );

    const toggle = element().querySelector<HTMLButtonElement>('button[role="switch"]');
    toggle?.click();
    fixture.detectChanges();

    const putReq = httpMock.expectOne('/api/ai-questions/auto/config');
    expect(putReq.request.method).toBe('PUT');
    expect((putReq.request.body as { enabled: boolean }).enabled).toBe(true);
    putReq.flush({
      ...INITIAL_STATUS,
      config: { ...INITIAL_STATUS.config, enabled: true },
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-testid="scheduler-state"]')?.textContent).toContain(
      'Enabled · Every 60m',
    );

    element().querySelector<HTMLButtonElement>('[data-testid="run-now-btn"]')?.click();
    const runReq = httpMock.expectOne('/api/ai-questions/auto/run-now');
    expect(runReq.request.method).toBe('POST');

    const logItem: AutoMcqRunLogRecord = {
      id: 'run1',
      startedAt: '2026-12-03T06:00:00.000Z',
      finishedAt: '2026-12-03T06:00:10.000Z',
      trigger: 'manual',
      status: 'completed',
      aiProvider: 'free_llm_router',
      aiModel: 'mock-llm',
      requestedCount: 10,
      generatedCount: 10,
      duplicateSkippedCount: 0,
      savedCount: 10,
      itemsBreakdown: [],
      errorMessage: '',
    };
    runReq.flush(logItem);
    httpMock.expectOne('/api/ai-questions/auto/config').flush({
      ...INITIAL_STATUS,
      todaySavedCount: 10,
      config: { ...INITIAL_STATUS.config, enabled: true },
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-testid="today-saved-count"]')?.textContent).toContain(
      '10 / 120',
    );
  });
});
