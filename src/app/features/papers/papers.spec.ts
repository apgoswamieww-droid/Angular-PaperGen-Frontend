import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../core/api/api-error.interceptor';
import type { GeneratedPaperRecord, PapersPage } from '../../core/api/papers.types';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../shared/toast/toast.service';
import { PaperStudio } from './paper-studio';
import { PapersList } from './papers-list';

describe('Papers Module UI', () => {
  let httpMock: HttpTestingController;

  afterEach(() => {
    TestBed.inject(ToastService).close();
    httpMock.verify();
  });

  it('displays Competitive & Board papers in My Papers list', () => {
    TestBed.configureTestingModule({
      imports: [PapersList],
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
              permissions: ['papers.view', 'papers.manage'],
            }),
          },
        },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    const fixture: ComponentFixture<PapersList> = TestBed.createComponent(PapersList);
    fixture.detectChanges();

    const page: PapersPage = {
      items: [
        {
          id: 'p-1',
          blueprintId: 'bp-1',
          title: 'NEET PCB Grand Mock 01',
          paperCode: 'PG-2026-NEET01',
          examDate: null,
          batchOrShift: 'Morning',
          examCategory: 'competitive',
          examBoardOrTrack: 'neet',
          examTypeName: 'Mock Test',
          mediumName: 'English',
          standardName: 'Standard 12',
          subjectName: 'Physics',
          languageMode: 'single',
          paperLayout: 'two_column',
          totalMarks: 720,
          durationMinutes: 180,
          totalQuestions: 180,
          setCount: 4,
          status: 'finalized',
          finalizedAt: '2026-11-30T10:00:00.000Z',
          createdAt: '2026-11-30T09:00:00.000Z',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      summary: { total: 1, draft: 0, finalized: 1, competitive: 1, board: 0 },
    };

    httpMock.expectOne((r) => r.url === '/api/papers').flush(page);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('NEET PCB Grand Mock 01');
    expect(text).toContain('2-Column Booklet');
    expect(text).toContain('4 Set(s)');
  });

  it('renders 2-column bilingual PaperStudio with Set A/B switcher and Answer Key / OMR tabs', () => {
    TestBed.configureTestingModule({
      imports: [PaperStudio],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'p-1' } } },
        },
        {
          provide: AuthService,
          useValue: {
            can: () => true,
            user: () => ({
              id: 'u1',
              name: 'Admin',
              role: 'school_admin',
              permissions: ['papers.view', 'papers.manage'],
            }),
          },
        },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    const fixture: ComponentFixture<PaperStudio> = TestBed.createComponent(PaperStudio);
    fixture.detectChanges();

    const record: GeneratedPaperRecord = {
      id: 'p-1',
      blueprintId: 'bp-1',
      title: 'GUJCET Physics + Chem Mock',
      paperCode: 'PG-2026-GJC01',
      examDate: null,
      batchOrShift: '',
      examCategory: 'competitive',
      examBoardOrTrack: 'gujcet',
      examTypeId: 'et-1',
      examTypeName: 'Mock',
      mediumId: 'm-1',
      mediumName: 'English',
      standardId: 's-12',
      standardName: 'Standard 12',
      subjectId: 'sub-phy',
      subjectName: 'Physics',
      languageMode: 'bilingual',
      bilingualLayout: 'stacked',
      paperLayout: 'two_column',
      totalMarks: 2,
      passingMarks: 1,
      durationMinutes: 60,
      totalQuestions: 2,
      setCount: 2,
      status: 'draft',
      finalizedAt: null,
      createdAt: '2026-11-30T10:00:00.000Z',
      headerConfig: {
        schoolName: 'Apex Science',
        subtitle: 'GUJCET Test Series',
        showLogo: false,
        watermarkText: 'APEX',
        showExamDate: true,
        showStudentMetaBox: true,
      },
      schoolBranding: {
        name: 'Apex Science',
        logo: '',
        brandColor: '#73113a',
        address: 'Ahmedabad',
        phone: '',
        email: '',
      },
      instructions: ['+1 correct, -0.25 wrong'],
      sections: [
        {
          sectionKey: 'P',
          title: 'Physics',
          instructions: 'All compulsory',
          order: 1,
          subjectName: 'Physics',
          choiceMode: 'all_compulsory',
          items: [
            {
              slotId: 'slot-1',
              questionNumber: 1,
              ruleId: 'r-1',
              questionId: 'q-1',
              secondaryQuestionId: 'q-1-gu',
              questionTypeName: 'MCQ',
              chapterName: 'Current Electricity',
              difficultyName: 'Medium',
              bloomName: 'Apply',
              marks: 1,
              negativeMarks: 0.25,
              partialMarking: false,
              language: 'en',
              text: 'Unit of resistance?',
              options: [
                { key: 'A', text: 'Ohm', isCorrect: true },
                { key: 'B', text: 'Volt', isCorrect: false },
              ],
              answer: 'A',
              explanation: 'R = V/I',
              secondary: {
                questionId: 'q-1-gu',
                language: 'gu',
                text: 'અવરોધનો એકમ?',
                options: [
                  { key: 'A', text: 'ઓહ્મ', isCorrect: true },
                  { key: 'B', text: 'વોલ્ટ', isCorrect: false },
                ],
                answer: 'A',
                explanation: 'R = V/I',
              },
              orAlternative: null,
            },
          ],
        },
      ],
      sets: [
        { setCode: 'A', slotOrder: ['slot-1'], optionOrders: {} },
        { setCode: 'B', slotOrder: ['slot-1'], optionOrders: { 'slot-1': ['B', 'A'] } },
      ],
      assemblyWarnings: [],
      createdBy: 'u1',
      createdByName: 'Admin',
    };

    httpMock.expectOne('/api/papers/p-1').flush(record);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Unit of resistance?');
    expect(el.textContent).toContain('અવરોધનો એકમ?');
    expect(el.querySelector('.q-num')?.textContent?.trim()).toBe('1.');
    expect(el.textContent).not.toContain('[+1 / -0.25]');
    expect(el.querySelectorAll('[data-testid="a4-page"]')).toHaveLength(1);
    expect(el.querySelector('[data-testid="a4-page"] .print-page-frame')).not.toBeNull();
    expect(
      el.querySelector('[data-testid="a4-page"] .questions-body.is-two-column'),
    ).not.toBeNull();

    // Options layout selector: switching to 1 Column sends PATCH and updates attribute
    const layoutSelect = el.querySelector<HTMLSelectElement>(
      '[data-testid="options-layout-select"]',
    );
    expect(layoutSelect).not.toBeNull();
    layoutSelect!.value = 'one_column';
    layoutSelect!.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const oneColReq = httpMock.expectOne('/api/papers/p-1');
    expect(oneColReq.request.method).toBe('PATCH');
    expect(oneColReq.request.body).toEqual({
      slotOptionsLayout: {
        slotId: 'slot-1',
        optionsLayout: 'one_column',
        optionsCustomLayout: null,
      },
    });
    const updatedOneCol: GeneratedPaperRecord = {
      ...record,
      sections: [
        {
          ...record.sections[0]!,
          items: [{ ...record.sections[0]!.items[0]!, optionsLayout: 'one_column' }],
        },
      ],
    };
    oneColReq.flush(updatedOneCol);
    fixture.detectChanges();
    expect(el.querySelector('.opts-grid')?.getAttribute('data-options-layout')).toBe('one_column');

    // Selecting Custom opens customizer, previews live, and persists on Apply
    layoutSelect!.value = 'custom';
    layoutSelect!.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const customBar = el.querySelector('[data-testid="custom-layout-bar"]');
    expect(customBar).not.toBeNull();
    const col4Btn = Array.from(customBar!.querySelectorAll<HTMLButtonElement>('.cl-col-btn')).find(
      (b) => b.textContent?.trim() === '4',
    );
    col4Btn!.click();
    fixture.detectChanges();
    expect(el.querySelector('.opts-grid')?.getAttribute('data-options-layout')).toBe('custom');

    el.querySelector<HTMLButtonElement>('[data-testid="save-custom-layout-btn"]')?.click();
    fixture.detectChanges();

    const customReq = httpMock.expectOne('/api/papers/p-1');
    expect(customReq.request.method).toBe('PATCH');
    expect(customReq.request.body).toEqual({
      slotOptionsLayout: {
        slotId: 'slot-1',
        optionsLayout: 'custom',
        optionsCustomLayout: { columns: 4, columnGap: 12, rowGap: 4 },
      },
    });
    customReq.flush({
      ...record,
      sections: [
        {
          ...record.sections[0]!,
          items: [
            {
              ...record.sections[0]!.items[0]!,
              optionsLayout: 'custom',
              optionsCustomLayout: { columns: 4, columnGap: 12, rowGap: 4 },
            },
          ],
        },
      ],
    });
    fixture.detectChanges();

    // Switch to Answer Key tab -> verify tabular format with no Q prefix and only option key
    const tabs = Array.from(el.querySelectorAll<HTMLButtonElement>('.studio-tabs button'));
    tabs.find((b) => b.textContent?.includes('Answer Key'))?.click();
    fixture.detectChanges();

    const akTable = el.querySelector('[data-testid="answer-key-table"]');
    expect(akTable).not.toBeNull();
    expect(akTable?.querySelector('.ak-num')?.textContent?.trim()).toBe('1');
    expect(akTable?.querySelector('.ak-ans')?.textContent?.trim()).toBe('A');
    expect(akTable?.textContent).not.toContain('Q1');
    expect(akTable?.textContent).not.toContain('Ohm');

    // Switch to OMR tab -> verify 4 corner markers, candidate fields, and 6-digit roll grid
    tabs.find((b) => b.textContent?.includes('OMR Sheet'))?.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('.omr-corner')).toHaveLength(4);
    expect(el.querySelector('.paper-sheet.is-omr-mode')).not.toBeNull();
    expect(el.textContent).toContain('Full Name');
    expect(el.textContent).toContain('Class / Standard');
    expect(el.querySelector('[data-testid="omr-roll-grid"]')).not.toBeNull();

    // Trigger Download PDF -> posts rendered HTML to export-pdf endpoint
    if (typeof URL.createObjectURL !== 'function') {
      Object.defineProperty(URL, 'createObjectURL', {
        value: () => 'blob:mock',
        configurable: true,
      });
    }
    if (typeof URL.revokeObjectURL !== 'function') {
      Object.defineProperty(URL, 'revokeObjectURL', {
        value: () => undefined,
        configurable: true,
      });
    }

    el.querySelector<HTMLButtonElement>('[data-testid="download-pdf-btn"]')?.click();
    fixture.detectChanges();

    const pdfReq = httpMock.expectOne('/api/papers/p-1/export-pdf');
    expect(pdfReq.request.method).toBe('POST');
    expect(pdfReq.request.body.fileName).toBe('PG-2026-GJC01-set-A-omr.pdf');
    expect(pdfReq.request.body.html).toContain('print-page-frame');
    pdfReq.flush(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    fixture.detectChanges();
  });

  it('scales OMR sheet to 6 dense columns for large 180-MCQ exams to stay on one page', () => {
    TestBed.configureTestingModule({
      imports: [PaperStudio],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => 'p-180' } } },
        },
        {
          provide: AuthService,
          useValue: {
            can: () => true,
            user: () => ({
              id: 'u1',
              name: 'Admin',
              role: 'school_admin',
              permissions: ['papers.view', 'papers.manage'],
            }),
          },
        },
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    const fixture: ComponentFixture<PaperStudio> = TestBed.createComponent(PaperStudio);
    fixture.detectChanges();

    const items180 = Array.from({ length: 180 }, (_, idx) => ({
      slotId: `slot-${idx + 1}`,
      questionNumber: idx + 1,
      ruleId: 'r-1',
      questionId: `q-${idx + 1}`,
      secondaryQuestionId: null,
      questionTypeName: 'MCQ',
      chapterName: 'Mechanics',
      difficultyName: 'Medium',
      bloomName: 'Apply',
      marks: 4,
      negativeMarks: 1,
      partialMarking: false,
      language: 'en' as const,
      text: `Question ${idx + 1}`,
      options: [
        { key: 'A', text: '1', isCorrect: true },
        { key: 'B', text: '2', isCorrect: false },
        { key: 'C', text: '3', isCorrect: false },
        { key: 'D', text: '4', isCorrect: false },
      ],
      answer: 'A',
      explanation: '',
      secondary: null,
      orAlternative: null,
    }));

    const largePaper: GeneratedPaperRecord = {
      id: 'p-180',
      blueprintId: 'bp-1',
      title: 'NEET 180 Mock',
      paperCode: 'PG-2026-NEET180',
      examDate: null,
      batchOrShift: '',
      examCategory: 'competitive',
      examBoardOrTrack: 'neet',
      examTypeId: 'et-1',
      examTypeName: 'Mock',
      mediumId: 'm-1',
      mediumName: 'English',
      standardId: 's-12',
      standardName: 'Standard 12',
      subjectId: 'sub-phy',
      subjectName: 'Physics',
      languageMode: 'single',
      bilingualLayout: 'stacked',
      paperLayout: 'two_column',
      totalMarks: 720,
      passingMarks: 180,
      durationMinutes: 180,
      totalQuestions: 180,
      setCount: 1,
      status: 'draft',
      finalizedAt: null,
      createdAt: '2026-11-30T10:00:00.000Z',
      headerConfig: {
        schoolName: 'Apex Science',
        subtitle: 'NEET Mock',
        showLogo: false,
        watermarkText: '',
        showExamDate: false,
        showStudentMetaBox: true,
      },
      schoolBranding: {
        name: 'Apex Science',
        logo: '',
        brandColor: '#73113a',
        address: 'Ahmedabad',
        phone: '',
        email: '',
      },
      instructions: [],
      sections: [
        {
          sectionKey: 'A',
          title: 'Section A',
          instructions: '',
          order: 1,
          subjectName: 'Physics',
          choiceMode: 'all_compulsory',
          items: items180,
        },
      ],
      sets: [{ setCode: 'A', slotOrder: items180.map((i) => i.slotId), optionOrders: {} }],
      assemblyWarnings: [],
      createdBy: 'u1',
      createdByName: 'Admin',
    };

    httpMock.expectOne('/api/papers/p-180').flush(largePaper);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const tabs = Array.from(el.querySelectorAll<HTMLButtonElement>('.studio-tabs button'));
    tabs.find((b) => b.textContent?.includes('OMR Sheet'))?.click();
    fixture.detectChanges();

    const omrSection = el.querySelector<HTMLElement>('[data-testid="omr-sheet"]');
    expect(omrSection).not.toBeNull();
    expect(omrSection?.getAttribute('data-omr-density')).toBe('dense');
    expect(omrSection?.style.getPropertyValue('--omr-cols')).toBe('6');
    expect(el.querySelectorAll('.omr-block')).toHaveLength(6);
    expect(el.querySelectorAll('.omr-row')).toHaveLength(180);
  });
});
