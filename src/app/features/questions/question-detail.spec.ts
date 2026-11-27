import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { QuestionRecord } from '../../core/api/questions.types';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { QuestionDetail } from './question-detail';

const QUESTION: QuestionRecord = {
  id: 'q1',
  text: 'What is 2 + 2?',
  status: 'active',
  chapterId: 'ch1',
  chapterName: 'Number System',
  subjectId: 'sub1',
  subjectName: 'Mathematics',
  standardId: 's1',
  standardName: 'Standard 1',
  mediumId: 'med1',
  mediumName: 'English',
  topicId: 't1',
  topicName: 'Whole Numbers',
  questionTypeId: 'qt1',
  questionTypeName: 'Multiple Choice',
  difficultyLevelId: 'd1',
  difficultyLevelName: 'Easy',
  bloomLevelId: 'b1',
  bloomLevelName: 'Remember',
  optionCount: 2,
  hasAnswer: true,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
  deletedAt: null,
  options: [
    { key: 'A', text: '3', isCorrect: false },
    { key: 'B', text: '4', isCorrect: true },
  ],
  answer: '4',
  explanation: 'Two plus two equals four.',
  source: 'Number workbook',
  tags: ['Numbers'],
  createdBy: 'u1',
  createdByName: 'Asha Deshmukh',
  updatedBy: 'u2',
  updatedByName: 'Chetan Joshi',
};

