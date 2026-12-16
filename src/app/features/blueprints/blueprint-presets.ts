import type {
  BlueprintChoiceMode,
  BlueprintExamCategory,
  BlueprintExamTrack,
  BlueprintLanguageMode,
} from '../../core/api/blueprints.types';

export interface BlueprintPresetRuleTemplate {
  questionTypeHints: string[];
  questionCount: number;
  attemptCount: number;
  marksPerQuestion: number;
  negativeMarksPerQuestion: number;
  partialMarking: boolean;
  hasInternalOr: boolean;
  notes: string;
}

export interface BlueprintPresetSectionTemplate {
  sectionKey: string;
  title: string;
  subjectHints: string[];
  instructions: string;
  choiceMode: BlueprintChoiceMode;
  rules: BlueprintPresetRuleTemplate[];
}

export interface BlueprintPresetTemplate {
  id: string;
  label: string;
  badge: string;
  examCategory: BlueprintExamCategory;
  examBoardOrTrack: BlueprintExamTrack;
  multiSubject: boolean;
  languageMode: BlueprintLanguageMode;
  totalMarks: number;
  passingMarks: number | null;
  durationMinutes: number;
  description: string;
  instructions: string[];
  sections: BlueprintPresetSectionTemplate[];
}

export const EXAM_TRACK_LABELS: Record<BlueprintExamTrack, string> = {
  jee_main: 'JEE Main',
  jee_advanced: 'JEE Advanced',
  neet: 'NEET UG',
  gujcet: 'GUJCET',
  gseb: 'GSEB Board',
  cbse: 'CBSE Board',
  icse: 'ICSE Board',
  ncert: 'NCERT Pattern',
  custom: 'Custom',
};

