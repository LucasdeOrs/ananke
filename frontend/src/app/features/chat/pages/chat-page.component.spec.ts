import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { NotificationService } from '../../../core/services/notification.service';
import { ChatPageComponent } from './chat-page.component';

describe('ChatPageComponent', () => {
  let fixture: ComponentFixture<ChatPageComponent>;
  let httpMock: HttpTestingController;
  let notification: jasmine.SpyObj<NotificationService>;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });

  function sendViaInput(text: string): void {
    const textarea: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const sendButton: HTMLButtonElement = fixture.nativeElement.querySelector('.chat-input__footer button');
    sendButton.click();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      imports: [ChatPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: NotificationService, useValue: notification },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('does not call the API until the user sends a message', () => {
    const pending = httpMock.match((r) => r.url.endsWith('/chat'));
    expect(pending.length).toBe(0);
  });

  it('POSTs the trimmed message to /chat', () => {
    sendViaInput('How much did I spend?');

    const req = httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/chat'));
    expect(req.request.body).toEqual({ message: 'How much did I spend?' });
    req.flush(okEnvelope({ message: 'You spent R$1,200 so far.' }));
  });

  it('success: renders both the user message and the AI reply', () => {
    sendViaInput('How much did I spend?');
    httpMock.expectOne((r) => r.url.endsWith('/chat')).flush(okEnvelope({ message: 'You spent R$1,200 so far.' }));
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('How much did I spend?');
    expect(text).toContain('You spent R$1,200 so far.');
  });

  it('validation error (400): shows an error notification, keeps the user message', () => {
    sendViaInput('Hi');
    const req = httpMock.expectOne((r) => r.url.endsWith('/chat'));
    req.flush(
      { success: false, errors: [{ code: 'VALIDATION_ERROR', message: 'message must not be empty' }] },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(notification.error).toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Hi');
  });

  it('rate limit (429): shows an error notification', () => {
    sendViaInput('Hello');
    const req = httpMock.expectOne((r) => r.url.endsWith('/chat'));
    req.flush(
      { success: false, errors: [{ code: 'RATE_LIMIT_EXCEEDED', message: 'slow down' }] },
      { status: 429, statusText: 'Too Many Requests' },
    );
    fixture.detectChanges();

    expect(notification.error).toHaveBeenCalled();
  });

  it('network error: shows an error notification without crashing', () => {
    sendViaInput('Hello');
    const req = httpMock.expectOne((r) => r.url.endsWith('/chat'));
    req.error(new ProgressEvent('error'), { status: 0 });
    fixture.detectChanges();

    expect(notification.error).toHaveBeenCalled();
  });

  it('retry from the message list resends the same text via the store', () => {
    sendViaInput('Hello');
    httpMock
      .expectOne((r) => r.url.endsWith('/chat'))
      .flush(
        { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
        { status: 500, statusText: 'Internal Server Error' },
      );
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.chat-message-list__error button') as HTMLButtonElement).click();

    const retryReq = httpMock.expectOne((r) => r.url.endsWith('/chat'));
    expect(retryReq.request.body).toEqual({ message: 'Hello' });
    retryReq.flush(okEnvelope({ message: 'All good now.' }));
  });

  it('"Clear conversation" empties the thread with no HTTP call', () => {
    sendViaInput('Hello');
    httpMock.expectOne((r) => r.url.endsWith('/chat')).flush(okEnvelope({ message: 'Hi!' }));
    fixture.detectChanges();

    const clearButton = Array.from(fixture.nativeElement.querySelectorAll('button')).find((btn) =>
      (btn as HTMLButtonElement).textContent?.includes('Clear conversation'),
    ) as HTMLButtonElement;
    clearButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance['store'].messages()).toEqual([]);
    httpMock.expectNone((r) => r.url.endsWith('/chat'));
  });
});
