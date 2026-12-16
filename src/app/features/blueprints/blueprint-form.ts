import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, of } from 'rxjs';
import { BlueprintsService } from '../../core/api/blueprints.service';
import type {
  BlueprintAvailabilityReport,
  BlueprintChoiceMode,
  BlueprintExamCategory,
  BlueprintExamTrack,
  BlueprintLanguageMode,
  BlueprintRuleInput,
  BlueprintSectionInput,
  BlueprintStatus,
  MatrixBreakdownEntry,
  RuleAvailabilityResult,
  SaveBlueprintPayload,
} from '../../core/api/blueprints.types';
import { BloomLevelsService } from '../../core/api/bloom-levels.service';
import type { BloomLevelRecord } from '../../core/api/bloom-levels.types';
import { ChaptersService } from '../../core/api/chapters.service';
import type { ChapterRecord } from '../../core/api/chapters.types';
import { DifficultyLevelsService } from '../../core/api/difficulty-levels.service';
import type { DifficultyLevelRecord } from '../../core/api/difficulty-levels.types';
import { ExamTypesService } from '../../core/api/exam-types.service';
import type { ExamTypeRecord } from '../../core/api/exam-types.types';
import { MediumsService } from '../../core/api/mediums.service';
import type { MediumRecord } from '../../core/api/mediums.types';
import { QuestionTypesService } from '../../core/api/question-types.service';
import type { QuestionTypeRecord } from '../../core/api/question-types.types';
import { StandardsService } from '../../core/api/standards.service';
import type { StandardRecord } from '../../core/api/standards.types';
import { SubjectsService } from '../../core/api/subjects.service';
import type { SubjectRecord } from '../../core/api/subjects.types';
import { Icon } from '../../shared/icon/icon';
import { ToastService } from '../../shared/toast/toast.service';
import {
  BLUEPRINT_PRESETS,
  type BlueprintPresetTemplate,
  EXAM_TRACK_LABELS,
} from './blueprint-presets';

const MASTER_LIMIT = 50;

function nextRuleId(): string {
  return `rule-${Math.random().toString(36).slice(2, 9)}`;
}

function roundMarks(val: number): number {
  return Math.round(val * 100) / 100;
}

