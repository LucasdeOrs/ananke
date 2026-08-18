import { Component, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

const MAX_LENGTH = 2000;

// Presentational only. Deliberately no MatFormFieldModule — approved Phase
// 2.6 decision: a floating-label form field doesn't suit a chat input, and
// a plain <textarea> styled with the project's own tokens is cheaper.
// No ReactiveFormsModule either — a single local signal is enough for one
// field with no validators beyond maxlength, which the DOM already
// enforces via the `maxlength` attribute.
@Component({
  selector: 'app-chat-input',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './chat-input.component.html',
  styleUrl: './chat-input.component.scss',
})
export class ChatInputComponent {
  readonly disabled = input(false);
  readonly send = output<string>();

  protected readonly text = signal('');
  protected readonly maxLength = MAX_LENGTH;

  protected onInput(value: string): void {
    this.text.set(value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.submit();
    }
  }

  protected submit(): void {
    const trimmed = this.text().trim();
    if (!trimmed || this.disabled()) {
      return;
    }
    this.send.emit(trimmed);
    this.text.set('');
  }
}
