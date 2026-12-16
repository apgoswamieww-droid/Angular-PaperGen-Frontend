import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { AiGenerationBatchRecord } from '../../core/api/ai-questions.types';
import { ToastService } from '../../shared/toast/toast.service';
import { AiQuestionStudio } from './ai-question-studio';

function masterPage<T>(items: T[]) {
  return { items, total: items.length, page: 1, pageSize: 50 };
}

const MEDIUMS = [
  {
    id: 'med1',
    name: 'English',
    code: 'en',
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'med2',
    name: 'Gujarati',
    code: 'gu',
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const STANDARDS = [
  {
    id: 's1',
    name: 'Standard 11',
    mediumId: 'med1',
    mediumName: 'English',
    order: 11,
    equivalenceKey: 'std-11',
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const SUBJECTS = [
  {
    id: 'sub1',
    name: 'Physics',
    standardId: 's1',
    standardName: 'Standard 11',
    mediumId: 'med1',
    mediumName: 'English',
    order: 1,
    equivalenceKey: 'std-11-sub-1',
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const CHAPTERS = [
  {
    id: 'ch1',
    name: 'Laws of Motion',
    subjectId: 'sub1',
    subjectName: 'Physics',
    standardId: 's1',
    standardName: 'Standard 11',
    mediumId: 'med1',
    mediumName: 'English',
    referenceType: 'ncert',
    order: 1,
    equivalenceKey: 'std-11-sub-1-ch-1',
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'ch2',
    name: 'ગતિના નિયમો',
    subjectId: 'sub2',
    subjectName: 'ભૌતિક વિજ્ઞાન',
    standardId: 's2',
    standardName: 'ધોરણ ૧૧',
    mediumId: 'med2',
    mediumName: 'Gujarati',
    referenceType: 'ncert',
    order: 1,
    equivalenceKey: 'std-11-sub-1-ch-1',
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const QUESTION_TYPES = [
  {
    id: 'qt1',
    name: 'MCQ',
    order: 1,
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const DIFFICULTIES = [
  {
    id: 'dl1',
    name: 'Medium',
    order: 2,
    status: 'active',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
  },
];

const SAMPLE_BATCH: AiGenerationBatchRecord = {
  id: 'batch1',
  title: 'Standard 11 Physics — Laws of Motion (MCQ × 5)',
  mode: 'syllabus',
  language: 'en',
  includeBilingual: true,
  chapterId: 'ch1',
  chapterName: 'Laws of Motion',
  subjectName: 'Physics',
  standardName: 'Standard 11',
  mediumName: 'English',
  topicId: null,
  topicName: null,
  targetChapterId: 'ch2',
  targetChapterName: 'ગતિના નિયમો',
  targetTopicId: null,
  targetTopicName: null,
  questionTypeId: 'qt1',
  questionTypeName: 'MCQ',
  difficultyLevelId: 'dl1',
  difficultyLevelName: 'Medium',
  bloomLevelId: null,
  bloomLevelName: null,
  count: 5,
  generatedCount: 5,
  savedCount: 0,
  customPrompt: '',
  contextText: '',
  sourceQuestionId: null,
  provider: 'free_llm_router',
  model: 'auto',
  durationMs: 1200,
  createdAt: '2026-11-27T10:00:00.000Z',
  items: Array.from({ length: 5 }, (_, idx) => ({
    draftId: `d-${idx + 1}`,
    text: `Force question ${idx + 1}: Calculate $F = ma$`,
    options: [
      { key: 'A', text: '10 N', isCorrect: true },
      { key: 'B', text: '20 N', isCorrect: false },
      { key: 'C', text: '30 N', isCorrect: false },
      { key: 'D', text: '40 N', isCorrect: false },
    ],
    answer: '10 N',
    explanation: 'Using $F = ma$.',
    tags: ['force'],
    duplicateWarning: idx === 0 ? 'Very similar to an existing question in this chapter' : null,
    translated: {
      text: `બળ પ્રશ્ન ${idx + 1}: $F = ma$ ગણો`,
      options: [
        { key: 'A', text: '10 N', isCorrect: true },
        { key: 'B', text: '20 N', isCorrect: false },
        { key: 'C', text: '30 N', isCorrect: false },
        { key: 'D', text: '40 N', isCorrect: false },
      ],
      answer: '10 N',
      explanation: '$F = ma$ નો ઉપયોગ કરો.',
      provider: 'free_llm_router',
      model: 'auto',
    },
    status: 'pending',
    savedQuestionId: null,
    savedSecondaryQuestionId: null,
  })),
};

describe('AiQuestionStudio', () => {
  let fixture: ComponentFixture<AiQuestionStudio>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiQuestionStudio],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: () => null,
              },
            },
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    TestBed.inject(ToastService).close();
    httpMock.verify();
  });

  function createStudio(): void {
    fixture = TestBed.createComponent(AiQuestionStudio);
    fixture.detectChanges();
  }

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function flushInitialLoad(): void {
    httpMock.expectOne((r) => r.url === '/api/mediums').flush(masterPage(MEDIUMS));
    httpMock.expectOne((r) => r.url === '/api/standards').flush(masterPage(STANDARDS));
    httpMock.expectOne((r) => r.url === '/api/subjects').flush(masterPage(SUBJECTS));
    httpMock.expectOne((r) => r.url === '/api/chapters').flush(masterPage(CHAPTERS));
    httpMock.expectOne((r) => r.url === '/api/question-types').flush(masterPage(QUESTION_TYPES));
    httpMock.expectOne((r) => r.url === '/api/difficulty-levels').flush(masterPage(DIFFICULTIES));
    httpMock.expectOne((r) => r.url === '/api/bloom-levels').flush(masterPage([]));
    httpMock.expectOne((r) => r.url === '/api/topics').flush(masterPage([]));
    httpMock
      .expectOne((r) => r.url === '/api/ai-questions/batches')
      .flush({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
      });
    httpMock.expectOne('/api/ai-questions/question-counts').flush({
      total: 14,
      byMedium: { med1: 14 },
      byStandard: { s1: 14 },
      bySubject: { sub1: 14 },
      byChapter: { ch1: 14 },
      byTopic: {},
      byQuestionType: { qt1: 14 },
      byDifficulty: { dl1: 14 },
      byBloom: {},
      buckets: [
        {
          mediumId: 'med1',
          standardId: 's1',
          subjectId: 'sub1',
          chapterId: 'ch1',
          topicId: null,
          questionTypeId: 'qt1',
          difficultyLevelId: 'dl1',
          bloomLevelId: null,
          count: 14,
        },
      ],
    });
    fixture.detectChanges();
  }

  it('loads masters, generates bilingual drafts, and saves them as inactive by default', () => {
    createStudio();
    flushInitialLoad();

    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-medium-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('English (14)');
    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-standard-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('Standard 11 (14)');
    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-subject-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('Physics (14)');
    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-chapter-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('Laws of Motion (14)');
    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-question-type-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('MCQ (14)');
    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-difficulty-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('Medium (14)');
    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-bloom-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('Any Bloom level (14)');

    expect(element().querySelector('[data-testid="ai-count-badge"]')?.textContent?.trim()).toBe(
      '5',
    );
    expect(element().querySelector<HTMLSelectElement>('[data-testid="ai-save-status"]')).toBeNull();

    const bilingualToggle = element().querySelector<HTMLInputElement>(
      '[data-testid="ai-bilingual-toggle"]',
    );

    if (!bilingualToggle) {
      throw new Error('Bilingual toggle missing');
    }

    bilingualToggle.checked = true;
    bilingualToggle.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpMock
      .expectOne((r) => r.url === '/api/questions/map-target')
      .flush({
        targetLanguage: 'gu',
        mediumId: 'med2',
        mediumName: 'Gujarati',
        standardId: 's2',
        standardName: 'ધોરણ ૧૧',
        subjectId: 'sub2',
        subjectName: 'ભૌતિક વિજ્ઞાન',
        chapterId: 'ch2',
        chapterName: 'ગતિના નિયમો',
        topicId: null,
        topicName: null,
        matchedBy: 'equivalenceKey',
      });
    httpMock
      .expectOne((r) => r.url === '/api/topics' && r.params.get('chapterId') === 'ch2')
      .flush(masterPage([]));
    fixture.detectChanges();

    const submit = element().querySelector<HTMLButtonElement>('[data-testid="ai-generate-submit"]');

    submit?.click();
    fixture.detectChanges();

    const genReq = httpMock.expectOne('/api/ai-questions/generate');

    expect(genReq.request.method).toBe('POST');
    expect(genReq.request.body).toMatchObject({
      mode: 'syllabus',
      chapterId: 'ch1',
      questionTypeId: 'qt1',
      difficultyLevelId: 'dl1',
      count: 5,
      includeBilingual: true,
      targetChapterId: 'ch2',
    });
    genReq.flush(SAMPLE_BATCH);

    httpMock
      .expectOne((r) => r.url === '/api/ai-questions/batches')
      .flush({
        items: [SAMPLE_BATCH],
        total: 1,
        page: 1,
        pageSize: 20,
      });
    fixture.detectChanges();

    expect(element().querySelectorAll('.draft-card')).toHaveLength(5);
    expect(
      element().querySelector<HTMLSelectElement>('[data-testid="ai-save-status"]')?.value,
    ).toBe('inactive');

    const saveBtn = element().querySelector<HTMLButtonElement>(
      '[data-testid="save-selected-drafts"]',
    );

    saveBtn?.click();
    fixture.detectChanges();

    const saveReq = httpMock.expectOne('/api/ai-questions/batches/batch1/save');

    expect(saveReq.request.method).toBe('POST');
    expect(saveReq.request.body).toMatchObject({
      status: 'inactive',
      includeBilingual: true,
      targetChapterId: 'ch2',
    });
    expect(saveReq.request.body.items).toHaveLength(5);

    saveReq.flush({
      savedCount: 5,
      defaultStatus: 'inactive',
      savedQuestions: [],
      batch: {
        ...SAMPLE_BATCH,
        savedCount: 5,
        items: SAMPLE_BATCH.items.map((item, i) => ({
          ...item,
          status: 'saved',
          savedQuestionId: `q-${i + 1}`,
        })),
      },
    });
    httpMock
      .expectOne((r) => r.url === '/api/ai-questions/batches')
      .flush({
        items: [{ ...SAMPLE_BATCH, savedCount: 5 }],
        total: 1,
        page: 1,
        pageSize: 20,
      });
    httpMock.expectOne('/api/ai-questions/question-counts').flush({
      total: 19,
      byMedium: { med1: 19 },
      byStandard: { s1: 19 },
      bySubject: { sub1: 19 },
      byChapter: { ch1: 19 },
      byTopic: {},
      byQuestionType: { qt1: 19 },
      byDifficulty: { dl1: 19 },
      byBloom: {},
      buckets: [
        {
          mediumId: 'med1',
          standardId: 's1',
          subjectId: 'sub1',
          chapterId: 'ch1',
          topicId: null,
          questionTypeId: 'qt1',
          difficultyLevelId: 'dl1',
          bloomLevelId: null,
          count: 19,
        },
      ],
    });
    fixture.detectChanges();

    expect(element().querySelectorAll('.draft-card.is-saved')).toHaveLength(5);
    expect(
      element()
        .querySelector<HTMLSelectElement>('[data-testid="ai-chapter-select"]')
        ?.options[0]?.textContent?.trim(),
    ).toBe('Laws of Motion (19)');
  });
});
