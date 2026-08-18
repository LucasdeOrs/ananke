import { Component, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NotificationService } from '../../../core/services/notification.service';
import { PageContainerComponent } from '../../../shared/components/page-container/page-container.component';
import { ChatInputComponent } from '../components/chat-input/chat-input.component';
import { ChatMessageListComponent } from '../components/chat-message-list/chat-message-list.component';
import { ChatStore } from '../state/chat.store';

// Orchestrator only — provides the feature-scoped ChatStore, wires
// ChatMessageListComponent/ChatInputComponent to it, decides when to show
// a toast. No HTTP, no message-formatting logic of its own.
//
// The per-turn failure is already shown inline (ChatMessageListComponent's
// error+retry state, driven by store.error()); this component additionally
// fires a one-time NotificationService.error() toast on the same
// sending()/error() edge-detection technique already used by
// ExpensesPageComponent/ProfilePageComponent, so a failure is noticeable
// immediately even if the user has scrolled away from the bottom of the
// thread — the inline state remains as the persistent retry affordance.
@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [PageContainerComponent, MatButtonModule, MatIconModule, ChatMessageListComponent, ChatInputComponent],
  providers: [ChatStore],
  templateUrl: './chat-page.component.html',
  styleUrl: './chat-page.component.scss',
})
export class ChatPageComponent {
  protected readonly store = inject(ChatStore);
  private readonly notification = inject(NotificationService);

  private wasSending = false;

  constructor() {
    effect(() => {
      const sending = this.store.sending();
      const error = this.store.error();
      if (this.wasSending && !sending && error) {
        this.notification.error(error);
      }
      this.wasSending = sending;
    });
  }

  protected onSend(text: string): void {
    this.store.sendMessage(text);
  }

  protected onRetry(): void {
    this.store.retry();
  }

  protected onClear(): void {
    this.store.clear();
  }
}
