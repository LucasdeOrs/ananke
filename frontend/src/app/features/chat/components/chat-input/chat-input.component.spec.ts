import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChatInputComponent } from './chat-input.component';

describe('ChatInputComponent', () => {
  let fixture: ComponentFixture<ChatInputComponent>;

  function textarea(): HTMLTextAreaElement {
    return fixture.nativeElement.querySelector('textarea');
  }

  function typeText(value: string): void {
    const el = textarea();
    el.value = value;
    el.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChatInputComponent] }).compileComponents();
    fixture = TestBed.createComponent(ChatInputComponent);
    fixture.detectChanges();
  });

  it('has maxlength 2000 on the textarea', () => {
    expect(textarea().maxLength).toBe(2000);
  });

  it('Enter (without Shift) sends and prevents the default newline', () => {
    typeText('Hello');
    const sendSpy = jasmine.createSpy('send');
    fixture.componentInstance.send.subscribe(sendSpy);

    const event = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false, cancelable: true });
    textarea().dispatchEvent(event);

    expect(sendSpy).toHaveBeenCalledWith('Hello');
    expect(event.defaultPrevented).toBe(true);
  });

  it('Shift+Enter does not send', () => {
    typeText('Hello');
    const sendSpy = jasmine.createSpy('send');
    fixture.componentInstance.send.subscribe(sendSpy);

    const event = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, cancelable: true });
    textarea().dispatchEvent(event);

    expect(sendSpy).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('does not send a blank/whitespace-only message', () => {
    typeText('   ');
    const sendSpy = jasmine.createSpy('send');
    fixture.componentInstance.send.subscribe(sendSpy);

    fixture.componentInstance['submit']();

    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('clears the field after an accepted send', () => {
    typeText('Hello');
    fixture.componentInstance['submit']();
    fixture.detectChanges();

    expect(fixture.componentInstance['text']()).toBe('');
    expect(textarea().value).toBe('');
  });

  it('disables the textarea and the send button while disabled=true', () => {
    fixture.componentRef.setInput('disabled', true);
    typeText('Hello');

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(textarea().disabled).toBe(true);
    expect(button.disabled).toBe(true);
  });

  it('does not emit send while disabled, even via submit()', () => {
    fixture.componentRef.setInput('disabled', true);
    typeText('Hello');
    const sendSpy = jasmine.createSpy('send');
    fixture.componentInstance.send.subscribe(sendSpy);

    fixture.componentInstance['submit']();

    expect(sendSpy).not.toHaveBeenCalled();
  });
});
