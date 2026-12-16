import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PapersService } from '../../core/api/papers.service';
import type {
  BilingualLayout,
  GeneratedPaperRecord,
  OptionLayout,
  PaperLayout,
  PaperOptionSnapshotView,
  PaperOptionsCustomLayoutView,
  PaperQuestionItemView,
  PaperSectionSnapshotView,
  SwapCandidateItem,
} from '../../core/api/papers.types';
import { AuthService } from '../../core/auth/auth.service';
import { Icon } from '../../shared/icon/icon';
import { MathContent } from '../../shared/math/math-content';
import { ToastService } from '../../shared/toast/toast.service';
import { EXAM_TRACK_LABELS } from '../blueprints/blueprint-presets';
import {
  measureOuterHeight,
  type PageQuestionEntry,
  type PaperPageModel,
  paginateLinearItems,
  paginateQuestionEntries,
} from './paper-pagination';

type StudioTab = 'paper' | 'answer_key' | 'solutions' | 'omr';
type ResolvedOptionMode = 'one_column' | 'two_column' | 'inline' | 'custom';
type OmrDensity = 'standard' | 'compact' | 'dense';

export interface OmrLayoutModel {
  columns: number;
  density: OmrDensity;
  blocks: RenderedPaperItem[][];
}

const DEFAULT_CUSTOM_OPTIONS_LAYOUT: PaperOptionsCustomLayoutView = {
  columns: 3,
  columnGap: 12,
  rowGap: 4,
};

export interface RenderedPaperItem {
  slotId: string;
  displayNumber: number;
  raw: PaperQuestionItemView;
  displayOptions: PaperOptionSnapshotView[];
  secondaryDisplayOptions: PaperOptionSnapshotView[];
  hasOptions: boolean;
  autoOptionMode: Exclude<ResolvedOptionMode, 'custom'>;
  secondaryAutoOptionMode: Exclude<ResolvedOptionMode, 'custom'>;
  orAutoOptionMode: Exclude<ResolvedOptionMode, 'custom'>;
  correctDisplayAnswer: string;
  answerKeyValue: string;
}

export interface RenderedPaperSection {
  section: PaperSectionSnapshotView;
  items: RenderedPaperItem[];
}

