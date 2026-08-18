import { Component, ElementRef, ViewChild, effect, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ChatMessage } from '../../../../core/models';

// Presentational only — never calls the API directly. Auto-scrolls to the
// latest message/typing-indicator whenever `messages`/`sending` change;
// `scrollToBottom()` is `protected` specifically so specs can spy on it
// instead of asserting real pixel scroll positions (unreliable in a
// headless test DOM).
@Component({
  selector: 'app-chat-message-list',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './chat-message-list.component.html',
  styleUrl: './chat-message-list.component.scss',
})
export class ChatMessageListComponent {
  readonly messages = input<ChatMessage[]>([]);
  readonly sending = input(false);
  readonly error = input<string | null>(null);

  readonly retry = output<void>();

  @ViewChild('bottomAnchor') private bottomAnchor?: ElementRef<HTMLElement>;

  constructor() {
    effect(() => {
      // Read to establish the dependency — scroll whenever the thread
      // grows or the typing indicator appears/disappears.
      this.messages();
      this.sending();
      setTimeout(() => this.scrollToBottom());
    });
  }

  protected scrollToBottom(): void {
    this.bottomAnchor?.nativeElement.scrollIntoView({ block: 'end' });
  }
}