@Component({
  selector: 'app-blueprint-form',
  imports: [RouterLink, Icon],
  templateUrl: './blueprint-form.html',
  styleUrl: './blueprint-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlueprintForm {
  private readonly blueprintsApi = inject(BlueprintsService);
  private readonly mediumsApi = inject(MediumsService);
  private readonly standardsApi = inject(StandardsService);
  private readonly subjectsApi = inject(SubjectsService);
  private readonly chaptersApi = inject(ChaptersService);
  private readonly examTypesApi = inject(ExamTypesService);
  private readonly questionTypesApi = inject(QuestionTypesService);
  private readonly difficultyApi = inject(DifficultyLevelsService);
  private readonly bloomApi = inject(BloomLevelsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly blueprintId = signal<string | null>(this.route.snapshot.paramMap.get('id'));
  protected readonly isEdit = computed(() => this.blueprintId() !== null);

  protected readonly competitivePresets = BLUEPRINT_PRESETS.filter(
    (p) => p.examCategory === 'competitive',
  );
  protected readonly boardPresets = BLUEPRINT_PRESETS.filter((p) => p.examCategory === 'board');
  protected readonly tracks: readonly BlueprintExamTrack[] = [
    'jee_main',
    'jee_advanced',
    'neet',
    'gujcet',
    'gseb',
    'cbse',
    'icse',
    'ncert',
    'custom',
  ];
  protected readonly trackLabels = EXAM_TRACK_LABELS;

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly checkingAvailability = signal(false);
  protected readonly availability = signal<BlueprintAvailabilityReport | null>(null);
  protected readonly matrixTab = signal<'types' | 'subjects' | 'chapters' | 'difficulty'>('types');

  // Masters
  protected readonly mediums = signal<MediumRecord[]>([]);
  protected readonly standards = signal<StandardRecord[]>([]);
  protected readonly subjects = signal<SubjectRecord[]>([]);
  protected readonly chapters = signal<ChapterRecord[]>([]);
  protected readonly examTypes = signal<ExamTypeRecord[]>([]);
  protected readonly questionTypes = signal<QuestionTypeRecord[]>([]);
  protected readonly difficulties = signal<DifficultyLevelRecord[]>([]);
  protected readonly blooms = signal<BloomLevelRecord[]>([]);

  // Form fields
  protected readonly name = signal('');
  protected readonly code = signal('');
  protected readonly description = signal('');
  protected readonly examCategory = signal<BlueprintExamCategory>('competitive');
  protected readonly examBoardOrTrack = signal<BlueprintExamTrack>('jee_main');
  protected readonly examTypeId = signal('');
  protected readonly mediumId = signal('');
  protected readonly standardId = signal('');
  protected readonly subjectId = signal('');
  protected readonly multiSubject = signal(false);
  protected readonly languageMode = signal<BlueprintLanguageMode>('single');
  protected readonly totalMarks = signal(100);
  protected readonly passingMarks = signal<number | null>(35);
  protected readonly durationMinutes = signal(180);
  protected readonly instructions = signal<string[]>([
    'All questions carry marks as indicated against each section.',
  ]);
  protected readonly sections = signal<BlueprintSectionInput[]>([]);
  protected readonly openChapterPickerRuleId = signal<string | null>(null);

  protected readonly standardOptions = computed(() => {
    const mId = this.mediumId();

    return this.standards().filter(
      (s) => s.status === 'active' && (mId === '' || s.mediumId === mId),
    );
  });

  protected readonly subjectOptions = computed(() => {
    const sId = this.standardId();

    return this.subjects().filter(
      (s) => s.status === 'active' && (sId === '' || s.standardId === sId),
    );
  });

  protected readonly activeExamTypes = computed(() =>
    this.examTypes().filter((e) => e.status === 'active'),
  );
  protected readonly activeQuestionTypes = computed(() =>
    this.questionTypes().filter((q) => q.status === 'active'),
  );
  protected readonly activeDifficulties = computed(() =>
    this.difficulties().filter((d) => d.status === 'active'),
  );
  protected readonly activeBlooms = computed(() =>
    this.blooms().filter((b) => b.status === 'active'),
  );

  protected readonly computedTotalMarks = computed(() =>
    roundMarks(
      this.sections().reduce(
        (sum, sec) =>
          sum +
          sec.rules.reduce((rSum, r) => rSum + roundMarks(r.attemptCount * r.marksPerQuestion), 0),
        0,
      ),
    ),
  );

  protected readonly marksDifference = computed(() =>
    roundMarks(this.totalMarks() - this.computedTotalMarks()),
  );

  protected readonly marksBalanced = computed(
    () => Math.abs(this.marksDifference()) <= 0.01 && this.computedTotalMarks() > 0,
  );

  protected readonly totalQuestionsCount = computed(() =>
    this.sections().reduce(
      (sum, sec) => sum + sec.rules.reduce((rSum, r) => rSum + r.questionCount, 0),
      0,
    ),
  );

  protected readonly totalAttemptableCount = computed(() =>
    this.sections().reduce(
      (sum, sec) => sum + sec.rules.reduce((rSum, r) => rSum + r.attemptCount, 0),
      0,
    ),
  );

  protected readonly availabilityByRuleId = computed(() => {
    const report = this.availability();
    const map = new Map<string, RuleAvailabilityResult>();

    if (!report) return map;

    for (const r of report.rules) {
      map.set(r.ruleId, r);
    }

    return map;
  });

  protected readonly breakdownByType = computed(() => this.buildBreakdown('type'));
  protected readonly breakdownBySubject = computed(() => this.buildBreakdown('subject'));
  protected readonly breakdownByChapter = computed(() => this.buildBreakdown('chapter'));
  protected readonly breakdownByDifficulty = computed(() => this.buildBreakdown('difficulty'));

  constructor() {
    this.loadInitial();
  }

  protected chaptersForSection(sec: BlueprintSectionInput): ChapterRecord[] {
    const subId = sec.subjectId || this.subjectId();

    return this.chapters().filter((c) => c.status === 'active' && c.subjectId === subId);
  }

  protected onMediumChange(mediumId: string): void {
    this.mediumId.set(mediumId);
    const firstStd = this.standardOptions()[0]?.id ?? '';

    this.standardId.set(firstStd);
    const firstSub = this.subjectOptions()[0]?.id ?? '';

    this.subjectId.set(firstSub);
    this.clearChaptersAcrossRules();
  }

  protected onStandardChange(standardId: string): void {
    this.standardId.set(standardId);
    const firstSub = this.subjectOptions()[0]?.id ?? '';

    this.subjectId.set(firstSub);
    this.clearChaptersAcrossRules();
  }

  protected onPrimarySubjectChange(subjectId: string): void {
    this.subjectId.set(subjectId);
    this.clearChaptersAcrossRules();
  }

  protected applyPreset(preset: BlueprintPresetTemplate): void {
    const fallbackQt = this.activeQuestionTypes()[0]?.id ?? '';
    const availableSubjects = this.subjectOptions();

    this.examCategory.set(preset.examCategory);
    this.examBoardOrTrack.set(preset.examBoardOrTrack);
    this.multiSubject.set(preset.multiSubject);
    this.languageMode.set(preset.languageMode);
    this.totalMarks.set(preset.totalMarks);
    this.passingMarks.set(preset.passingMarks);
    this.durationMinutes.set(preset.durationMinutes);
    this.instructions.set([...preset.instructions]);

    if (this.name().trim() === '') {
      this.name.set(`${preset.label} Blueprint`);
    }

    const mappedSections: BlueprintSectionInput[] = preset.sections.map((sec, sIdx) => {
      const matchedSub =
        preset.multiSubject && sec.subjectHints.length > 0
          ? availableSubjects.find((sub) =>
              sec.subjectHints.some((hint) => sub.name.toLowerCase().includes(hint)),
            )
          : undefined;

      return {
        sectionKey: sec.sectionKey,
        title: sec.title,
        instructions: sec.instructions,
        order: sIdx + 1,
        subjectId: matchedSub?.id ?? (preset.multiSubject ? this.subjectId() || null : null),
        choiceMode: sec.choiceMode,
        rules: sec.rules.map((r, rIdx) => {
          const matchedQt =
            this.activeQuestionTypes().find((qt) =>
              r.questionTypeHints.some((hint) => qt.name.toLowerCase().includes(hint)),
            )?.id ?? fallbackQt;

          return {
            ruleId: nextRuleId(),
            order: rIdx + 1,
            questionTypeId: matchedQt,
            questionCount: r.questionCount,
            attemptCount: r.attemptCount,
            marksPerQuestion: r.marksPerQuestion,
            negativeMarksPerQuestion: r.negativeMarksPerQuestion,
            partialMarking: r.partialMarking,
            hasInternalOr: r.hasInternalOr,
            chapterIds: [],
            topicIds: [],
            difficultyLevelId: null,
            bloomLevelId: null,
            requireBilingualPair: preset.languageMode === 'bilingual',
            notes: r.notes,
          };
        }),
      };
    });

    this.sections.set(mappedSections);
    this.availability.set(null);
    this.toast.success(`Loaded ${preset.label} preset. Customize chapters or marks as needed.`);
  }

  protected addInstruction(): void {
    this.instructions.update((list) => [...list, '']);
  }

  protected updateInstruction(idx: number, val: string): void {
    this.instructions.update((list) => list.map((item, i) => (i === idx ? val : item)));
  }

  protected removeInstruction(idx: number): void {
    this.instructions.update((list) => list.filter((_, i) => i !== idx));
  }

  protected addSection(): void {
    const nextIdx = this.sections().length + 1;
    const key = String.fromCharCode(64 + Math.min(26, nextIdx));
    const defaultQt = this.activeQuestionTypes()[0]?.id ?? '';
    const isCompetitive = this.examCategory() === 'competitive';

    this.sections.update((list) => [
      ...list,
      {
        sectionKey: key,
        title: `Section ${key}`,
        instructions: '',
        order: nextIdx,
        subjectId: this.multiSubject() ? this.subjectId() || null : null,
        choiceMode: 'all_compulsory',
        rules: [
          {
            ruleId: nextRuleId(),
            order: 1,
            questionTypeId: defaultQt,
            questionCount: 5,
            attemptCount: 5,
            marksPerQuestion: isCompetitive ? 4 : 1,
            negativeMarksPerQuestion: isCompetitive ? 1 : 0,
            partialMarking: false,
            hasInternalOr: false,
            chapterIds: [],
            topicIds: [],
            difficultyLevelId: null,
            bloomLevelId: null,
            requireBilingualPair: this.languageMode() === 'bilingual',
            notes: '',
          },
        ],
      },
    ]);
  }

  protected removeSection(secIdx: number): void {
    this.sections.update((list) =>
      list.filter((_, idx) => idx !== secIdx).map((s, idx) => ({ ...s, order: idx + 1 })),
    );
    this.availability.set(null);
  }

  protected moveSection(secIdx: number, delta: -1 | 1): void {
    const list = [...this.sections()];
    const targetIdx = secIdx + delta;

    if (targetIdx < 0 || targetIdx >= list.length) return;

    const [moved] = list.splice(secIdx, 1);

    if (!moved) return;

    list.splice(targetIdx, 0, moved);
    this.sections.set(list.map((s, idx) => ({ ...s, order: idx + 1 })));
  }

  protected updateSectionField<K extends keyof BlueprintSectionInput>(
    secIdx: number,
    field: K,
    value: BlueprintSectionInput[K],
  ): void {
    this.sections.update((list) =>
      list.map((sec, idx) => {
        if (idx !== secIdx) return sec;

        const next: BlueprintSectionInput = { ...sec, [field]: value };

        if (field === 'choiceMode') {
          const mode = value as BlueprintChoiceMode;

          next.rules = sec.rules.map((r) => ({
            ...r,
            attemptCount: mode === 'attempt_any_n' ? r.attemptCount : r.questionCount,
            hasInternalOr: mode === 'internal_or_pairs',
          }));
        }

        if (field === 'subjectId') {
          next.rules = sec.rules.map((r) => ({ ...r, chapterIds: [], topicIds: [] }));
        }

        return next;
      }),
    );
    this.availability.set(null);
  }

  protected addRule(secIdx: number): void {
    const defaultQt = this.activeQuestionTypes()[0]?.id ?? '';
    const isCompetitive = this.examCategory() === 'competitive';

    this.sections.update((list) =>
      list.map((sec, idx) => {
        if (idx !== secIdx) return sec;

        const nextOrder = sec.rules.length + 1;

        return {
          ...sec,
          rules: [
            ...sec.rules,
            {
              ruleId: nextRuleId(),
              order: nextOrder,
              questionTypeId: defaultQt,
              questionCount: 5,
              attemptCount: 5,
              marksPerQuestion: isCompetitive ? 4 : 2,
              negativeMarksPerQuestion: isCompetitive ? 1 : 0,
              partialMarking: false,
              hasInternalOr: sec.choiceMode === 'internal_or_pairs',
              chapterIds: [],
              topicIds: [],
              difficultyLevelId: null,
              bloomLevelId: null,
              requireBilingualPair: this.languageMode() === 'bilingual',
              notes: '',
            },
          ],
        };
      }),
    );
  }

  protected removeRule(secIdx: number, ruleIdx: number): void {
    this.sections.update((list) =>
      list.map((sec, idx) => {
        if (idx !== secIdx) return sec;

        return {
          ...sec,
          rules: sec.rules
            .filter((_, rIdx) => rIdx !== ruleIdx)
            .map((r, rIdx) => ({ ...r, order: rIdx + 1 })),
        };
      }),
    );
    this.availability.set(null);
  }

  protected updateRuleField<K extends keyof BlueprintRuleInput>(
    secIdx: number,
    ruleIdx: number,
    field: K,
    value: BlueprintRuleInput[K],
  ): void {
    this.sections.update((list) =>
      list.map((sec, idx) => {
        if (idx !== secIdx) return sec;

        return {
          ...sec,
          rules: sec.rules.map((rule, rIdx) => {
            if (rIdx !== ruleIdx) return rule;

            const updated: BlueprintRuleInput = { ...rule, [field]: value };

            if (field === 'questionCount') {
              const qCount = Math.max(1, Number(value) || 1);

              updated.questionCount = qCount;
              updated.attemptCount =
                sec.choiceMode === 'attempt_any_n'
                  ? Math.min(updated.attemptCount, qCount)
                  : qCount;
            }

            if (field === 'attemptCount') {
              updated.attemptCount = Math.max(
                1,
                Math.min(updated.questionCount, Number(value) || 1),
              );
            }

            return updated;
          }),
        };
      }),
    );
    this.availability.set(null);
  }

  protected toggleChapterPicker(ruleId: string): void {
    this.openChapterPickerRuleId.update((curr) => (curr === ruleId ? null : ruleId));
  }

  protected toggleRuleChapter(secIdx: number, ruleIdx: number, chapterId: string): void {
    this.sections.update((list) =>
      list.map((sec, idx) => {
        if (idx !== secIdx) return sec;

        return {
          ...sec,
          rules: sec.rules.map((rule, rIdx) => {
            if (rIdx !== ruleIdx) return rule;

            const exists = rule.chapterIds.includes(chapterId);
            const chapterIds = exists
              ? rule.chapterIds.filter((id) => id !== chapterId)
              : [...rule.chapterIds, chapterId];

            return { ...rule, chapterIds };
          }),
        };
      }),
    );
    this.availability.set(null);
  }

  protected clearRuleChapters(secIdx: number, ruleIdx: number): void {
    this.updateRuleField(secIdx, ruleIdx, 'chapterIds', []);
  }

  protected chapterSummaryLabel(sec: BlueprintSectionInput, rule: BlueprintRuleInput): string {
    if (rule.chapterIds.length === 0) {
      return 'All Chapters';
    }

    const avail = this.chaptersForSection(sec);

    if (rule.chapterIds.length === 1) {
      return avail.find((c) => c.id === rule.chapterIds[0])?.name ?? '1 Chapter';
    }

    return `${rule.chapterIds.length} Chapters`;
  }

  protected sectionMarks(sec: BlueprintSectionInput): number {
    return roundMarks(
      sec.rules.reduce((sum, r) => sum + roundMarks(r.attemptCount * r.marksPerQuestion), 0),
    );
  }

  protected runAvailabilityCheck(): void {
    if (
      this.mediumId() === '' ||
      this.subjectId() === '' ||
      this.sections().every((s) => s.rules.length === 0)
    ) {
      this.toast.error('Select curriculum and add at least one rule first.');
      return;
    }

    this.checkingAvailability.set(true);
    this.blueprintsApi
      .checkAvailability({
        mediumId: this.mediumId(),
        standardId: this.standardId(),
        subjectId: this.subjectId(),
        languageMode: this.languageMode(),
        sections: this.sections(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.checkingAvailability.set(false)),
      )
      .subscribe({
        next: (report) => {
          this.availability.set(report);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  protected save(targetStatus: BlueprintStatus): void {
    if (this.saving()) return;

    const cleanName = this.name().trim();

    if (cleanName.length < 2) {
      this.toast.error('Blueprint name is required.');
      return;
    }

    if (!this.examTypeId() || !this.mediumId() || !this.standardId() || !this.subjectId()) {
      this.toast.error('Exam Type, Medium, Standard, and Subject are required.');
      return;
    }

    if (targetStatus === 'active' && !this.marksBalanced()) {
      this.toast.error(
        `Section marks (${this.computedTotalMarks()}) must match Total Marks (${this.totalMarks()}) to activate.`,
      );
      return;
    }

    const payload: SaveBlueprintPayload = {
      name: cleanName,
      code: this.code().trim() || undefined,
      description: this.description().trim() || undefined,
      examCategory: this.examCategory(),
      examBoardOrTrack: this.examBoardOrTrack(),
      examTypeId: this.examTypeId(),
      mediumId: this.mediumId(),
      standardId: this.standardId(),
      subjectId: this.subjectId(),
      multiSubject: this.multiSubject(),
      languageMode: this.languageMode(),
      totalMarks: Number(this.totalMarks()),
      passingMarks: this.passingMarks(),
      durationMinutes: Number(this.durationMinutes()),
      instructions: this.instructions()
        .map((i) => i.trim())
        .filter((i) => i.length > 0),
      sections: this.sections(),
      status: targetStatus,
    };

    this.saving.set(true);
    const id = this.blueprintId();
    const request$ = id
      ? this.blueprintsApi.update(id, payload)
      : this.blueprintsApi.create(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (saved) => {
          this.toast.success(
            targetStatus === 'active'
              ? `Blueprint "${saved.name}" saved & activated.`
              : `Blueprint "${saved.name}" saved as Draft.`,
          );
          void this.router.navigate(['/blueprints', saved.id]);
        },
        error: (err: Error) => {
          this.toast.error(err.message);
        },
      });
  }

  private clearChaptersAcrossRules(): void {
    this.sections.update((list) =>
      list.map((sec) => ({
        ...sec,
        subjectId: null,
        rules: sec.rules.map((r) => ({ ...r, chapterIds: [], topicIds: [] })),
      })),
    );
    this.availability.set(null);
  }

  private buildBreakdown(
    kind: 'type' | 'subject' | 'chapter' | 'difficulty',
  ): MatrixBreakdownEntry[] {
    const map = new Map<string, MatrixBreakdownEntry>();
    const total = Math.max(1, this.computedTotalMarks() || this.totalMarks());

    const qtNames = new Map(this.questionTypes().map((q) => [q.id, q.name]));
    const subNames = new Map(this.subjects().map((s) => [s.id, s.name]));
    const chNames = new Map(this.chapters().map((c) => [c.id, c.name]));
    const diffNames = new Map(this.difficulties().map((d) => [d.id, d.name]));

    const add = (id: string, label: string, q: number, a: number, m: number) => {
      const curr = map.get(id);

      if (curr) {
        curr.questionCount += q;
        curr.attemptCount += a;
        curr.marks = roundMarks(curr.marks + m);
      } else {
        map.set(id, {
          id,
          label,
          questionCount: q,
          attemptCount: a,
          marks: roundMarks(m),
          percent: 0,
        });
      }
    };

    for (const sec of this.sections()) {
      const subId = sec.subjectId || this.subjectId();
      const subLabel = subNames.get(subId) ?? 'Primary Subject';

      for (const r of sec.rules) {
        const marks = roundMarks(r.attemptCount * r.marksPerQuestion);

        if (kind === 'type') {
          add(
            r.questionTypeId,
            qtNames.get(r.questionTypeId) ?? 'Type',
            r.questionCount,
            r.attemptCount,
            marks,
          );
        } else if (kind === 'subject') {
          add(subId || 'primary', subLabel, r.questionCount, r.attemptCount, marks);
        } else if (kind === 'difficulty') {
          const dId = r.difficultyLevelId ?? 'any';

          add(
            dId,
            r.difficultyLevelId
              ? (diffNames.get(r.difficultyLevelId) ?? 'Difficulty')
              : 'Any Difficulty',
            r.questionCount,
            r.attemptCount,
            marks,
          );
        } else if (r.chapterIds.length === 0) {
          add(`all:${subId}`, `All Chapters (${subLabel})`, r.questionCount, r.attemptCount, marks);
        } else {
          const perM = roundMarks(marks / r.chapterIds.length);
          const perQ = roundMarks(r.questionCount / r.chapterIds.length);
          const perA = roundMarks(r.attemptCount / r.chapterIds.length);

          for (const cid of r.chapterIds) {
            add(cid, chNames.get(cid) ?? 'Chapter', perQ, perA, perM);
          }
        }
      }
    }

    return Array.from(map.values())
      .map((entry) => ({ ...entry, percent: Math.round((entry.marks / total) * 1000) / 10 }))
      .sort((a, b) => b.marks - a.marks);
  }

  private loadInitial(): void {
    this.loading.set(true);
    const id = this.blueprintId();

    forkJoin({
      mediums: this.mediumsApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      standards: this.standardsApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      subjects: this.subjectsApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      chapters: this.chaptersApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      examTypes: this.examTypesApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      questionTypes: this.questionTypesApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      difficulties: this.difficultyApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      blooms: this.bloomApi.list({ status: 'active', pageSize: MASTER_LIMIT }),
      existing: id ? this.blueprintsApi.get(id) : of(null),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (data) => {
          this.mediums.set(data.mediums.items);
          this.standards.set(data.standards.items);
          this.subjects.set(data.subjects.items);
          this.chapters.set(data.chapters.items);
          this.examTypes.set(data.examTypes.items);
          this.questionTypes.set(data.questionTypes.items);
          this.difficulties.set(data.difficulties.items);
          this.blooms.set(data.blooms.items);

          if (data.existing) {
            const bp = data.existing;

            this.name.set(bp.name);
            this.code.set(bp.code);
            this.description.set(bp.description);
            this.examCategory.set(bp.examCategory);
            this.examBoardOrTrack.set(bp.examBoardOrTrack);
            this.examTypeId.set(bp.examTypeId);
            this.mediumId.set(bp.mediumId);
            this.standardId.set(bp.standardId);
            this.subjectId.set(bp.subjectId);
            this.multiSubject.set(bp.multiSubject);
            this.languageMode.set(bp.languageMode);
            this.totalMarks.set(bp.totalMarks);
            this.passingMarks.set(bp.passingMarks);
            this.durationMinutes.set(bp.durationMinutes);
            this.instructions.set([...bp.instructions]);
            this.sections.set(
              bp.sections.map((sec) => ({
                sectionKey: sec.sectionKey,
                title: sec.title,
                instructions: sec.instructions,
                order: sec.order,
                subjectId: sec.subjectId,
                choiceMode: sec.choiceMode,
                rules: sec.rules.map((r) => ({
                  ruleId: r.ruleId,
                  order: r.order,
                  questionTypeId: r.questionTypeId,
                  questionCount: r.questionCount,
                  attemptCount: r.attemptCount,
                  marksPerQuestion: r.marksPerQuestion,
                  negativeMarksPerQuestion: r.negativeMarksPerQuestion,
                  partialMarking: r.partialMarking,
                  hasInternalOr: r.hasInternalOr,
                  chapterIds: [...r.chapterIds],
                  topicIds: [...r.topicIds],
                  difficultyLevelId: r.difficultyLevelId,
                  bloomLevelId: r.bloomLevelId,
                  requireBilingualPair: r.requireBilingualPair,
                  notes: r.notes,
                })),
              })),
            );
            this.runAvailabilityCheck();
            return;
          }

          const firstMedium = data.mediums.items[0]?.id ?? '';
          const firstExamType = data.examTypes.items[0]?.id ?? '';

          this.mediumId.set(firstMedium);
          this.examTypeId.set(firstExamType);

          const firstStd = data.standards.items.find((s) => s.mediumId === firstMedium)?.id ?? '';

          this.standardId.set(firstStd);
          const firstSub = data.subjects.items.find((s) => s.standardId === firstStd)?.id ?? '';

          this.subjectId.set(firstSub);
          this.addSection();
        },
        error: (err: Error) => {
          this.loadError.set(err.message);
        },
      });
  }
}
