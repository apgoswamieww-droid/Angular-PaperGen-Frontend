import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { BloomLevelRecord } from '../../core/api/bloom-levels.types';
import type { ChapterRecord } from '../../core/api/chapters.types';
import type { DifficultyLevelRecord } from '../../core/api/difficulty-levels.types';
import type { MediumRecord } from '../../core/api/mediums.types';
import type { QuestionTypeRecord } from '../../core/api/question-types.types';
import type { QuestionListItem, QuestionsPage } from '../../core/api/questions.types';
import type { StandardRecord } from '../../core/api/standards.types';
import type { SubjectRecord } from '../../core/api/subjects.types';
import type { TopicRecord, TopicsPage } from '../../core/api/topics.types';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { Questions } from './questions';

const MEDIUMS: MediumRecord[] = [
  {
    id: 'med1',
    name: 'English',
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const STANDARDS: StandardRecord[] = [
  {
    id: 's1',
    name: 'Standard 1',
    mediumId: 'med1',
    mediumName: 'English',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const SUBJECTS: SubjectRecord[] = [
  {
    id: 'sub1',
    name: 'Mathematics',
    standardId: 's1',
    standardName: 'Standard 1',
    mediumId: 'med1',
    mediumName: 'English',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const CHAPTER_TWO: ChapterRecord = {
  id: 'ch2',
  name: 'Polynomials',
  subjectId: 'sub1',
  subjectName: 'Mathematics',
  standardId: 's1',
  standardName: 'Standard 1',
  mediumId: 'med1',
  mediumName: 'English',
  referenceType: 'ncert',
  order: 2,
  status: 'active',
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
  deletedAt: null,
};

const CHAPTERS: ChapterRecord[] = [
  {
    id: 'ch1',
    name: 'Number System',
    subjectId: 'sub1',
    subjectName: 'Mathematics',
    standardId: 's1',
    standardName: 'Standard 1',
    mediumId: 'med1',
    mediumName: 'English',
    referenceType: 'ncert',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const TOPICS: TopicRecord[] = [
  {
    id: 't1',
    name: 'Whole Numbers',
    chapterId: 'ch1',
    chapterName: 'Number System',
    subjectId: 'sub1',
    subjectName: 'Mathematics',
    standardId: 's1',
    standardName: 'Standard 1',
    mediumId: 'med1',
    mediumName: 'English',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const QUESTION_TYPES: QuestionTypeRecord[] = [
  {
    id: 'qt1',
    name: 'Multiple Choice',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const DIFFICULTIES: DifficultyLevelRecord[] = [
  {
    id: 'd1',
    name: 'Easy',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const BLOOMS: BloomLevelRecord[] = [
  {
    id: 'b1',
    name: 'Remember',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
];

const QUESTIONS: QuestionListItem[] = [
  {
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
    optionCount: 4,
    hasAnswer: true,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'q2',
    text: 'Explain the water cycle.',
    status: 'inactive',
    chapterId: 'ch1',
    chapterName: 'Number System',
    subjectId: 'sub1',
    subjectName: 'Mathematics',
    standardId: 's1',
    standardName: 'Standard 1',
    mediumId: 'med1',
    mediumName: 'English',
    topicId: null,
    topicName: null,
    questionTypeId: 'qt1',
    questionTypeName: 'Multiple Choice',
    difficultyLevelId: 'd1',
    difficultyLevelName: 'Easy',
    bloomLevelId: null,
    bloomLevelName: null,
    optionCount: 0,
    hasAnswer: false,
    createdAt: '2026-10-03T10:00:00.000Z',
    updatedAt: '2026-10-03T10:00:00.000Z',
    deletedAt: null,
  },
];

const PAGE: QuestionsPage = {
  items: QUESTIONS,
  total: 2,
  page: 1,
  pageSize: 10,
  summary: { total: 2, active: 1, inactive: 1, deleted: 0 },
};

const TOPICS_PAGE: TopicsPage = {
  items: TOPICS,
  total: 1,
  page: 1,
  pageSize: 50,
  summary: { active: 1, inactive: 0, deleted: 0 },
};

function masterPage<T extends { status: string }>(items: T[]) {
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: 50,
    summary: {
      active: items.filter((item) => item.status === 'active').length,
      inactive: items.filter((item) => item.status === 'inactive').length,
      deleted: 0,
    },
  };
}

const MASTER_REQUESTS: Array<[string, object]> = [
  ['/api/mediums', masterPage(MEDIUMS)],
  ['/api/question-types', masterPage(QUESTION_TYPES)],
  ['/api/difficulty-levels', masterPage(DIFFICULTIES)],
  ['/api/bloom-levels', masterPage(BLOOMS)],
];

describe('Questions', () => {
  let fixture: ComponentFixture<Questions>;
  let httpMock: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    localStorage.removeItem('pg.questions.columns');

    await TestBed.configureTestingModule({
      imports: [Questions],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(Questions);
  });

  afterEach(() => {
    localStorage.removeItem('pg.questions.columns');
    TestBed.inject(ToastService).close();
    httpMock.verify();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function rows(): HTMLElement[] {
    return Array.from(element().querySelectorAll<HTMLElement>('tbody tr[data-question]'));
  }

  function flushMasters(): void {
    for (const [url, page] of MASTER_REQUESTS) {
      httpMock.expectOne((request) => request.url === url && request.method === 'GET').flush(page);
    }

    fixture.detectChanges();
  }

  function questionsRequest(): ReturnType<HttpTestingController['expectOne']> {
    return httpMock.expectOne(
      (request) => request.url === '/api/questions' && request.method === 'GET',
    );
  }

  function flushQuestions(page: QuestionsPage = PAGE): void {
    questionsRequest().flush(page);
    fixture.detectChanges();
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
    fixture.detectChanges();
  }

  function setSelect(testId: string, value: string): void {
    const select = element().querySelector<HTMLSelectElement>(`[data-testid="${testId}"]`);

    if (select === null) {
      throw new Error(`Select ${testId} not found`);
    }

    select.value = value;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('shows the directory, lineage and summary counts', () => {
    fixture.detectChanges();

    expect(element().textContent).toContain('Loading questions');

    flushMasters();
    flushQuestions();

    expect(rows().length).toBe(2);
    expect(rows()[0].textContent).toContain('What is 2 + 2?');
    expect(rows()[0].textContent).toContain('Whole Numbers');
    expect(rows()[0].textContent).toContain('Answer key ready');
    expect(rows()[1].textContent).toContain('Explain the water cycle.');
    expect(rows()[1].textContent).toContain('No answer key');

    const stats = Array.from(element().querySelectorAll('.stat__value')).map((node) =>
      node.textContent?.trim(),
    );

    expect(stats).toEqual(['2', '1', '1', '0']);
  });

  it('shows management actions only with the manage permission', () => {
    signIn('staff');
    flushMasters();
    flushQuestions();

    expect(element().querySelector('[data-testid="add-question"]')).toBeNull();
    expect(element().querySelector('[data-action="edit"]')).toBeNull();

    signIn('teacher');
    fixture.detectChanges();

    expect(element().querySelector('[data-testid="add-question"]')).not.toBeNull();
    expect(element().querySelector('[data-action="edit"]')).not.toBeNull();
  });

  it('cascades medium, standard, subject, all chapter pages and topic dynamically', () => {
    signIn();
    flushMasters();
    flushQuestions();

    const selectOf = (testId: string): HTMLSelectElement => {
      const node = element().querySelector<HTMLSelectElement>(`[data-testid="${testId}"]`);

      if (node === null) {
        throw new Error(`Select ${testId} not found`);
      }

      return node;
    };

    expect(selectOf('standard-filter').disabled).toBe(true);
    expect(selectOf('subject-filter').disabled).toBe(true);
    expect(selectOf('chapter-filter').disabled).toBe(true);
    expect(selectOf('topic-filter').disabled).toBe(true);
    expect(selectOf('standard-filter').options.length).toBe(1);
    expect(selectOf('subject-filter').options.length).toBe(1);
    expect(selectOf('chapter-filter').options.length).toBe(1);

    setSelect('medium-filter', 'med1');

    const standardsReq = httpMock.expectOne(
      (candidate) =>
        candidate.url === '/api/standards' &&
        candidate.method === 'GET' &&
        candidate.params.get('mediumId') === 'med1',
    );
    let request = questionsRequest();
    expect(request.request.params.get('mediumId')).toBe('med1');
    standardsReq.flush(masterPage(STANDARDS));
    request.flush(PAGE);
    fixture.detectChanges();

    expect(selectOf('standard-filter').disabled).toBe(false);
    expect(selectOf('subject-filter').disabled).toBe(true);
    expect(selectOf('chapter-filter').disabled).toBe(true);

    setSelect('standard-filter', 's1');

    const subjectsReq = httpMock.expectOne(
      (candidate) =>
        candidate.url === '/api/subjects' &&
        candidate.method === 'GET' &&
        candidate.params.get('standardId') === 's1',
    );
    request = questionsRequest();
    expect(request.request.params.get('standardId')).toBe('s1');
    subjectsReq.flush(masterPage(SUBJECTS));
    request.flush(PAGE);
    fixture.detectChanges();

    expect(selectOf('subject-filter').disabled).toBe(false);
    expect(selectOf('chapter-filter').disabled).toBe(true);

    setSelect('subject-filter', 'sub1');

    const chaptersPage1Req = httpMock.expectOne(
      (candidate) =>
        candidate.url === '/api/chapters' &&
        candidate.method === 'GET' &&
        candidate.params.get('subjectId') === 'sub1' &&
        candidate.params.get('page') === '1',
    );
    request = questionsRequest();
    expect(request.request.params.get('subjectId')).toBe('sub1');
    chaptersPage1Req.flush({
      ...masterPage(CHAPTERS),
      total: 51,
      page: 1,
      pageSize: 50,
    });
    const chaptersPage2Req = httpMock.expectOne(
      (candidate) =>
        candidate.url === '/api/chapters' &&
        candidate.method === 'GET' &&
        candidate.params.get('subjectId') === 'sub1' &&
        candidate.params.get('page') === '2',
    );
    chaptersPage2Req.flush({
      ...masterPage([CHAPTER_TWO]),
      total: 51,
      page: 2,
      pageSize: 50,
    });
    request.flush(PAGE);
    fixture.detectChanges();

    const chapterOptions = Array.from(selectOf('chapter-filter').options).map((opt) => opt.value);
    expect(selectOf('chapter-filter').disabled).toBe(false);
    expect(chapterOptions).toEqual(['all', 'ch1', 'ch2']);

    setSelect('chapter-filter', 'ch1');

    const topicsRequest = httpMock.expectOne(
      (candidate) =>
        candidate.url === '/api/topics' &&
        candidate.method === 'GET' &&
        candidate.params.get('chapterId') === 'ch1',
    );

    request = questionsRequest();
    expect(request.request.params.get('chapterId')).toBe('ch1');
    request.flush(PAGE);
    topicsRequest.flush(TOPICS_PAGE);
    fixture.detectChanges();

    expect(selectOf('topic-filter').disabled).toBe(false);

    setSelect('topic-filter', 't1');
    request = questionsRequest();
    expect(request.request.params.get('topicId')).toBe('t1');
    request.flush(PAGE);
    fixture.detectChanges();

    setSelect('medium-filter', 'all');
    request = questionsRequest();
    expect(request.request.params.get('mediumId')).toBeNull();
    request.flush(PAGE);
    fixture.detectChanges();

    expect(selectOf('standard-filter').disabled).toBe(true);
    expect(selectOf('subject-filter').disabled).toBe(true);
    expect(selectOf('chapter-filter').disabled).toBe(true);
    expect(selectOf('topic-filter').disabled).toBe(true);
  });

  it('deactivates a question and reloads the list', () => {
    signIn();
    flushMasters();
    flushQuestions();

    element().querySelector<HTMLButtonElement>('[data-action="deactivate"]')?.click();
    fixture.detectChanges();

    const update = httpMock.expectOne(
      (request) => request.url === '/api/questions/q1' && request.method === 'PATCH',
    );

    expect(update.request.body).toEqual({ status: 'inactive' });
    update.flush({ ...QUESTIONS[0], status: 'inactive' });
    fixture.detectChanges();

    expect(document.body.querySelector('.pg-swal-toast--success')?.textContent).toContain(
      'Question deactivated.',
    );

    flushQuestions({
      ...PAGE,
      items: [{ ...QUESTIONS[0], status: 'inactive' }, QUESTIONS[1]],
      summary: { total: 2, active: 0, inactive: 2, deleted: 0 },
    });
  });

  it('shows a top-right error toast when an action fails', () => {
    signIn();
    flushMasters();
    flushQuestions();

    element().querySelector<HTMLButtonElement>('[data-action="deactivate"]')?.click();
    fixture.detectChanges();

    const update = httpMock.expectOne(
      (request) => request.url === '/api/questions/q1' && request.method === 'PATCH',
    );
    update.flush({ message: 'Unable to update question.' }, { status: 400, statusText: 'Bad' });
    fixture.detectChanges();

    const errorToast = document.body.querySelector('.pg-swal-toast--error');
    expect(errorToast).not.toBeNull();
    expect(errorToast?.textContent).toContain('Unable to update question.');
  });

  it('asks for confirmation before deleting and restores a deleted question', () => {
    signIn();
    flushMasters();
    flushQuestions();

    element().querySelector<HTMLButtonElement>('[data-action="delete"]')?.click();
    fixture.detectChanges();

    expect(element().textContent).toContain('Delete this question?');

    element().querySelector<HTMLButtonElement>('[data-action="confirm-delete"]')?.click();
    fixture.detectChanges();

    httpMock
      .expectOne((request) => request.url === '/api/questions/q1' && request.method === 'DELETE')
      .flush({});

    flushQuestions({
      ...PAGE,
      items: [{ ...QUESTIONS[0], deletedAt: '2026-10-04T10:00:00.000Z' }],
      total: 1,
      summary: { total: 1, active: 0, inactive: 0, deleted: 1 },
    });

    expect(document.body.querySelector('.pg-swal-toast--success')?.textContent).toContain(
      'Question deleted.',
    );
    expect(element().querySelector('[data-action="restore"]')).not.toBeNull();

    element().querySelector<HTMLButtonElement>('[data-action="restore"]')?.click();
    fixture.detectChanges();

    httpMock
      .expectOne(
        (request) => request.url === '/api/questions/q1/restore' && request.method === 'POST',
      )
      .flush({ ...QUESTIONS[0] });

    flushQuestions();

    expect(document.body.querySelector('.pg-swal-toast--success')?.textContent).toContain(
      'Question restored.',
    );
  });

  it('toggles column visibility, keeps Question required, and persists selection', () => {
    signIn();
    flushMasters();
    flushQuestions();

    const visibleHeaders = (): Array<string | null> =>
      Array.from(element().querySelectorAll('thead th[data-column]')).map((th) =>
        th.getAttribute('data-column'),
      );

    expect(visibleHeaders()).toEqual([
      'question',
      'location',
      'type',
      'difficulty',
      'status',
      'actions',
    ]);
    expect(element().querySelector('[data-testid="columns-toggle"]')?.textContent).toContain('6/7');

    element().querySelector<HTMLButtonElement>('[data-testid="columns-toggle"]')?.click();
    fixture.detectChanges();

    const menu = element().querySelector('[data-testid="columns-menu"]');
    expect(menu).not.toBeNull();

    const questionToggle = element().querySelector<HTMLInputElement>(
      '[data-column-toggle="question"]',
    );
    expect(questionToggle?.checked).toBe(true);
    expect(questionToggle?.disabled).toBe(true);

    const toggleCheckbox = (column: string, checked: boolean): void => {
      const checkbox = element().querySelector<HTMLInputElement>(
        `[data-column-toggle="${column}"]`,
      );

      if (checkbox === null) {
        throw new Error(`Column toggle ${column} not found`);
      }

      checkbox.checked = checked;
      checkbox.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    toggleCheckbox('location', false);
    toggleCheckbox('updatedAt', true);

    expect(visibleHeaders()).toEqual([
      'question',
      'type',
      'difficulty',
      'status',
      'updatedAt',
      'actions',
    ]);
    expect(rows()[0].querySelector('td[data-column="location"]')).toBeNull();
    expect(rows()[0].querySelector('td[data-column="updatedAt"]')).not.toBeNull();

    const saved = JSON.parse(localStorage.getItem('pg.questions.columns') ?? '[]') as string[];
    expect(saved).toContain('updatedAt');
    expect(saved).not.toContain('location');

    element().querySelector<HTMLButtonElement>('[data-testid="columns-show-all"]')?.click();
    fixture.detectChanges();
    expect(visibleHeaders()).toEqual([
      'question',
      'location',
      'type',
      'difficulty',
      'status',
      'updatedAt',
      'actions',
    ]);
    expect(element().querySelector('[data-testid="columns-toggle"]')?.textContent).toContain('7/7');

    element().querySelector<HTMLButtonElement>('[data-testid="columns-reset"]')?.click();
    fixture.detectChanges();
    expect(visibleHeaders()).toEqual([
      'question',
      'location',
      'type',
      'difficulty',
      'status',
      'actions',
    ]);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(element().querySelector('[data-testid="columns-menu"]')).toBeNull();
  });

  it('restores saved columns from localStorage and ignores invalid values', () => {
    flushMasters();
    flushQuestions();

    localStorage.setItem('pg.questions.columns', JSON.stringify(['status', 'bogus']));

    const freshFixture = TestBed.createComponent(Questions);
    const freshElement = freshFixture.nativeElement as HTMLElement;
    freshFixture.detectChanges();

    for (const [url, page] of MASTER_REQUESTS) {
      httpMock.expectOne((request) => request.url === url && request.method === 'GET').flush(page);
    }
    httpMock
      .expectOne((request) => request.url === '/api/questions' && request.method === 'GET')
      .flush(PAGE);
    freshFixture.detectChanges();

    const headers = Array.from(freshElement.querySelectorAll('thead th[data-column]')).map((th) =>
      th.getAttribute('data-column'),
    );
    expect(headers).toEqual(['question', 'status']);

    freshFixture.destroy();
  });

  it('expands a child row to show extra question details and caches fetched record', () => {
    signIn();
    flushMasters();
    flushQuestions();

    const expandButtons = element().querySelectorAll<HTMLButtonElement>(
      '[data-action="toggle-details"]',
    );
    expect(expandButtons.length).toBe(2);
    expect(element().querySelector('[data-child-for="q1"]')).toBeNull();

    expandButtons[0].click();
    fixture.detectChanges();

    const childRow = element().querySelector<HTMLElement>('[data-child-for="q1"]');
    expect(childRow).not.toBeNull();
    expect(childRow?.textContent).toContain('Loading options, answer key and notes');

    const childCell = childRow?.querySelector<HTMLTableCellElement>('.child-row__cell');
    expect(childCell?.getAttribute('colspan')).toBe('7');

    httpMock
      .expectOne((request) => request.url === '/api/questions/q1' && request.method === 'GET')
      .flush({
        ...QUESTIONS[0],
        options: [
          { key: 'A', text: '3', isCorrect: false },
          { key: 'B', text: '4', isCorrect: true },
        ],
        answer: '4',
        explanation: 'Two plus two equals four.',
        source: 'Number workbook',
        tags: ['Algebra'],
        createdBy: 'u1',
        createdByName: 'Asha Deshmukh',
        updatedBy: 'u2',
        updatedByName: 'Chetan Joshi',
      });
    fixture.detectChanges();

    expect(childRow?.textContent).toContain('Two plus two equals four.');
    expect(childRow?.textContent).toContain('Number workbook');
    expect(childRow?.textContent).toContain('Algebra');
    expect(childRow?.textContent).toContain('Asha Deshmukh');
    expect(childRow?.textContent).toContain('Correct');

    // Collapsing hides the child row, and re-expanding uses the cached detail without refetching.
    expandButtons[0].click();
    fixture.detectChanges();
    expect(element().querySelector('[data-child-for="q1"]')).toBeNull();

    expandButtons[0].click();
    fixture.detectChanges();
    expect(element().querySelector('[data-child-for="q1"]')?.textContent).toContain(
      'Two plus two equals four.',
    );
  });

  it('renders distinct color icon-only action buttons and clickable status badges with tooltips', () => {
    signIn();
    flushMasters();
    flushQuestions();

    const firstRow = rows()[0];
    const actionsCell = firstRow.querySelector<HTMLElement>('td[data-column="actions"]');
    const statusCell = firstRow.querySelector<HTMLElement>('td[data-column="status"]');

    const viewBtn = actionsCell?.querySelector<HTMLAnchorElement>('[data-action="view"]');
    const editBtn = actionsCell?.querySelector<HTMLAnchorElement>('[data-action="edit"]');
    const deleteBtn = actionsCell?.querySelector<HTMLButtonElement>('[data-action="delete"]');

    expect(viewBtn?.textContent?.trim()).toBe('');
    expect(viewBtn?.classList.contains('pg-icon-btn--view')).toBe(true);
    expect(viewBtn?.getAttribute('aria-label')).toBe('View question');

    expect(editBtn?.textContent?.trim()).toBe('');
    expect(editBtn?.classList.contains('pg-icon-btn--edit')).toBe(true);
    expect(editBtn?.getAttribute('aria-label')).toBe('Edit question');

    expect(deleteBtn?.textContent?.trim()).toBe('');
    expect(deleteBtn?.classList.contains('pg-icon-btn--delete')).toBe(true);

    // No separate activate/deactivate button inside Actions
    expect(actionsCell?.querySelector('[data-action="deactivate"]')).toBeNull();
    expect(actionsCell?.querySelector('[data-action="activate"]')).toBeNull();

    // Status column renders an accessible toggle switch without text label
    const statusBtn = statusCell?.querySelector<HTMLButtonElement>(
      'button[data-action="deactivate"]',
    );
    expect(statusBtn?.getAttribute('role')).toBe('switch');
    expect(statusBtn?.getAttribute('aria-checked')).toBe('true');
    expect(statusBtn?.classList.contains('is-active')).toBe(true);
    expect(statusBtn?.textContent?.trim()).toBe('');
    statusBtn?.dispatchEvent(new Event('mouseenter'));
    expect(document.body.querySelector('.pg-tooltip')?.textContent).toBe('Click to deactivate');
    statusBtn?.dispatchEvent(new Event('mouseleave'));

    // Inactive second row renders unchecked danger-state toggle switch
    const secondRow = rows()[1];
    const activateBadge = secondRow.querySelector<HTMLButtonElement>(
      'td[data-column="status"] button[data-action="activate"]',
    );
    expect(activateBadge?.getAttribute('role')).toBe('switch');
    expect(activateBadge?.getAttribute('aria-checked')).toBe('false');
    expect(activateBadge?.classList.contains('is-inactive')).toBe(true);
    expect(activateBadge?.textContent?.trim()).toBe('');

    // Hovering Edit shows floating tooltip
    editBtn?.dispatchEvent(new Event('mouseenter'));
    expect(document.body.querySelector('.pg-tooltip')?.textContent).toBe('Edit question');
    editBtn?.dispatchEvent(new Event('mouseleave'));

    // Read-only users get static status pill without click action
    signIn('staff');
    fixture.detectChanges();
    expect(rows()[0].querySelector('td[data-column="status"] button')).toBeNull();
    expect(rows()[0].querySelector('td[data-column="status"] span.pill')?.textContent?.trim()).toBe(
      'active',
    );
  });

  it('filters by language/translationState, displays language chips, and bulk-translates selected rows', () => {
    signIn();
    flushMasters();
    flushQuestions();

    // First row has no linked translation so it renders "+ GU" action chip
    expect(rows()[0].querySelector('[data-testid="add-translation-q1"]')?.textContent?.trim()).toBe(
      '+ GU',
    );

    const langSelect = element().querySelector<HTMLSelectElement>(
      '[data-testid="language-filter"]',
    );

    if (langSelect === null) {
      throw new Error('Language filter not found');
    }

    langSelect.value = 'en';
    langSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const filteredReq = httpMock.expectOne(
      (candidate) => candidate.url === '/api/questions' && candidate.method === 'GET',
    );
    expect(filteredReq.request.params.get('language')).toBe('en');
    filteredReq.flush(PAGE);
    fixture.detectChanges();

    // Select first question and trigger bulk translate
    const checkbox = rows()[0].querySelector<HTMLInputElement>(
      '[data-testid="select-question-q1"]',
    );

    if (checkbox === null) {
      throw new Error('Selection checkbox not found');
    }

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-testid="bulk-translate-gu"]')?.click();

    const bulkReq = httpMock.expectOne('/api/questions/bulk-translate');
    expect(bulkReq.request.method).toBe('POST');
    expect(bulkReq.request.body).toEqual({
      questionIds: ['q1'],
      targetLanguage: 'gu',
      status: 'inactive',
    });
    bulkReq.flush({
      createdCount: 1,
      skippedCount: 0,
      failedCount: 0,
      createdIds: ['q3'],
      errors: [],
    });

    flushQuestions();
    fixture.detectChanges();
  });
});
