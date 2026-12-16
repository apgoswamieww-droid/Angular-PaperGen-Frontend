import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SchoolDashboardSummary } from '../../core/api/dashboard.types';
import type { HealthResponse } from '../../core/api/health.types';
import { Dashboard } from './dashboard';

const SUMMARY: SchoolDashboardSummary = {
  papers: { total: 14, draft: 3, finalized: 11, thisMonth: 5 },
  questions: { total: 1204, active: 1120, inactive: 84, thisWeek: 86 },
  blueprints: { total: 9, active: 7, draft: 2, recentlyUpdated: 4 },
  classes: { standardsTotal: 6, standardsActive: 5, subjectsTotal: 18, subjectsActive: 16 },
  recentPapers: [
    {
      id: 'paper-1',
      title: 'JEE Main Full Test 1',
      paperCode: 'PAPER-001',
      standardName: 'Class 12',
      subjectName: 'Physics',
      status: 'finalized',
      totalMarks: 300,
      createdAt: '2026-12-08T10:00:00.000Z',
    },
  ],
};

describe('Dashboard', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function createDashboard(): ComponentFixture<Dashboard> {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    return fixture;
  }

  function element(fixture: ComponentFixture<Dashboard>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function statusOf(fixture: ComponentFixture<Dashboard>): string {
    return (element(fixture).querySelector('[data-testid="api-status"]')?.textContent ?? '').trim();
  }

  function flushInitial(
    fixture: ComponentFixture<Dashboard>,
    health: HealthResponse = UP,
    summary: SchoolDashboardSummary = SUMMARY,
  ): void {
    http.expectOne('/api/health').flush(health);
    http.expectOne('/api/dashboard').flush(summary);
    fixture.detectChanges();
  }

  const UP: HealthResponse = { status: 'ok', database: 'up', uptime: 42 };
  const DOWN: HealthResponse = { status: 'degraded', database: 'down', uptime: 42 };

  it('creates the dashboard', () => {
    const fixture = createDashboard();

    expect(fixture.componentInstance).toBeTruthy();

    flushInitial(fixture, UP);
  });

  it('renders dynamic stat card counts and recent papers from the backend', () => {
    const fixture = createDashboard();

    flushInitial(fixture, UP, SUMMARY);

    const cards = Array.from(element(fixture).querySelectorAll('.stat-card')).map((card) => ({
      label: card.querySelector('.stat-card__label')?.textContent?.trim(),
      value: card.querySelector('.stat-card__value')?.textContent?.trim(),
      delta: card.querySelector('.stat-card__delta')?.textContent?.trim(),
    }));

    expect(cards).toEqual([
      { label: 'Papers generated', value: '14', delta: '+5 this month' },
      { label: 'Question bank', value: '1,204', delta: '+86 this week · 1,120 active' },
      { label: 'Blueprints', value: '9', delta: '7 active · 4 updated recently' },
      { label: 'Classes', value: '6', delta: 'Across 18 subjects' },
    ]);

    expect(element(fixture).querySelector('h1')?.textContent).toContain('Dashboard');
    expect(element(fixture).textContent).toContain('JEE Main Full Test 1');
    expect(element(fixture).textContent).toContain('Class 12 · Physics');
    expect(element(fixture).textContent).toContain('Finalized');
  });

  it('shows the empty recent papers state when a school has zero papers', () => {
    const fixture = createDashboard();

    flushInitial(fixture, UP, {
      ...SUMMARY,
      papers: { total: 0, draft: 0, finalized: 0, thisMonth: 0 },
      recentPapers: [],
    });

    expect(element(fixture).querySelector('[data-testid="recent-papers-empty"]')).toBeTruthy();
    expect(element(fixture).textContent).toContain('No papers generated yet.');
  });

  it('surfaces a dashboard data error and retries on click', () => {
    const fixture = createDashboard();

    http.expectOne('/api/health').flush(UP);
    http
      .expectOne('/api/dashboard')
      .flush({ message: 'Failed to load metrics' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(element(fixture).querySelector('[data-testid="data-error"]')).toBeTruthy();

    element(fixture).querySelector<HTMLButtonElement>('[data-testid="retry-data"]')?.click();
    fixture.detectChanges();

    http.expectOne('/api/dashboard').flush(SUMMARY);
    fixture.detectChanges();

    expect(element(fixture).querySelector('[data-testid="data-error"]')).toBeNull();
    expect(element(fixture).textContent).toContain('1,204');
  });

  it('starts in the checking state', () => {
    const fixture = createDashboard();

    expect(statusOf(fixture)).toBe('checking');

    flushInitial(fixture, UP);
  });

  it('reports ok when the backend database is up', () => {
    const fixture = createDashboard();

    flushInitial(fixture, UP);

    expect(statusOf(fixture)).toBe('ok');
    expect(element(fixture).textContent).toContain('42 s');
  });

  it('reports degraded when the backend database is down', () => {
    const fixture = createDashboard();

    flushInitial(fixture, DOWN);

    expect(statusOf(fixture)).toBe('degraded');
  });

  it('reports unreachable and surfaces the error message when the health request fails', () => {
    const fixture = createDashboard();

    http
      .expectOne('/api/health')
      .flush('boom', { status: 500, statusText: 'Internal Server Error' });
    http.expectOne('/api/dashboard').flush(SUMMARY);
    fixture.detectChanges();

    expect(statusOf(fixture)).toBe('unreachable');
    expect(element(fixture).querySelector('[data-testid="api-error"]')).toBeTruthy();
  });

  it('re-runs the check when the re-check button is clicked', () => {
    const fixture = createDashboard();
    flushInitial(fixture, UP);

    element(fixture).querySelector<HTMLButtonElement>('[data-testid="recheck"]')?.click();
    fixture.detectChanges();

    expect(statusOf(fixture)).toBe('checking');

    http.expectOne('/api/health').flush(DOWN);
    fixture.detectChanges();

    expect(statusOf(fixture)).toBe('degraded');
  });
});