export const BLUEPRINT_PRESETS: readonly BlueprintPresetTemplate[] = [
  {
    id: 'jee_main',
    label: 'JEE Main (300M)',
    badge: '+4 / -1 · PCM',
    examCategory: 'competitive',
    examBoardOrTrack: 'jee_main',
    multiSubject: true,
    languageMode: 'single',
    totalMarks: 300,
    passingMarks: 100,
    durationMinutes: 180,
    description: 'NTA JEE Main PCM Pattern: 25 Qs per subject (+4 correct, -1 wrong).',
    instructions: [
      'Each subject contains Section A (20 Single-Choice MCQs) and Section B (5 Numerical Value Questions).',
      '+4 marks for every correct answer, -1 mark for every incorrect answer, 0 for unattempted.',
    ],
    sections: [
      {
        sectionKey: 'P',
        title: 'Part I — Physics',
        subjectHints: ['physics', 'ભૌતિક'],
        instructions: '20 MCQs + 5 Numerical Value questions (+4 / -1).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'single', 'multiple choice'],
            questionCount: 20,
            attemptCount: 20,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Section A: Single-Choice MCQs',
          },
          {
            questionTypeHints: ['numerical', 'integer', 'short', 'very short'],
            questionCount: 5,
            attemptCount: 5,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Section B: Numerical Value',
          },
        ],
      },
      {
        sectionKey: 'C',
        title: 'Part II — Chemistry',
        subjectHints: ['chemistry', 'રસાયણ'],
        instructions: '20 MCQs + 5 Numerical Value questions (+4 / -1).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'single', 'multiple choice'],
            questionCount: 20,
            attemptCount: 20,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Section A: Single-Choice MCQs',
          },
          {
            questionTypeHints: ['numerical', 'integer', 'short', 'very short'],
            questionCount: 5,
            attemptCount: 5,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Section B: Numerical Value',
          },
        ],
      },
      {
        sectionKey: 'M',
        title: 'Part III — Mathematics',
        subjectHints: ['math', 'ગણિત'],
        instructions: '20 MCQs + 5 Numerical Value questions (+4 / -1).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'single', 'multiple choice'],
            questionCount: 20,
            attemptCount: 20,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Section A: Single-Choice MCQs',
          },
          {
            questionTypeHints: ['numerical', 'integer', 'short', 'very short'],
            questionCount: 5,
            attemptCount: 5,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Section B: Numerical Value',
          },
        ],
      },
    ],
  },
  {
    id: 'jee_advanced',
    label: 'JEE Advanced (180M)',
    badge: 'Partial Marking · PCM',
    examCategory: 'competitive',
    examBoardOrTrack: 'jee_advanced',
    multiSubject: true,
    languageMode: 'single',
    totalMarks: 180,
    passingMarks: 60,
    durationMinutes: 180,
    description: 'Single Choice (+3/-1), One-or-More Correct (+4/-2 Partial), Numerical (+4/0).',
    instructions: [
      'Each subject (60 Marks) has Single Choice (+3/-1), Multiple Correct (+4/-2 with partial marking), and Numerical (+4/0).',
    ],
    sections: [
      {
        sectionKey: 'P',
        title: 'Physics (JEE Advanced)',
        subjectHints: ['physics', 'ભૌતિક'],
        instructions: 'Multi-scheme competitive section (60 Marks).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'single'],
            questionCount: 4,
            attemptCount: 4,
            marksPerQuestion: 3,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Single Choice (+3 / -1)',
          },
          {
            questionTypeHints: ['multiple', 'mcq'],
            questionCount: 6,
            attemptCount: 6,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 2,
            partialMarking: true,
            hasInternalOr: false,
            notes: 'One or More Correct (+4 / -2 Partial)',
          },
          {
            questionTypeHints: ['numerical', 'integer', 'short'],
            questionCount: 6,
            attemptCount: 6,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Non-Negative Numerical (+4 / 0)',
          },
        ],
      },
      {
        sectionKey: 'C',
        title: 'Chemistry (JEE Advanced)',
        subjectHints: ['chemistry', 'રસાયણ'],
        instructions: 'Multi-scheme competitive section (60 Marks).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'single'],
            questionCount: 4,
            attemptCount: 4,
            marksPerQuestion: 3,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Single Choice (+3 / -1)',
          },
          {
            questionTypeHints: ['multiple', 'mcq'],
            questionCount: 6,
            attemptCount: 6,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 2,
            partialMarking: true,
            hasInternalOr: false,
            notes: 'One or More Correct (+4 / -2 Partial)',
          },
          {
            questionTypeHints: ['numerical', 'integer', 'short'],
            questionCount: 6,
            attemptCount: 6,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Non-Negative Numerical (+4 / 0)',
          },
        ],
      },
      {
        sectionKey: 'M',
        title: 'Mathematics (JEE Advanced)',
        subjectHints: ['math', 'ગણિત'],
        instructions: 'Multi-scheme competitive section (60 Marks).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'single'],
            questionCount: 4,
            attemptCount: 4,
            marksPerQuestion: 3,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Single Choice (+3 / -1)',
          },
          {
            questionTypeHints: ['multiple', 'mcq'],
            questionCount: 6,
            attemptCount: 6,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 2,
            partialMarking: true,
            hasInternalOr: false,
            notes: 'One or More Correct (+4 / -2 Partial)',
          },
          {
            questionTypeHints: ['numerical', 'integer', 'short'],
            questionCount: 6,
            attemptCount: 6,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Non-Negative Numerical (+4 / 0)',
          },
        ],
      },
    ],
  },
  {
    id: 'neet',
    label: 'NEET UG (720M)',
    badge: '+4 / -1 · PCB',
    examCategory: 'competitive',
    examBoardOrTrack: 'neet',
    multiSubject: true,
    languageMode: 'single',
    totalMarks: 720,
    passingMarks: 280,
    durationMinutes: 180,
    description: '180 Compulsory MCQs across Physics (45), Chemistry (45), and Biology (90).',
    instructions: [
      'Total 180 MCQs carrying 4 marks each (+4 for correct, -1 for wrong answer).',
      'Biology carries 360 marks (90 Qs); Physics & Chemistry carry 180 marks each (45 Qs each).',
    ],
    sections: [
      {
        sectionKey: 'P',
        title: 'Physics (45 MCQs)',
        subjectHints: ['physics', 'ભૌતિક'],
        instructions: 'All 45 questions compulsory (+4 / -1).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq'],
            questionCount: 45,
            attemptCount: 45,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'NEET Physics MCQs',
          },
        ],
      },
      {
        sectionKey: 'C',
        title: 'Chemistry (45 MCQs)',
        subjectHints: ['chemistry', 'રસાયણ'],
        instructions: 'All 45 questions compulsory (+4 / -1).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq'],
            questionCount: 45,
            attemptCount: 45,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'NEET Chemistry MCQs',
          },
        ],
      },
      {
        sectionKey: 'B',
        title: 'Biology — Botany & Zoology (90 MCQs)',
        subjectHints: ['biology', 'botany', 'જીવવિજ્ઞાન'],
        instructions: 'All 90 questions compulsory (+4 / -1).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq'],
            questionCount: 90,
            attemptCount: 90,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 1,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'NEET Biology (Botany + Zoology)',
          },
        ],
      },
    ],
  },
  {
    id: 'gujcet',
    label: 'GUJCET (120M)',
    badge: '+1 / -0.25 · Bilingual',
    examCategory: 'competitive',
    examBoardOrTrack: 'gujcet',
    multiSubject: true,
    languageMode: 'bilingual',
    totalMarks: 120,
    passingMarks: 40,
    durationMinutes: 180,
    description:
      'GSEB GUJCET pattern: 40 MCQs each in Physics, Chemistry, Maths/Biology (+1 / -0.25).',
    instructions: [
      'Each question carries 1 mark; 0.25 marks deducted for every wrong answer.',
      'Bilingual mode ensures both English and Gujarati active versions exist.',
    ],
    sections: [
      {
        sectionKey: 'P',
        title: 'Physics (40 MCQs · 40 Marks)',
        subjectHints: ['physics', 'ભૌતિક'],
        instructions: 'All 40 MCQs compulsory (+1 / -0.25).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq'],
            questionCount: 40,
            attemptCount: 40,
            marksPerQuestion: 1,
            negativeMarksPerQuestion: 0.25,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'GUJCET Physics',
          },
        ],
      },
      {
        sectionKey: 'C',
        title: 'Chemistry (40 MCQs · 40 Marks)',
        subjectHints: ['chemistry', 'રસાયણ'],
        instructions: 'All 40 MCQs compulsory (+1 / -0.25).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq'],
            questionCount: 40,
            attemptCount: 40,
            marksPerQuestion: 1,
            negativeMarksPerQuestion: 0.25,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'GUJCET Chemistry',
          },
        ],
      },
      {
        sectionKey: 'M',
        title: 'Mathematics / Biology (40 MCQs · 40 Marks)',
        subjectHints: ['math', 'biology', 'ગણિત', 'જીવવિજ્ઞાન'],
        instructions: 'All 40 MCQs compulsory (+1 / -0.25).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq'],
            questionCount: 40,
            attemptCount: 40,
            marksPerQuestion: 1,
            negativeMarksPerQuestion: 0.25,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'GUJCET Maths or Biology',
          },
        ],
      },
    ],
  },
  {
    id: 'gseb',
    label: 'GSEB Board (80M)',
    badge: 'Section A-D · Any-N / OR',
    examCategory: 'board',
    examBoardOrTrack: 'gseb',
    multiSubject: false,
    languageMode: 'single',
    totalMarks: 80,
    passingMarks: 27,
    durationMinutes: 180,
    description: 'Gujarat Board annual exam blueprint (No negative marking, Any-N + Internal OR).',
    instructions: [
      'Section A: All compulsory objective questions (1 mark each).',
      'Sections B & C include internal/general choices; Section D has Internal OR options.',
    ],
    sections: [
      {
        sectionKey: 'A',
        title: 'Section A — Objective Questions',
        subjectHints: [],
        instructions: 'Answer all 24 objective questions (1 mark each).',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'objective', 'very short'],
            questionCount: 24,
            attemptCount: 24,
            marksPerQuestion: 1,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'MCQ, Fill in Blanks, True/False, 1-Line',
          },
        ],
      },
      {
        sectionKey: 'B',
        title: 'Section B — Short Answer (2 Marks)',
        subjectHints: [],
        instructions: 'Attempt any 9 out of 13 questions (2 marks each).',
        choiceMode: 'attempt_any_n',
        rules: [
          {
            questionTypeHints: ['short'],
            questionCount: 13,
            attemptCount: 9,
            marksPerQuestion: 2,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Attempt any 9 of 13',
          },
        ],
      },
      {
        sectionKey: 'C',
        title: 'Section C — Descriptive Short (3 Marks)',
        subjectHints: [],
        instructions: 'Attempt any 6 out of 9 questions (3 marks each).',
        choiceMode: 'attempt_any_n',
        rules: [
          {
            questionTypeHints: ['short', 'descriptive'],
            questionCount: 9,
            attemptCount: 6,
            marksPerQuestion: 3,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Attempt any 6 of 9',
          },
        ],
      },
      {
        sectionKey: 'D',
        title: 'Section D — Long Answer (4 Marks · Internal OR)',
        subjectHints: [],
        instructions: 'Attempt 5 questions out of 5 pairs (4 marks each).',
        choiceMode: 'internal_or_pairs',
        rules: [
          {
            questionTypeHints: ['long'],
            questionCount: 5,
            attemptCount: 5,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: true,
            notes: 'Internal OR pairs (pulls 10 Qs from bank)',
          },
        ],
      },
    ],
  },
  {
    id: 'cbse_ncert',
    label: 'CBSE / NCERT (80M)',
    badge: 'Section A-E · OR',
    examCategory: 'board',
    examBoardOrTrack: 'cbse',
    multiSubject: false,
    languageMode: 'single',
    totalMarks: 80,
    passingMarks: 27,
    durationMinutes: 180,
    description: 'CBSE/NCERT 80-mark competency pattern with 1M, 2M, 3M, 5M (OR) & 4M Case Study.',
    instructions: ['All sections compulsory; internal choices provided in Long/VSA questions.'],
    sections: [
      {
        sectionKey: 'A',
        title: 'Section A — MCQs & Assertion-Reason (20 × 1M)',
        subjectHints: [],
        instructions: '20 objective questions of 1 mark each.',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'objective'],
            questionCount: 20,
            attemptCount: 20,
            marksPerQuestion: 1,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Competency MCQs',
          },
        ],
      },
      {
        sectionKey: 'B',
        title: 'Section B — Very Short Answer (5 × 2M)',
        subjectHints: [],
        instructions: '5 questions of 2 marks each.',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['very short', 'short'],
            questionCount: 5,
            attemptCount: 5,
            marksPerQuestion: 2,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Very Short Answers',
          },
        ],
      },
      {
        sectionKey: 'C',
        title: 'Section C — Short Answer (6 × 3M)',
        subjectHints: [],
        instructions: '6 questions of 3 marks each.',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['short'],
            questionCount: 6,
            attemptCount: 6,
            marksPerQuestion: 3,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Short Answers',
          },
        ],
      },
      {
        sectionKey: 'D',
        title: 'Section D — Long Answer (4 × 5M · Internal OR)',
        subjectHints: [],
        instructions: '4 questions of 5 marks each with Internal OR.',
        choiceMode: 'internal_or_pairs',
        rules: [
          {
            questionTypeHints: ['long'],
            questionCount: 4,
            attemptCount: 4,
            marksPerQuestion: 5,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: true,
            notes: 'Long Answer with OR pair',
          },
        ],
      },
      {
        sectionKey: 'E',
        title: 'Section E — Case-Based (3 × 4M)',
        subjectHints: [],
        instructions: '3 case study / source-based questions of 4 marks each.',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['case', 'long', 'short'],
            questionCount: 3,
            attemptCount: 3,
            marksPerQuestion: 4,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Case Study / Comprehension',
          },
        ],
      },
    ],
  },
  {
    id: 'icse',
    label: 'ICSE Board (80M)',
    badge: 'Sec A Comp + Sec B Any-4',
    examCategory: 'board',
    examBoardOrTrack: 'icse',
    multiSubject: false,
    languageMode: 'single',
    totalMarks: 80,
    passingMarks: 28,
    durationMinutes: 120,
    description:
      'ICSE 80-mark pattern: Section A compulsory (40M) + Section B attempt any 4 of 6 (40M).',
    instructions: [
      'Section A (40 Marks) is compulsory. Attempt any 4 questions from Section B (40 Marks).',
    ],
    sections: [
      {
        sectionKey: 'A',
        title: 'Section A — Compulsory (40 Marks)',
        subjectHints: [],
        instructions: 'All questions compulsory.',
        choiceMode: 'all_compulsory',
        rules: [
          {
            questionTypeHints: ['mcq', 'objective'],
            questionCount: 15,
            attemptCount: 15,
            marksPerQuestion: 1,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: '15 MCQs',
          },
          {
            questionTypeHints: ['short', 'very short'],
            questionCount: 5,
            attemptCount: 5,
            marksPerQuestion: 5,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Structured Short Sets (25 Marks)',
          },
        ],
      },
      {
        sectionKey: 'B',
        title: 'Section B — Attempt Any 4 of 6 (40 Marks)',
        subjectHints: [],
        instructions: 'Attempt any 4 full questions out of 6 (10 marks each).',
        choiceMode: 'attempt_any_n',
        rules: [
          {
            questionTypeHints: ['long'],
            questionCount: 6,
            attemptCount: 4,
            marksPerQuestion: 10,
            negativeMarksPerQuestion: 0,
            partialMarking: false,
            hasInternalOr: false,
            notes: 'Structured 10-Mark Questions',
          },
        ],
      },
    ],
  },
];
