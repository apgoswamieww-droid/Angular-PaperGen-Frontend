import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiErrorInterceptor } from '../../../core/api/api-error.interceptor';
import type { MediumRecord, MediumsPage } from '../../../core/api/mediums.types';
import { AuthService } from '../../../core/auth/auth.service';
import { Mediums } from './mediums';

const MEDIUMS: MediumRecord[] = [
  {
    id: 'm1',
    name: 'English',
    status: 'active',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'm2',
    name: 'Hindi',
    status: 'inactive',
    createdAt: '2026-10-02T10:00:00.000Z',
    updatedAt: '2026-10-03T10:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'm3',
    name: 'Marathi',
    status: 'active',
    createdAt: '2026-10-03T10:00:00.000Z',
    updatedAt: '2026-10-03T10:00:00.000Z',
    deletedAt: '2026-10-04T10:00:00.000Z',
  },
];

const PAGE: MediumsPage = {
  items: [MEDIUMS[0], MEDIUMS[1]],
  total: 2,
  page: 1,
  pageSize: 10,
  summary: { active: 1, inactive: 1, deleted: 1 },
};

describe('Mediums', () => {
  let fixture: ComponentFixture<Mediums>;
  let httpMock: HttpTestingController;
  let auth: AuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Mediums],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(Mediums);
  });

  afterEach(() => httpMock.verify());

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function rows(): HTMLElement[] {
    return Array.from(element().querySelectorAll<HTMLElement>('tbody tr'));
  }

  function listRequest() {
    return httpMock.expectOne(
      (candidate) => candidate.url === '/api/mediums' && candidate.method === 'GET',
    );
  }

  function flushList(page: MediumsPage = PAGE): void {
    listRequest().flush(page);
    fixture.detectChanges();
  }

  function signIn(id: string, role = 'school_admin'): void {
    auth.restore().subscribe();
    httpMock.expectOne('/api/auth/refresh').flush({
      accessToken: 'token-1',
      user: { id, name: 'Asha Deshmukh', email: 'principal@greenwood.test', role },
    });
    fixture.detectChanges();
  }

  function setInput(testId: string, value: string): void {
    const input = element().querySelector<HTMLInputElement>(`[data-testid="${testId}"]`);

    if (input === null) {
      throw new Error(`Input ${testId} not found`);
    }

    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submitForm(): void {
    const form = element().querySelector<HTMLFormElement>('[data-testid="medium-form"]');

    if (form === null) {
      throw new Error('Medium form not found');
    }

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('shows a loading state, then the directory with summary counts', () => {
    fixture.detectChanges();

    expect(element().textContent).toContain('Loading mediums');

    flushList();

    expect(rows().length).toBe(2);
    expect(element().textContent).toContain('English');
    expect(element().textContent).toContain('inactive');

    const stats = Array.from(element().querySelectorAll('.stat__value')).map((node) =>
      node.textContent?.trim(),
    );

    expect(stats).toEqual(['1', '1', '1']);
  });

  it('creates a medium from the inline form', () => {
    signIn('u1');
    flushList();

    element().querySelector<HTMLButtonElement>('[data-testid="add-medium"]')?.click();
    fixture.detectChanges();

    setInput('medium-name', 'German');
    submitForm();

    const request = httpMock.expectOne(
      (candidate) => candidate.url === '/api/mediums' && candidate.method === 'POST',
    );

    expect(request.request.body).toEqual({ name: 'German', status: 'active' });
    request.flush({
      id: 'm4',
      name: 'German',
      status: 'active',
      createdAt: '2026-10-04T10:00:00.000Z',
      updatedAt: '2026-10-04T10:00:00.000Z',
      deletedAt: null,
    });
    fixture.detectChanges();

    expect(element().querySelector('[data-testid="medium-form"]')).toBeNull();
    expect(element().textContent).toContain('Medium added.');

    flushList({ ...PAGE, items: [MEDIUMS[0], MEDIUMS[1]], total: 2 });

    expect(rows().length).toBe(2);
  });

  it('validates the name before saving', () => {
    signIn('u1');
    flushList();

    element().querySelector<HTMLButtonElement>('[data-testid="add-medium"]')?.click();
    fixture.detectChanges();

    submitForm();

    expect(element().querySelector('[data-testid="name-error"]')?.textContent).toContain(
      'Name is required.',
    );
    httpMock.expectNone(
      (candidate) => candidate.url === '/api/mediums' && candidate.method === 'POST',
    );
  });

  it('edits a medium and shows the server conflict', () => {
    signIn('u1');
    flushList();

    rows()[0].querySelector<HTMLButtonElement>('[data-action="edit"]')?.click();
    fixture.detectChanges();

    const name = element().querySelector<HTMLInputElement>('[data-testid="medium-name"]');

    expect(name?.value).toBe('English');

    setInput('medium-name', 'Hindi');
    submitForm();

    const request = httpMock.expectOne(
      (candidate) => candidate.url === '/api/mediums/m1' && candidate.method === 'PATCH',
    );

    expect(request.request.body).toEqual({ name: 'Hindi', status: 'active' });
    request.flush(
      { message: 'A medium with this name already exists.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(element().querySelector('[data-testid="form-error"]')?.textContent).toContain(
      'already exists',
    );
  });

  it('saves an edited name and refreshes the list', () => {
    signIn('u1');
    flushList();

    rows()[0].querySelector<HTMLButtonElement>('[data-action="edit"]')?.click();
    fixture.detectChanges();

    setInput('medium-name', 'English Literature');
    submitForm();

    const request = httpMock.expectOne(
      (candidate) => candidate.url === '/api/mediums/m1' && candidate.method === 'PATCH',
    );

    request.flush({ ...MEDIUMS[0], name: 'English Literature' });
    fixture.detectChanges();

    expect(element().textContent).toContain('Medium updated.');

    flushList({ ...PAGE, items: [{ ...MEDIUMS[0], name: 'English Literature' }, MEDIUMS[1]] });

    expect(rows()[0].textContent).toContain('English Literature');
  });

  it('deactivates and reactivates a medium via the status badge', () => {
    signIn('u1');
    flushList();

    const row = rows()[0];
    const toggle = row.querySelector<HTMLButtonElement>('[data-action="deactivate"]');

    expect(toggle?.classList.contains('pg-switch')).toBe(true);
    expect(toggle?.getAttribute('role')).toBe('switch');
    expect(toggle?.getAttribute('aria-checked')).toBe('true');
    expect(toggle?.getAttribute('aria-label')).toBe('Deactivate medium');
    expect(row.querySelector('.row-actions [data-action="deactivate"]')).toBeNull();
    expect(row.querySelector('.row-actions [data-action="activate"]')).toBeNull();

    toggle?.click();
    fixture.detectChanges();

    const request = httpMock.expectOne(
      (candidate) => candidate.url === '/api/mediums/m1' && candidate.method === 'PATCH',
    );

    expect(request.request.body).toEqual({ status: 'inactive' });
    request.flush({ ...MEDIUMS[0], status: 'inactive' });
    fixture.detectChanges();

    flushList({ ...PAGE, items: [{ ...MEDIUMS[0], status: 'inactive' }, MEDIUMS[1]] });

    const nextToggle = rows()[0].querySelector<HTMLButtonElement>('[data-action="activate"]');
    expect(nextToggle?.classList.contains('pg-switch')).toBe(true);
    expect(nextToggle?.classList.contains('is-inactive')).toBe(true);
    expect(nextToggle?.getAttribute('role')).toBe('switch');
    expect(nextToggle?.getAttribute('aria-checked')).toBe('false');
    expect(nextToggle?.getAttribute('aria-label')).toBe('Activate medium');
  });

  it('renders icon-only action buttons with accessible labels', () => {
    signIn('u1');
    flushList();

    const editBtn = rows()[0].querySelector<HTMLButtonElement>('.row-actions [data-action="edit"]');
    const deleteBtn = rows()[0].querySelector<HTMLButtonElement>(
      '.row-actions [data-action="delete"]',
    );

    expect(editBtn?.classList.contains('pg-icon-btn--edit')).toBe(true);
    expect(editBtn?.getAttribute('aria-label')).toBe('Edit medium');
    expect(editBtn?.textContent?.trim()).toBe('');

    expect(deleteBtn?.classList.contains('pg-icon-btn--delete')).toBe(true);
    expect(deleteBtn?.getAttribute('aria-label')).toBe('Delete medium');
    expect(deleteBtn?.textContent?.trim()).toBe('');
  });

  it('deletes a medium after an inline confirmation', () => {
    signIn('u1');
    flushList();

    rows()[0].querySelector<HTMLButtonElement>('[data-action="delete"]')?.click();
    fixture.detectChanges();

    expect(element().textContent).toContain('Delete English?');

    element().querySelector<HTMLButtonElement>('[data-action="confirm-delete"]')?.click();
    fixture.detectChanges();

    const request = httpMock.expectOne('/api/mediums/m1');

    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    fixture.detectChanges();

    expect(element().textContent).toContain('Medium deleted.');

    flushList({ ...PAGE, items: [MEDIUMS[1]], total: 1 });

    expect(rows().length).toBe(1);
    expect(element().textContent).not.toContain('Delete English?');
  });

  it('shows deleted mediums and restores them', () => {
    signIn('u1');
    flushList();

    const toggle = element().querySelector<HTMLInputElement>('[data-testid="show-deleted"]');

    if (toggle === null) {
      throw new Error('Show deleted toggle not found');
    }

    toggle.checked = true;
    toggle.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const request = listRequest();

    expect(request.request.params.get('includeDeleted')).toBe('true');
    request.flush({ ...PAGE, items: [MEDIUMS[2]], total: 1 });
    fixture.detectChanges();

    expect(rows().length).toBe(1);
    expect(rows()[0].className).toContain('is-deleted');
    expect(rows()[0].querySelector('.pg-switch')).toBeNull();

    const restoreBtn = rows()[0].querySelector<HTMLButtonElement>('[data-action="restore"]');
    expect(restoreBtn?.classList.contains('pg-icon-btn--restore')).toBe(true);
    expect(restoreBtn?.getAttribute('aria-label')).toBe('Restore medium');
    expect(restoreBtn?.textContent?.trim()).toBe('');

    restoreBtn?.click();
    fixture.detectChanges();

    const restore = httpMock.expectOne('/api/mediums/m3/restore');

    expect(restore.request.method).toBe('POST');
    restore.flush({ ...MEDIUMS[2], deletedAt: null });
    fixture.detectChanges();

    expect(element().textContent).toContain('Medium restored.');

    flushList({ ...PAGE, items: [{ ...MEDIUMS[2], deletedAt: null }], total: 1 });
  });

  it('filters by status and searches after the debounce', async () => {
    flushList();

    element().querySelector<HTMLButtonElement>('[data-status="inactive"]')?.click();
    fixture.detectChanges();

    const statusRequest = listRequest();

    expect(statusRequest.request.params.get('status')).toBe('inactive');
    statusRequest.flush({ ...PAGE, items: [MEDIUMS[1]], total: 1 });
    fixture.detectChanges();

    expect(rows().length).toBe(1);

    setInput('medium-search', 'hin');

    await new Promise((resolve) => setTimeout(resolve, 350));

    const searchRequest = listRequest();

    expect(searchRequest.request.params.get('search')).toBe('hin');
    searchRequest.flush({ ...PAGE, items: [MEDIUMS[1]], total: 1 });
    fixture.detectChanges();

    expect(rows()[0].textContent).toContain('Hindi');
  });

  it('paginates through the directory', () => {
    flushList();

    const size = element().querySelector<HTMLSelectElement>('[data-testid="page-size"]');

    if (size === null) {
      throw new Error('Page size select not found');
    }

    size.value = '25';
    size.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const sized = listRequest();

    expect(sized.request.params.get('pageSize')).toBe('25');
    sized.flush({ ...PAGE, pageSize: 25, total: 60 });
    fixture.detectChanges();

    element().querySelector<HTMLButtonElement>('[data-action="next-page"]')?.click();
    fixture.detectChanges();

    const next = listRequest();

    expect(next.request.params.get('page')).toBe('2');
    next.flush({ ...PAGE, page: 2, pageSize: 25, total: 60, items: [MEDIUMS[0]] });
    fixture.detectChanges();

    expect(element().textContent).toContain('Page 2 of 3');
  });

  it('hides management controls for non-admins', () => {
    signIn('u9', 'teacher');
    flushList();

    expect(element().querySelector('[data-testid="add-medium"]')).toBeNull();
    expect(rows()[0].querySelector('[data-action="edit"]')).toBeNull();
    expect(rows()[0].querySelector('[data-action="delete"]')).toBeNull();
    expect(rows()[0].querySelector('[data-action="deactivate"]')).toBeNull();
    expect(rows()[0].querySelector('.pg-switch')).toBeNull();
    expect(rows()[0].querySelector('span.pill')?.textContent?.trim()).toBe('active');
  });

  it('shows an error state and retries the request', () => {
    listRequest().flush(
      { message: 'Server exploded.' },
      { status: 500, statusText: 'Server Error' },
    );
    fixture.detectChanges();

    expect(element().textContent).toContain('Server exploded.');

    element().querySelector<HTMLButtonElement>('.state--error button')?.click();
    fixture.detectChanges();

    flushList();

    expect(rows().length).toBe(2);
  });
});
