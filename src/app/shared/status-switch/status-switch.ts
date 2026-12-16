import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TooltipDirective } from '../tooltip/tooltip';

@Component({
  selector: 'app-status-switch',
  imports: [TooltipDirective],
  template: `<button
    type="button"
    class="pg-switch"
    [class.is-active]="checked()"
    [class.is-inactive]="!checked()"
    role="switch"
    [disabled]="disabled()"
    [attr.aria-checked]="checked()"
    [attr.aria-label]="ariaLabel()"
    [attr.data-action]="actionName()"
    [pgTooltip]="tooltip()"
    (click)="toggled.emit()"
  >
    <span class="pg-switch__track" aria-hidden="true">
      <span class="pg-switch__thumb"></span>
    </span>
  </button>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSwitch {
  readonly checked = input.required<boolean>();
  readonly disabled = input(false);
  readonly ariaLabel = input.required<string>();
  readonly actionName = input.required<string>();
  readonly tooltip = input('');
  readonly toggled = output<void>();
}
