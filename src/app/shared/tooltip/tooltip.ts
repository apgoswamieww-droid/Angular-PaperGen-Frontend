import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, HostListener, inject, input } from '@angular/core';

@Directive({
  selector: '[pgTooltip]',
})
export class TooltipDirective {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly pgTooltip = input.required<string>();

  private tooltipEl: HTMLElement | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.hide());
  }

  @HostListener('mouseenter')
  @HostListener('focus')
  protected show(): void {
    const text = this.pgTooltip().trim();
    const host = this.elementRef.nativeElement;

    if (text === '' || (host as HTMLButtonElement).disabled) {
      return;
    }

    this.hide();

    const tip = this.document.createElement('div');
    tip.className = 'pg-tooltip';
    tip.setAttribute('role', 'tooltip');
    tip.textContent = text;
    this.document.body.appendChild(tip);

    const rect = host.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const gap = 8;
    const placeBelow = rect.top - tipRect.height - gap < 8;
    const top = placeBelow ? rect.bottom + gap : rect.top - tipRect.height - gap;
    const rawLeft = rect.left + rect.width / 2 - tipRect.width / 2;
    const maxLeft = Math.max(8, this.document.documentElement.clientWidth - tipRect.width - 8);
    const left = Math.min(Math.max(8, rawLeft), maxLeft);

    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
    tip.classList.add(placeBelow ? 'pg-tooltip--bottom' : 'pg-tooltip--top');
    this.tooltipEl = tip;
  }

  @HostListener('mouseleave')
  @HostListener('blur')
  @HostListener('click')
  protected hide(): void {
    if (this.tooltipEl !== null) {
      this.tooltipEl.remove();
      this.tooltipEl = null;
    }
  }
}
