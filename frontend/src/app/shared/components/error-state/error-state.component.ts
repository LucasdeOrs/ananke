import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

// Deliberately agnostic of the HTTP layer — takes a plain string, not
// ApiError. A caller passes `apiError.friendlyMessage`, but this component
// never imports ApiError or ApiService itself.
@Component({
  selector: 'app-error-state',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './error-state.component.html',
  styleUrl: './error-state.component.scss',
})
export class ErrorStateComponent {
  readonly message = input.required<string>();
  readonly retryable = input(false);

  readonly retry = output<void>();
}
