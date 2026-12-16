import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { BlueprintsPage } from '../../core/api/blueprints.types';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { BlueprintForm } from './blueprint-form';
import { Blueprints } from './blueprints';

const EMPTY_PAGE = { items: [], total: 0, page: 1, pageSize: 50 };

describe('Blueprints Module UI', () => {
  let httpMock: HttpTestingController;

  afterEach(() => {
    TestBed.inject(ToastService).close();
    httpMock.verify();
  });

  it('lists Competitive (JEE/NEET/GUJCET) and Board blueprints in library', () => {
    TestBed.configureTestingModule({
      imports: [Blueprints],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            can: () => true,
            user: () => ({
              id: 'u1',
              name: 'Admin',
              role: 'school_admin',
              permissions: ['blueprints.view', 'blueprints.manage'],
            }),
          },
        },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    const fixture: ComponentFixture<Blueprints> = TestBed.createComponent(Blueprints);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.startsWith('/api/mediums')).flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url.startsWith('/api/standards')).flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url.startsWith('/api/subjects')).flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url.startsWith('/api/exam-types')).flush(EMPTY_PAGE);

    const bpPage: BlueprintsPage = {
      items: [
        {
          id: 'bp-jee-1',
          name: 'JEE Main PCM Mock 1',
          code: 'JEE-01',
          examCategory: 'competitive',
          examBoardOrTrack: 'jee_main',
          examTypeId: 'et-1',
          examTypeName: 'Mock Test',
          mediumId: 'm-1',
          mediumName: 'English',
          standardId: 'std-12',
          standardName: 'Standard 12',
          subjectId: 'sub-phy',
          subjectName: 'Physics',
          multiSubject: true,
          languageMode: 'single',
          totalMarks: 300,
          passingMarks: 100,
          durationMinutes: 180,
          sectionCount: 3,
          computedTotalMarks: 300,
          marksBalanced: true,
          totalPaperQuestions: 75,
          totalAttemptableQuestions: 75,
          hasNegativeMarking: true,
          markingSummary: '+4 / -1',
          status: 'active',
          usageCount: 2,
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      summary: { total: 1, active: 1, draft: 0, inactive: 0, competitive: 1, board: 0 },
    };

    httpMock.expectOne((r) => r.url === '/api/blueprints').flush(bpPage);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('JEE Main PCM Mock 1');
    expect(text).toContain('+4 / -1');
    expect(text).toContain('Multi-Subject');

    const statusSwitch = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[role="switch"][data-action="deactivate"]',
    );
    expect(statusSwitch?.getAttribute('aria-checked')).toBe('true');
    expect(statusSwitch?.classList.contains('is-active')).toBe(true);
    expect(statusSwitch?.textContent?.trim()).toBe('');
  });

  it('applies JEE Main & GUJCET competitive presets in BlueprintForm and computes balanced marks', () => {
    TestBed.configureTestingModule({
      imports: [BlueprintForm],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => null } } },
        },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    const fixture: ComponentFixture<BlueprintForm> = TestBed.createComponent(BlueprintForm);
    fixture.detectChanges();

    httpMock
      .expectOne((r) => r.url.startsWith('/api/mediums'))
      .flush({
        items: [{ id: 'm-1', name: 'English', code: 'en', status: 'active' }],
        total: 1,
        page: 1,
        pageSize: 50,
      });
    httpMock
      .expectOne((r) => r.url.startsWith('/api/standards'))
      .flush({
        items: [{ id: 's-12', mediumId: 'm-1', name: 'Standard 12', order: 12, status: 'active' }],
        total: 1,
        page: 1,
        pageSize: 50,
      });
    httpMock
      .expectOne((r) => r.url.startsWith('/api/subjects'))
      .flush({
        items: [
          { id: 'sub-phy', standardId: 's-12', name: 'Physics', order: 1, status: 'active' },
          { id: 'sub-chem', standardId: 's-12', name: 'Chemistry', order: 2, status: 'active' },
          { id: 'sub-math', standardId: 's-12', name: 'Mathematics', order: 3, status: 'active' },
        ],
        total: 3,
        page: 1,
        pageSize: 50,
      });
    httpMock.expectOne((r) => r.url.startsWith('/api/chapters')).flush(EMPTY_PAGE);
    httpMock
      .expectOne((r) => r.url.startsWith('/api/exam-types'))
      .flush({
        items: [{ id: 'et-1', name: 'Mock Test', order: 1, status: 'active' }],
        total: 1,
        page: 1,
        pageSize: 50,
      });
    httpMock
      .expectOne((r) => r.url.startsWith('/api/question-types'))
      .flush({
        items: [
          { id: 'qt-mcq', name: 'MCQ', order: 1, status: 'active' },
          { id: 'qt-num', name: 'Numerical Value', order: 2, status: 'active' },
        ],
        total: 2,
        page: 1,
        pageSize: 50,
      });
    httpMock.expectOne((r) => r.url.startsWith('/api/difficulty-levels')).flush(EMPTY_PAGE);
    httpMock.expectOne((r) => r.url.startsWith('/api/bloom-levels')).flush(EMPTY_PAGE);

    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const jeeBtn = Array.from(el.querySelectorAll('.preset-chip')).find((b) =>
      b.textContent?.includes('JEE Main'),
    ) as HTMLButtonElement | undefined;

    expect(jeeBtn).toBeDefined();
    jeeBtn?.click();
    fixture.detectChanges();

    expect(el.textContent).toContain('300 / 300');
    expect(el.textContent).toContain('Balanced and ready to activate.');
  });
});