describe('QuestionDetail', () => {
  let fixture: ComponentFixture<QuestionDetail>;
  let httpMock: HttpTestingController;
  let auth: AuthService;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuestionDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'id' ? 'q1' : null),
              },
            },
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    TestBed.inject(ToastService).close();
    httpMock.verify();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function signIn(role = 'teacher'): void {
    auth.restore().subscribe();
    httpMock.expectOne('/api/auth/refresh').flush({
      accessToken: 'token-1',
      user: {
        id: 'u1',
        name: 'Asha Deshmukh',
        email: 'teacher@greenwood.test',
        role,
      },
    });
  }

  function createDetail(): void {
    fixture = TestBed.createComponent(QuestionDetail);
    fixture.detectChanges();
  }

  function flushQuestion(question: QuestionRecord = QUESTION): void {
    httpMock
      .expectOne((request) => request.url === '/api/questions/q1' && request.method === 'GET')
      .flush(question);
    fixture.detectChanges();
  }

  it('renders the prompt, placement, options and answer key', () => {
    signIn();
    createDetail();

    expect(element().textContent).toContain('Loading question');

    flushQuestion();

    expect(element().textContent).toContain('What is 2 + 2?');
    expect(element().textContent).toContain('Number System / Whole Numbers');
    expect(element().textContent).toContain('English');
    expect(element().textContent).toContain('Standard 1');
    expect(element().textContent).toContain('Two plus two equals four.');
    expect(element().textContent).toContain('1 correct');
    expect(element().textContent).toContain('Asha Deshmukh');
    expect(element().querySelector('[data-testid="edit-question"]')).not.toBeNull();
  });

  it('places options and answer key in the main column and metadata in the sidebar', () => {
    signIn();
    createDetail();
    flushQuestion();

    const mainHeadings = Array.from(element().querySelectorAll('.detail-main .detail-card h2')).map(
      (heading) => heading.textContent?.trim(),
    );

    expect(mainHeadings).toEqual(['Options', 'Answer & explanation']);

    const sidebarHeadings = Array.from(
      element().querySelectorAll('.detail-sidebar .detail-card h2'),
    ).map((heading) => heading.textContent?.trim());

    expect(sidebarHeadings).toEqual(['Classification', 'Record', 'Audit trail']);

    const correctOption = element().querySelector('.option-item.is-correct');

    expect(correctOption?.textContent).toContain('4');
    expect(correctOption?.textContent).toContain('Correct answer');

    const audit = element().querySelector('[data-testid="question-audit"]');
    const created = new Date(QUESTION.createdAt).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const updated = new Date(QUESTION.updatedAt).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    expect(audit?.textContent).toContain('Created by');
    expect(audit?.textContent).toContain('Asha Deshmukh');
    expect(audit?.textContent).toContain('Created at');
    expect(audit?.textContent).toContain(created);
    expect(audit?.textContent).toContain('Updated by');
    expect(audit?.textContent).toContain('Chetan Joshi');
    expect(audit?.textContent).toContain('Updated at');
    expect(audit?.textContent).toContain(updated);
  });

  it('hides management actions for read-only roles', () => {
    signIn('staff');
    createDetail();
    flushQuestion();

    expect(element().querySelector('[data-testid="edit-question"]')).toBeNull();
    expect(element().querySelector('[data-testid="delete-question"]')).toBeNull();
  });

  it('deactivates the question', () => {
    signIn();
    createDetail();
    flushQuestion();

    element().querySelector<HTMLButtonElement>('[data-testid="toggle-status"]')?.click();
    fixture.detectChanges();

    const request = httpMock.expectOne(
      (candidate) => candidate.url === '/api/questions/q1' && candidate.method === 'PATCH',
    );

    expect(request.request.body).toEqual({ status: 'inactive' });
    request.flush({ ...QUESTION, status: 'inactive' });
    fixture.detectChanges();

    expect(document.body.querySelector('.pg-swal-toast--success')?.textContent).toContain(
      'Question deactivated.',
    );
  });

  it('deletes after confirmation and returns to the list', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    signIn();
    createDetail();
    flushQuestion();

    element().querySelector<HTMLButtonElement>('[data-testid="delete-question"]')?.click();
    fixture.detectChanges();

    expect(element().textContent).toContain('Delete this question?');

    element().querySelector<HTMLButtonElement>('[data-testid="confirm-delete-question"]')?.click();
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url === '/api/questions/q1' && request.method === 'DELETE')
      .flush({});

    expect(navigate).toHaveBeenCalledWith(['/questions'], {
      state: { notice: 'Question deleted.' },
    });
  });

  it('restores a deleted question', () => {
    signIn();
    createDetail();
    flushQuestion({ ...QUESTION, deletedAt: '2026-10-04T10:00:00.000Z' });

    expect(element().textContent).toContain('This question is in the recycle bin.');

    element().querySelector<HTMLButtonElement>('[data-testid="restore-question"]')?.click();
    fixture.detectChanges();

    httpMock
      .expectOne(
        (request) => request.url === '/api/questions/q1/restore' && request.method === 'POST',
      )
      .flush({ ...QUESTION });
    fixture.detectChanges();

    expect(document.body.querySelector('.pg-swal-toast--success')?.textContent).toContain(
      'Question restored.',
    );
  });

  it('left-aligns display-mode LaTeX and MathType equation options', () => {
    signIn();
    createDetail();
    flushQuestion({
      ...QUESTION,
      options: [
        { key: 'A', text: 'Plain option', isCorrect: false },
        { key: 'B', text: '$$\\frac{1}{2}$$', isCorrect: true },
      ],
    });

    const mathHosts = Array.from(
      element().querySelectorAll('.option-item .option-body app-math-content'),
    );

    expect(mathHosts.length).toBe(2);
    expect(mathHosts.every((host) => host.classList.contains('math-content--left'))).toBe(true);
    expect(mathHosts[1].querySelector('.katex-display')).not.toBeNull();
  });

  it('shows Generate Gujarati CTA when single-language and compares side-by-side when linked', () => {
    signIn('school_admin');
    createDetail();
    flushQuestion({
      ...QUESTION,
      language: 'en',
      linkedTranslations: [],
    });

    expect(
      element().querySelector('[data-testid="generate-translation-btn"]')?.textContent?.trim(),
    ).toContain('Generate Gujarati');

    createDetail();
    flushQuestion({
      ...QUESTION,
      language: 'en',
      translationGroupId: 'grp1',
      linkedTranslations: [
        {
          id: 'q-gu',
          language: 'gu',
          mediumId: 'med2',
          mediumName: 'Gujarati',
          chapterName: 'સંખ્યા પદ્ધતિ',
          status: 'inactive',
          translationStatus: 'ai_draft',
        },
      ],
    });

    element().querySelector<HTMLButtonElement>('[data-testid="compare-bilingual-btn"]')?.click();
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url === '/api/questions/q-gu' && request.method === 'GET')
      .flush({
        ...QUESTION,
        id: 'q-gu',
        language: 'gu',
        mediumId: 'med2',
        mediumName: 'Gujarati',
        text: '૨ + ૨ કેટલા થાય?',
        options: [
          { key: 'A', text: '૩', isCorrect: false },
          { key: 'B', text: '૪', isCorrect: true },
        ],
      });
    fixture.detectChanges();

    const compareCard = element().querySelector('[data-testid="bilingual-compare-card"]');
    expect(compareCard?.textContent).toContain('What is 2 + 2?');
    expect(compareCard?.textContent).toContain('૨ + ૨ કેટલા થાય?');
  });
});
