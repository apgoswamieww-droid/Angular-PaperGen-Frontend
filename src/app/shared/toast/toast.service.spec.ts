import { TestBed } from '@angular/core/testing';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    service.close();
  });

  it('shows a top-right themed success toast', () => {
    service.success('Question saved.');

    const container = document.body.querySelector('.swal2-container');
    const popup = document.body.querySelector('.pg-swal-toast--success');

    expect(container?.classList.contains('swal2-top-end')).toBe(true);
    expect(popup).not.toBeNull();
    expect(popup?.textContent).toContain('Success');
    expect(popup?.textContent).toContain('Question saved.');
  });

  it('shows a top-right themed error toast', () => {
    service.error('Unable to delete question.', 'Delete failed');

    const container = document.body.querySelector('.swal2-container');
    const popup = document.body.querySelector('.pg-swal-toast--error');

    expect(container?.classList.contains('swal2-top-end')).toBe(true);
    expect(popup).not.toBeNull();
    expect(popup?.textContent).toContain('Delete failed');
    expect(popup?.textContent).toContain('Unable to delete question.');
  });
});
