import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TooltipDirective } from './tooltip';

@Component({
  imports: [TooltipDirective],
  template: `<button type="button" [pgTooltip]="label">Action</button>`,
})
class HostComponent {
  label = 'Edit question';
}

describe('TooltipDirective', () => {
  it('shows a floating tooltip on hover/focus and removes it on leave/destroy', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;

    button.dispatchEvent(new Event('mouseenter'));
    let tooltip = document.body.querySelector('.pg-tooltip');
    expect(tooltip?.textContent).toBe('Edit question');

    button.dispatchEvent(new Event('mouseleave'));
    expect(document.body.querySelector('.pg-tooltip')).toBeNull();

    button.dispatchEvent(new Event('focus'));
    tooltip = document.body.querySelector('.pg-tooltip');
    expect(tooltip?.textContent).toBe('Edit question');

    fixture.destroy();
    expect(document.body.querySelector('.pg-tooltip')).toBeNull();
  });
});
