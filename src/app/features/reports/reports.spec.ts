import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Reports } from './reports';

describe('Reports', () => {
  let fixture: ComponentFixture<Reports>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Reports],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Reports);
    fixture.detectChanges();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  it('lists the class & student and question bank reports with links', () => {
    const cards = Array.from(
      element().querySelectorAll<HTMLAnchorElement>('[data-testid="report-card"]'),
    );

    expect(element().textContent).toContain('Class & Student');
    expect(element().textContent).toContain('Class-wise strength');
    expect(element().textContent).toContain('Question Bank');
    expect(cards.map((c) => c.getAttribute('href'))).toEqual([
      '/reports/class-students',
      '/reports/question-bank',
    ]);
  });
});
