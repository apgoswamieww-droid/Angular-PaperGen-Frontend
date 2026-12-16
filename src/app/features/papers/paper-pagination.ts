import type { PaperSectionSnapshotView } from '../../core/api/papers.types';
import type { RenderedPaperItem, RenderedPaperSection } from './paper-studio';

export interface PageQuestionEntry {
  section: PaperSectionSnapshotView;
  showHead: boolean;
  item: RenderedPaperItem;
}

export interface PaperPageModel {
  pageIndex: number;
  columns: PageQuestionEntry[][];
}

export function paginateQuestionEntries(
  sections: ReadonlyArray<RenderedPaperSection>,
  isTwoColumn: boolean,
  usablePageHeight: number,
  page1TopUsedHeight: number,
  sectionHeadHeights: ReadonlyMap<number, number>,
  slotHeights: ReadonlyMap<string, number>,
): PaperPageModel[] {
  const flatEntries: PageQuestionEntry[] = [];

  for (const secWrap of sections) {
    secWrap.items.forEach((item, idx) => {
      flatEntries.push({
        section: secWrap.section,
        showHead: idx === 0,
        item,
      });
    });
  }

  if (flatEntries.length === 0) {
    return [{ pageIndex: 0, columns: isTwoColumn ? [[], []] : [[]] }];
  }

  if (usablePageHeight <= 0) {
    return [{ pageIndex: 0, columns: isTwoColumn ? [flatEntries, []] : [flatEntries] }];
  }

  const safePageH = Math.max(180, usablePageHeight - 6);
  const slotBudget = (colIdx: number): number => {
    const pageIdx = isTwoColumn ? Math.floor(colIdx / 2) : colIdx;
    return pageIdx === 0 ? Math.max(120, safePageH - page1TopUsedHeight) : safePageH;
  };

  const rawColumns: PageQuestionEntry[][] = [[]];
  let colIdx = 0;
  let remaining = slotBudget(0);

  for (const entry of flatEntries) {
    const headH = entry.showHead ? (sectionHeadHeights.get(entry.section.order) ?? 0) : 0;
    const itemH = slotHeights.get(entry.item.slotId) ?? 0;
    const needed = headH + itemH;

    if (rawColumns[colIdx]!.length > 0 && needed > remaining) {
      colIdx += 1;
      rawColumns.push([]);
      remaining = slotBudget(colIdx);
    }

    rawColumns[colIdx]!.push(entry);
    remaining = Math.max(0, remaining - needed);
  }

  if (!isTwoColumn) {
    return rawColumns.map((col, idx) => ({
      pageIndex: idx,
      columns: [col],
    }));
  }

  const pages: PaperPageModel[] = [];

  for (let i = 0; i < rawColumns.length; i += 2) {
    pages.push({
      pageIndex: i / 2,
      columns: [rawColumns[i]!, rawColumns[i + 1] ?? []],
    });
  }

  return pages;
}

export function paginateLinearItems<T>(
  items: readonly T[],
  getHeight: (item: T) => number,
  page1Budget: number,
  nextPageBudget: number,
): T[][] {
  if (items.length === 0) {
    return [[]];
  }

  if (nextPageBudget <= 0) {
    return [[...items]];
  }

  const pages: T[][] = [[]];
  let remaining = Math.max(80, page1Budget);

  for (const item of items) {
    const needed = getHeight(item);
    const current = pages[pages.length - 1]!;

    if (current.length > 0 && needed > remaining) {
      pages.push([item]);
      remaining = Math.max(80, nextPageBudget - needed);
    } else {
      current.push(item);
      remaining = Math.max(0, remaining - needed);
    }
  }

  return pages;
}

export function measureOuterHeight(el: Element | null): number {
  if (!el || typeof window === 'undefined') {
    return 0;
  }

  const rectH = el.getBoundingClientRect().height;
  if (rectH <= 0) {
    return 0;
  }

  const style = window.getComputedStyle(el);
  const mt = Number.parseFloat(style.marginTop) || 0;
  const mb = Number.parseFloat(style.marginBottom) || 0;

  return rectH + mt + mb;
}
