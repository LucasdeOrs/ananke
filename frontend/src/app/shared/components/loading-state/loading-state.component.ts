import { Component, computed, input } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

export type LoadingStateSize = 'small' | 'medium' | 'large';

const SPINNER_DIAMETER: Record<LoadingStateSize, number> = {
  small: 24,
  medium: 40,
  large: 64,
};

@Component({
  selector: 'app-loading-state',
  standalone: true,
  imports: [MatProgressSpinnerModule],
  templateUrl: './loading-state.component.html',
  styleUrl: './loading-state.component.scss',
})
export class LoadingStateComponent {
  readonly message = input<string>();
  readonly size = input<LoadingStateSize>('medium');

  readonly diameter = computed(() => SPINNER_DIAMETER[this.size()]);
}
