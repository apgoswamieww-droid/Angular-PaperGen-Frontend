import { paginateLinearItems, paginateQuestionEntries } from './paper-pagination';
import type { RenderedPaperItem, RenderedPaperSection } from './paper-studio';

function makeRenderedItem(slotId: string, num: number): RenderedPaperItem {
  return {
    slotId,
    displayNumber: num,
    raw: {
      slotId,
      questionNumber: num,
      ruleId: 'r-1',
      questionId: `q-${num}`,
      secondaryQuestionId: null,
      questionTypeName: 'MCQ',
      chapterName: 'Mechanics',
      difficultyName: 'Medium',
      bloomName: 'Apply',
      marks: 4,
      negativeMarks: 1,
      partialMarking: false,
      language: 'en',
      text: `Question ${num}`,
      options: [],
      answer: 'A',
      explanation: '',
      secondary: null,
      orAlternative: null,
    },
    displayOptions: [],
    secondaryDisplayOptions: [],
    hasOptions: false,
    autoOptionMode: 'two_column',
    secondaryAutoOptionMode: 'two_column',
    orAutoOptionMode: 'two_column',
    correctDisplayAnswer: 'A',
    answerKeyValue: 'A',
  };
}

describe('paper-pagination', () => {
  it('distributes 2-column sections across A4 columns and pages without orphan headers', () => {
    const sections: RenderedPaperSection[] = [
      {
        section: {
          sectionKey: 'A',
          title: 'Physics',
          instructions: '',
          order: 1,
          subjectName: 'Physics',
          choiceMode: 'all_compulsory',
          items: [],
        },
        items: [makeRenderedItem('s1', 1), makeRenderedItem('s2', 2), makeRenderedItem('s3', 3)],
      },
      {
        section: {
          sectionKey: 'B',
          title: 'Chemistry',
          instructions: '',
          order: 2,
          subjectName: 'Chemistry',
          choiceMode: 'all_compulsory',
          items: [],
        },
        items: [makeRenderedItem('s4', 4), makeRenderedItem('s5', 5)],
      },
    ];

    const headHeights = new Map([
      [1, 40],
      [2, 40],
    ]);
    const slotHeights = new Map([
      ['s1', 100],
      ['s2', 100],
      ['s3', 100],
      ['s4', 100],
      ['s5', 100],
    ]);

    // usablePageHeight = 320 -> safePageH = 314; page1TopUsedHeight = 114 -> page 1 cols budget = 200.
    // Page 1 Col 0: head(40)+s1(100) = 140 <= 200; s2(100) pushes to Col 1!
    // Wait: Page 1 Col 1: s2(100) + s3(100) = 200 <= 200; headB(40)+s4(100) pushes together to Page 2 Col 0!
    const pages = paginateQuestionEntries(sections, true, 320, 114, headHeights, slotHeights);

    expect(pages).toHaveLength(2);
    expect(pages[0]!.columns[0]!.map((e) => e.item.slotId)).toEqual(['s1']);
    expect(pages[0]!.columns[1]!.map((e) => e.item.slotId)).toEqual(['s2', 's3']);
    expect(pages[1]!.columns[0]!.map((e) => ({ id: e.item.slotId, head: e.showHead }))).toEqual([
      { id: 's4', head: true },
      { id: 's5', head: false },
    ]);
    expect(pages[1]!.columns[1]).toEqual([]);
  });

  it('paginates linear solution/answer items across pages', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const pages = paginateLinearItems(items, () => 100, 150, 220);

    expect(pages).toEqual([['a'], ['b', 'c'], ['d', 'e']]);
  });
});
