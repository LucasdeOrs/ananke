import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ChatMessage } from '../../../../core/models';
import { ChatMessageListComponent } from './chat-message-list.component';

describe('ChatMessageListComponent', () => {
  let fixture: ComponentFixture<ChatMessageListComponent>;

  const messages: ChatMessage[] = [
    { id: 'm1', role: 'user', text: 'How much did I spend this month?', timestamp: '2026-08-01T00:00:00Z' },
    { id: 'm2', role: 'assistant', text: 'You spent R$1,200 so far.', timestamp: '2026-08-01T00:00:01Z' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChatMessageListComponent] }).compileComponents();
    fixture = TestBed.createComponent(ChatMessageListComponent);
  });

  it('renders user and assistant messages with distinct classes, in order', () => {
    fixture.componentRef.setInput('messages', messages);
    fixture.detectChanges();

    const bubbles: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.chat-message');
    expect(bubbles.length).toBe(2);
    expect(bubbles[0].classList).toContain('chat-message--user');
    expect(bubbles[0].textContent).toContain('How much did I spend this month?');
    expect(bubbles[1].classList).toContain('chat-message--assistant');
    expect(bubbles[1].textContent).toContain('You spent R$1,200 so far.');
  });

  it('shows a "Thinking…" indicator while sending', () => {
    fixture.componentRef.setInput('messages', messages);
    fixture.componentRef.setInput('sending', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.chat-message--pending')?.textContent).toContain('Thinking');
  });

  it('does not show the pending indicator when not sending', () => {
    fixture.componentRef.setInput('sending', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.chat-message--pending')).toBeFalsy();
  });

  it('shows the error state with a working retry action', () => {
    fixture.componentRef.setInput('error', 'Something went wrong.');
    fixture.detectChanges();

    const retrySpy = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retrySpy);

    const errorBlock = fixture.nativeElement.querySelector('.chat-message-list__error');
    expect(errorBlock.textContent).toContain('Something went wrong.');
    (errorBlock.querySelector('button') as HTMLButtonElement).click();

    expect(retrySpy).toHaveBeenCalled();
  });

  it('scrolls to the bottom whenever the message list changes', fakeAsync(() => {
    fixture.detectChanges();
    const scrollSpy = spyOn(fixture.componentInstance as never, 'scrollToBottom');

    fixture.componentRef.setInput('messages', messages);
    fixture.detectChanges();
    tick();

    expect(scrollSpy).toHaveBeenCalled();
  }));

  it('scrolls to the bottom when the typing indicator appears', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    const scrollSpy = spyOn(fixture.componentInstance as never, 'scrollToBottom');

    fixture.componentRef.setInput('sending', true);
    fixture.detectChanges();
    tick();

    expect(scrollSpy).toHaveBeenCalled();
  }));
});