@Component({
  selector: 'app-paper-studio',
  imports: [RouterLink, DatePipe, NgTemplateOutlet, Icon, MathContent],
  templateUrl: './paper-studio.html',
  styleUrl: './paper-studio.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperStudio {
  private readonly papersApi = inject(PapersService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly canManage = computed(() => this.auth.can('papers.manage'));
  protected readonly trackLabels = EXAM_TRACK_LABELS;

  protected readonly paper = signal<GeneratedPaperRecord | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly exportingPdf = signal(false);

  private readonly pdfPagesRootRef = viewChild<ElementRef<HTMLElement>>('pdfPagesRoot');
  private readonly measureStageRef = viewChild<ElementRef<HTMLElement>>('measureStage');

  private readonly measureTick = signal(0);
  private readonly measuredPaperSplits = signal<string[][][] | null>(null);
  private readonly measuredSolutionSplits = signal<string[][] | null>(null);
  private readonly measuredAnswerKeyCounts = signal<number[] | null>(null);

  protected readonly rollDigits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
  protected readonly rollDigitColumns = [0, 1, 2, 3, 4, 5] as const;
  protected readonly omrSetCodes = ['A', 'B', 'C', 'D'] as const;

  protected readonly activeTab = signal<StudioTab>('paper');
  protected readonly activeSetCode = signal('A');

  protected readonly optionLayoutModes: ReadonlyArray<{ value: OptionLayout; label: string }> = [
    { value: 'auto', label: 'Auto' },
    { value: 'one_column', label: '1 Column' },
    { value: 'two_column', label: '2 Column' },
    { value: 'inline', label: 'Inline' },
    { value: 'custom', label: 'Custom' },
  ];
  protected readonly editingCustomSlotId = signal<string | null>(null);
  protected readonly customLayoutDraft = signal<PaperOptionsCustomLayoutView>({
    ...DEFAULT_CUSTOM_OPTIONS_LAYOUT,
  });

  protected readonly swapModalSlot = signal<PaperQuestionItemView | null>(null);
  protected readonly swapCandidates = signal<SwapCandidateItem[]>([]);
  protected readonly swapLoading = signal(false);
  protected readonly swapSearch = signal('');

  protected readonly filteredCandidates = computed(() => {
    const q = this.swapSearch().trim().toLowerCase();
    const list = this.swapCandidates();

    if (q === '') return list;

    return list.filter(
      (c) =>
        c.text.toLowerCase().includes(q) ||
        c.chapterName.toLowerCase().includes(q) ||
        c.difficultyName.toLowerCase().includes(q),
    );
  });

  protected readonly activeSet = computed(() => {
    const p = this.paper();

    if (!p || p.sets.length === 0) return null;

    return p.sets.find((s) => s.setCode === this.activeSetCode()) ?? p.sets[0]!;
  });

  protected readonly renderedSections = computed<RenderedPaperSection[]>(() => {
    const p = this.paper();

    if (!p) return [];

    const variant = this.activeSet();
    const orderIndex = new Map<string, number>();

    if (variant) {
      variant.slotOrder.forEach((sid, idx) => orderIndex.set(sid, idx));
    }

    let num = 1;

    return p.sections.map((sec) => {
      const sortedItems = [...sec.items].sort((a, b) => {
        const idxA = orderIndex.get(a.slotId) ?? 9999;
        const idxB = orderIndex.get(b.slotId) ?? 9999;

        return idxA - idxB;
      });

      const items: RenderedPaperItem[] = sortedItems.map((raw) => {
        const permKeys = variant?.optionOrders?.[raw.slotId];
        const mapOptions = (opts: PaperOptionSnapshotView[]): PaperOptionSnapshotView[] => {
          if (!permKeys || permKeys.length === 0 || opts.length === 0) {
            return opts;
          }

          const byKey = new Map(opts.map((o) => [o.key, o]));
          const reordered = permKeys
            .map((k) => byKey.get(k))
            .filter((o): o is PaperOptionSnapshotView => Boolean(o));

          const list = reordered.length === opts.length ? reordered : opts;

          return list.map((o, idx) => ({
            ...o,
            key: String.fromCharCode(65 + idx),
          }));
        };

        const displayOptions = mapOptions(raw.options);
        const secondaryDisplayOptions = raw.secondary ? mapOptions(raw.secondary.options) : [];
        const correctOpt = displayOptions.find((o) => o.isCorrect);
        const correctDisplayAnswer = correctOpt
          ? `${correctOpt.key}${correctOpt.text ? ` (${correctOpt.text})` : ''}`
          : raw.answer || 'See solution';
        const answerKeyValue = correctOpt ? correctOpt.key : raw.answer || '—';

        const rendered: RenderedPaperItem = {
          slotId: raw.slotId,
          displayNumber: num,
          raw,
          displayOptions,
          secondaryDisplayOptions,
          hasOptions: displayOptions.length > 0 || (raw.orAlternative?.options.length ?? 0) > 0,
          autoOptionMode: inferAutoOptionMode(displayOptions, p.paperLayout),
          secondaryAutoOptionMode: inferAutoOptionMode(secondaryDisplayOptions, p.paperLayout),
          orAutoOptionMode: inferAutoOptionMode(raw.orAlternative?.options ?? [], p.paperLayout),
          correctDisplayAnswer,
          answerKeyValue,
        };

        num += 1;
        return rendered;
      });

      return { section: sec, items };
    });
  });

  protected readonly allRenderedItems = computed(() =>
    this.renderedSections().flatMap((s) => s.items),
  );

  protected readonly omrItems = computed(() =>
    this.allRenderedItems().filter((i) => i.displayOptions.length >= 2),
  );

  protected readonly answerKeyTable = computed(() => {
    const items = this.allRenderedItems();
    const cols = items.length <= 10 ? Math.min(5, Math.max(1, items.length)) : 5;
    const rowCount = Math.max(1, Math.ceil(items.length / cols));
    const rows: Array<Array<RenderedPaperItem | null>> = [];

    for (let r = 0; r < rowCount; r += 1) {
      const row: Array<RenderedPaperItem | null> = [];
      for (let c = 0; c < cols; c += 1) {
        row.push(items[c * rowCount + r] ?? null);
      }
      rows.push(row);
    }

    return {
      colIndexes: Array.from({ length: cols }, (_, idx) => idx),
      rows,
    };
  });

  protected readonly omrLayout = computed<OmrLayoutModel>(() => {
    const items = this.omrItems();
    const count = items.length;

    if (count === 0) {
      return { columns: 4, density: 'standard', blocks: [] };
    }

    const maxOpts = items.reduce((max, item) => Math.max(max, item.displayOptions.length), 4);
    let columns = 4;

    if (count <= 10) {
      columns = 2;
    } else if (count <= 60) {
      columns = 4;
    } else if (count <= 125 || maxOpts > 4) {
      columns = 5;
    } else {
      columns = 6;
    }

    const perBlock = Math.max(1, Math.ceil(count / columns));
    const blocks: RenderedPaperItem[][] = [];

    for (let i = 0; i < count; i += perBlock) {
      blocks.push(items.slice(i, i + perBlock));
    }

    const density: OmrDensity = perBlock <= 14 ? 'standard' : perBlock <= 22 ? 'compact' : 'dense';

    return { columns, density, blocks };
  });

  protected readonly omrBlocks = computed(() => this.omrLayout().blocks);

  protected readonly paperPages = computed<PaperPageModel[]>(() => {
    const sections = this.renderedSections();
    const isTwoCol = this.paper()?.paperLayout === 'two_column';
    const splits = this.measuredPaperSplits();

    const bySlot = new Map<string, PageQuestionEntry>();
    const allEntries: PageQuestionEntry[] = [];

    for (const secWrap of sections) {
      secWrap.items.forEach((item, idx) => {
        const entry: PageQuestionEntry = {
          section: secWrap.section,
          showHead: idx === 0,
          item,
        };
        bySlot.set(item.slotId, entry);
        allEntries.push(entry);
      });
    }

    if (allEntries.length === 0) {
      return [{ pageIndex: 0, columns: isTwoCol ? [[], []] : [[]] }];
    }

    const expectedCols = isTwoCol ? 2 : 1;
    if (splits && splits.length > 0 && splits[0]?.length === expectedCols) {
      const seen = new Set<string>();
      const pages: PaperPageModel[] = splits.map((pageCols, pageIndex) => ({
        pageIndex,
        columns: pageCols.map((colSlots) =>
          colSlots
            .map((sid) => {
              seen.add(sid);
              return bySlot.get(sid);
            })
            .filter((entry): entry is PageQuestionEntry => Boolean(entry)),
        ),
      }));

      if (seen.size === allEntries.length) {
        return pages;
      }
    }

    return [{ pageIndex: 0, columns: isTwoCol ? [allEntries, []] : [allEntries] }];
  });

  protected readonly solutionPages = computed<RenderedPaperItem[][]>(() => {
    const items = this.allRenderedItems();
    const splits = this.measuredSolutionSplits();

    if (items.length === 0) {
      return [[]];
    }

    if (splits && splits.length > 0) {
      const bySlot = new Map(items.map((item) => [item.slotId, item]));
      const seen = new Set<string>();
      const pages = splits.map((slotIds) =>
        slotIds
          .map((sid) => {
            seen.add(sid);
            return bySlot.get(sid);
          })
          .filter((item): item is RenderedPaperItem => Boolean(item)),
      );

      if (seen.size === items.length) {
        return pages;
      }
    }

    return [items];
  });

  protected readonly answerKeyPages = computed<Array<Array<Array<RenderedPaperItem | null>>>>(
    () => {
      const rows = this.answerKeyTable().rows;
      const counts = this.measuredAnswerKeyCounts();

      if (rows.length === 0) {
        return [[]];
      }

      if (counts && counts.length > 0) {
        const totalMapped = counts.reduce((sum, count) => sum + count, 0);
        if (totalMapped === rows.length) {
          const pages: Array<Array<Array<RenderedPaperItem | null>>> = [];
          let cursor = 0;

          for (const count of counts) {
            pages.push(rows.slice(cursor, cursor + count));
            cursor += count;
          }

          return pages;
        }
      }

      return [rows];
    },
  );

  constructor() {
    this.loadPaper();

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        this.measureTick.update((tick) => tick + 1);
      });
    }

    afterRenderEffect(() => {
      // Subscribe cleanly to every signal that changes content/layout geometry.
      const p = this.paper();
      const tab = this.activeTab();
      this.activeSetCode();
      this.renderedSections();
      this.editingCustomSlotId();
      this.customLayoutDraft();
      this.measureTick();

      const stage = this.measureStageRef()?.nativeElement;
      if (!p || !stage || tab === 'omr') {
        return;
      }

      this.recalculatePagination(stage, tab, p.paperLayout === 'two_column');
    });
  }

  protected onMeasureAssetLoad(): void {
    this.measureTick.update((tick) => tick + 1);
  }

  private recalculatePagination(stage: HTMLElement, tab: StudioTab, isTwoColumn: boolean): void {
    const pageRefEl = stage.querySelector('[data-measure="page-height"]');
    const usablePageHeight = measureOuterHeight(pageRefEl);

    if (usablePageHeight <= 0) {
      return;
    }

    const headerHeight = measureOuterHeight(stage.querySelector('[data-measure="header"]'));

    if (tab === 'paper') {
      const instHeight = measureOuterHeight(stage.querySelector('[data-measure="instructions"]'));
      const secHeadHeights = new Map<number, number>();
      const slotHeights = new Map<string, number>();

      stage.querySelectorAll<HTMLElement>('[data-measure-sec]').forEach((el) => {
        const key = Number(el.dataset['measureSec']);
        if (Number.isFinite(key)) {
          secHeadHeights.set(key, measureOuterHeight(el));
        }
      });

      stage.querySelectorAll<HTMLElement>('[data-measure-slot]').forEach((el) => {
        const slotId = el.dataset['measureSlot'];
        if (slotId) {
          slotHeights.set(slotId, measureOuterHeight(el));
        }
      });

      const pages = paginateQuestionEntries(
        this.renderedSections(),
        isTwoColumn,
        usablePageHeight,
        headerHeight + instHeight,
        secHeadHeights,
        slotHeights,
      );
      const nextSplits = pages.map((page) =>
        page.columns.map((col) => col.map((entry) => entry.item.slotId)),
      );

      if (JSON.stringify(nextSplits) !== JSON.stringify(this.measuredPaperSplits())) {
        this.measuredPaperSplits.set(nextSplits);
      }
      return;
    }

    const safePageH = Math.max(180, usablePageHeight - 6);

    if (tab === 'solutions') {
      const titleHeight = measureOuterHeight(stage.querySelector('[data-measure="sol-title"]'));
      const solHeights = new Map<string, number>();

      stage.querySelectorAll<HTMLElement>('[data-measure-sol]').forEach((el) => {
        const slotId = el.dataset['measureSol'];
        if (slotId) {
          solHeights.set(slotId, measureOuterHeight(el));
        }
      });

      const pages = paginateLinearItems(
        this.allRenderedItems(),
        (item) => solHeights.get(item.slotId) ?? 0,
        safePageH - headerHeight - titleHeight,
        safePageH,
      );
      const nextSplits = pages.map((page) => page.map((item) => item.slotId));

      if (JSON.stringify(nextSplits) !== JSON.stringify(this.measuredSolutionSplits())) {
        this.measuredSolutionSplits.set(nextSplits);
      }
      return;
    }

    if (tab === 'answer_key') {
      const titleHeight = measureOuterHeight(stage.querySelector('[data-measure="ak-title"]'));
      const theadHeight = measureOuterHeight(stage.querySelector('[data-measure="ak-thead"]'));
      const rowElements = Array.from(stage.querySelectorAll<HTMLElement>('[data-measure-ak-row]'));
      const rowHeights = new Map<number, number>();

      rowElements.forEach((el, idx) => {
        rowHeights.set(idx, measureOuterHeight(el));
      });

      const indexedRows = this.answerKeyTable().rows.map((_, idx) => idx);
      const pages = paginateLinearItems(
        indexedRows,
        (idx) => rowHeights.get(idx) ?? 0,
        safePageH - headerHeight - titleHeight - theadHeight,
        safePageH - theadHeight,
      );
      const nextCounts = pages.map((page) => page.length);

      if (JSON.stringify(nextCounts) !== JSON.stringify(this.measuredAnswerKeyCounts())) {
        this.measuredAnswerKeyCounts.set(nextCounts);
      }
    }
  }

  protected printCurrentTab(): void {
    window.print();
  }

  protected downloadPdf(): void {
    const p = this.paper();
    const sheetEl = this.pdfPagesRootRef()?.nativeElement;

    if (!p || !sheetEl || this.exportingPdf()) {
      return;
    }

    const html = this.buildPrintableDocument(sheetEl);
    const tabSuffix = this.activeTab().replace('_', '-');
    const fileName = `${p.paperCode}-set-${this.activeSetCode()}-${tabSuffix}.pdf`;

    this.exportingPdf.set(true);

    this.papersApi
      .exportPdf(p.id, html, fileName)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.exportingPdf.set(false)),
      )
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = fileName;
          anchor.click();
          URL.revokeObjectURL(url);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  private buildPrintableDocument(sheetEl: HTMLElement): string {
    const clone = sheetEl.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.no-print').forEach((node) => node.remove());

    const collectedCss: string[] = [];

    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = Array.from(sheet.cssRules).map((rule) => rule.cssText);
        collectedCss.push(rules.join('\n'));
      } catch {
        // Cross-origin stylesheet cannot expose rules directly.
      }
    }

    const rootInlineStyle = document.documentElement.getAttribute('style') ?? '';
    const origin =
      typeof window !== 'undefined' && window.location?.origin ? `${window.location.origin}/` : '/';

    return `<!doctype html>
<html style="${rootInlineStyle.replace(/"/g, '&quot;')}">
<head>
  <meta charset="utf-8" />
  <base href="${origin}" />
  <style>
    ${collectedCss.join('\n')}
    body { margin: 0; padding: 0; background: #fff; color: #111827; font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  </style>
</head>
<body>${clone.outerHTML}</body>
</html>`;
  }

  protected togglePaperLayout(layout: PaperLayout): void {
    const p = this.paper();

    if (!p || p.status === 'finalized') return;

    this.savePatch({ paperLayout: layout });
  }

  protected configuredOptionLayout(item: PaperQuestionItemView): OptionLayout {
    if (this.editingCustomSlotId() === item.slotId) {
      return 'custom';
    }

    return item.optionsLayout ?? 'auto';
  }

  protected onOptionsLayoutSelect(item: PaperQuestionItemView, rawValue: string): void {
    const p = this.paper();

    if (!p || p.status === 'finalized' || this.busy()) return;

    const mode = rawValue as OptionLayout;

    if (mode === 'custom') {
      this.openCustomOptionsLayout(item);
      return;
    }

    if (this.editingCustomSlotId() === item.slotId) {
      this.editingCustomSlotId.set(null);
    }

    this.savePatch({
      slotOptionsLayout: {
        slotId: item.slotId,
        optionsLayout: mode,
        optionsCustomLayout: null,
      },
    });
  }

  protected openCustomOptionsLayout(item: PaperQuestionItemView): void {
    const p = this.paper();

    if (!p || p.status === 'finalized' || this.busy()) return;

    this.editingCustomSlotId.set(item.slotId);
    this.customLayoutDraft.set({
      columns: item.optionsCustomLayout?.columns ?? DEFAULT_CUSTOM_OPTIONS_LAYOUT.columns,
      columnGap: item.optionsCustomLayout?.columnGap ?? DEFAULT_CUSTOM_OPTIONS_LAYOUT.columnGap,
      rowGap: item.optionsCustomLayout?.rowGap ?? DEFAULT_CUSTOM_OPTIONS_LAYOUT.rowGap,
    });
  }

  protected patchCustomLayout(patch: Partial<PaperOptionsCustomLayoutView>): void {
    this.customLayoutDraft.update((prev) => ({ ...prev, ...patch }));
  }

  protected patchCustomGap(field: 'columnGap' | 'rowGap', rawValue: string): void {
    const parsed = Number(rawValue);
    const max = field === 'columnGap' ? 48 : 32;
    const clamped = Number.isFinite(parsed) ? Math.min(max, Math.max(0, Math.round(parsed))) : 0;

    this.patchCustomLayout({ [field]: clamped });
  }

  protected saveCustomOptionsLayout(slotId: string): void {
    const p = this.paper();

    if (!p || p.status === 'finalized' || this.busy()) return;

    const draft = this.customLayoutDraft();
    this.savePatch({
      slotOptionsLayout: {
        slotId,
        optionsLayout: 'custom',
        optionsCustomLayout: {
          columns: Math.min(4, Math.max(1, Math.round(draft.columns))),
          columnGap: Math.min(48, Math.max(0, Math.round(draft.columnGap))),
          rowGap: Math.min(32, Math.max(0, Math.round(draft.rowGap))),
        },
      },
    });
    this.editingCustomSlotId.set(null);
  }

  protected cancelCustomOptionsLayout(): void {
    this.editingCustomSlotId.set(null);
  }

  protected effectiveOptionMode(
    item: RenderedPaperItem,
    autoMode: Exclude<ResolvedOptionMode, 'custom'>,
  ): ResolvedOptionMode {
    const configured = this.configuredOptionLayout(item.raw);

    return configured === 'auto' ? autoMode : configured;
  }

  protected customOptionGridTemplate(item: PaperQuestionItemView): string | null {
    const custom = this.activeCustomLayout(item);

    return custom ? `repeat(${custom.columns}, minmax(0, 1fr))` : null;
  }

  protected customOptionGap(
    item: PaperQuestionItemView,
    field: 'columnGap' | 'rowGap',
  ): number | null {
    const custom = this.activeCustomLayout(item);

    return custom ? custom[field] : null;
  }

  private activeCustomLayout(item: PaperQuestionItemView): PaperOptionsCustomLayoutView | null {
    if (this.editingCustomSlotId() === item.slotId) {
      return this.customLayoutDraft();
    }

    if ((item.optionsLayout ?? 'auto') !== 'custom') {
      return null;
    }

    return item.optionsCustomLayout ?? DEFAULT_CUSTOM_OPTIONS_LAYOUT;
  }

  protected toggleBilingualLayout(layout: BilingualLayout): void {
    const p = this.paper();

    if (!p || p.status === 'finalized') return;

    this.savePatch({ bilingualLayout: layout });
  }

  protected toggleLogo(): void {
    const p = this.paper();

    if (!p || p.status === 'finalized') return;

    this.savePatch({
      headerConfig: { ...p.headerConfig, showLogo: !p.headerConfig.showLogo },
    });
  }

  protected autoSwap(slotId: string): void {
    const p = this.paper();

    if (!p || p.status === 'finalized' || this.busy()) return;

    this.busy.set(true);
    this.papersApi
      .swapSlot(p.id, slotId, {})
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.paper.set(updated);
          this.toast.success('Replaced question from Question Bank.');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected openSwapModal(item: PaperQuestionItemView): void {
    const p = this.paper();

    if (!p || p.status === 'finalized') return;

    this.swapModalSlot.set(item);
    this.swapCandidates.set([]);
    this.swapSearch.set('');
    this.swapLoading.set(true);

    this.papersApi
      .getSwapCandidates(p.id, item.slotId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.swapLoading.set(false)),
      )
      .subscribe({
        next: (candidates) => {
          this.swapCandidates.set(candidates);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
          this.swapModalSlot.set(null);
        },
      });
  }

  protected pickCandidate(candidateId: string): void {
    const p = this.paper();
    const slot = this.swapModalSlot();

    if (!p || !slot || this.busy()) return;

    this.busy.set(true);
    this.papersApi
      .swapSlot(p.id, slot.slotId, { replacementQuestionId: candidateId })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.paper.set(updated);
          this.swapModalSlot.set(null);
          this.toast.success('Question swapped successfully.');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected closeSwapModal(): void {
    this.swapModalSlot.set(null);
  }

  protected regenerateAll(): void {
    const p = this.paper();

    if (!p || p.status === 'finalized' || this.busy()) return;

    this.busy.set(true);
    this.papersApi
      .regenerate(p.id, {})
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.paper.set(updated);
          this.toast.success('Fresh paper set assembled.');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected finalizePaper(): void {
    const p = this.paper();

    if (!p || p.status === 'finalized' || this.busy()) return;

    this.busy.set(true);
    this.papersApi
      .finalize(p.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.paper.set(updated);
          this.toast.success('Paper finalized & locked for printing.');
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected duplicatePaper(): void {
    const p = this.paper();

    if (!p || this.busy()) return;

    this.busy.set(true);
    this.papersApi
      .duplicate(p.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (copy) => {
          this.toast.success(`Created draft copy "${copy.title}".`);
          void this.router.navigate(['/papers', copy.id]);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  private savePatch(patch: Parameters<PapersService['update']>[1]): void {
    const p = this.paper();

    if (!p || this.busy()) return;

    this.busy.set(true);
    this.papersApi
      .update(p.id, patch)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.paper.set(updated);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  private loadPaper(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.error.set('Missing paper ID.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.papersApi
      .get(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.paper.set(res);
          this.activeSetCode.set(res.sets[0]?.setCode ?? 'A');
        },
        error: (err: Error) => {
          this.error.set(err.message);
        },
      });
  }
}

function inferAutoOptionMode(
  options: ReadonlyArray<PaperOptionSnapshotView>,
  paperLayout: PaperLayout,
): Exclude<ResolvedOptionMode, 'custom'> {
  if (options.length === 0) {
    return 'two_column';
  }

  let maxLen = 0;
  let hasImageOrBlock = false;

  for (const opt of options) {
    const raw = opt.text ?? '';
    if (raw.includes('<img') || raw.includes('$$')) {
      hasImageOrBlock = true;
    }

    const plainLen = raw
      .replace(/<[^>]+>/g, '')
      .replace(/\$\$?|\\[()[\]]/g, '')
      .trim().length;

    if (plainLen > maxLen) {
      maxLen = plainLen;
    }
  }

  if (hasImageOrBlock) {
    return maxLen > 50 ? 'one_column' : 'two_column';
  }

  if (paperLayout === 'two_column') {
    if (maxLen <= 8 && options.length <= 4) return 'inline';
    return maxLen <= 28 ? 'two_column' : 'one_column';
  }

  if (maxLen <= 16 && options.length <= 4) return 'inline';
  return maxLen <= 52 ? 'two_column' : 'one_column';
}
