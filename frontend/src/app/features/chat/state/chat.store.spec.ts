import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { ChatStore } from './chat.store';

describe('ChatStore', () => {
  let store: ChatStore;
  let httpMock: HttpTestingController;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ChatStore, provideHttpClient(withInterceptors([errorInterceptor])), provideHttpClientTesting()],
    });
    store = TestBed.inject(ChatStore);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('starts with an empty thread, not sending, no error', () => {
    expect(store.messages()).toEqual([]);
    expect(store.sending()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('appends the user message immediately, before the response arrives', () => {
    store.sendMessage('Hello');

    expect(store.messages().length).toBe(1);
    expect(store.messages()[0]).toEqual(jasmine.objectContaining({ role: 'user', text: 'Hello' }));
    expect(store.sending()).toBe(true);

    httpMock.expectOne((r) => r.method === 'POST' && r.url.endsWith('/chat')).flush(okEnvelope({ message: 'Hi!' }));
  });

  it('does nothing for a blank/whitespace-only message', () => {
    store.sendMessage('   ');

    expect(store.messages()).toEqual([]);
    httpMock.expectNone((r) => r.url.endsWith('/chat'));
  });

  it('sends the trimmed text as the request body', () => {
    store.sendMessage('  Hello there  ');

    const req = httpMock.expectOne((r) => r.url.endsWith('/chat'));
    expect(req.request.body).toEqual({ message: 'Hello there' });
    req.flush(okEnvelope({ message: 'Hi!' }));
  });

  it('appends the AI reply and clears sending on success', () => {
    store.sendMessage('Hello');
    httpMock.expectOne((r) => r.url.endsWith('/chat')).flush(okEnvelope({ message: 'Hi there!' }));

    expect(store.sending()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.messages().length).toBe(2);
    expect(store.messages()[1]).toEqual(jasmine.objectContaining({ role: 'assistant', text: 'Hi there!' }));
  });

  it('on failure: preserves the user message, sets error, clears sending', () => {
    store.sendMessage('Hello');
    httpMock
      .expectOne((r) => r.url.endsWith('/chat'))
      .flush(
        { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
        { status: 500, statusText: 'Internal Server Error' },
      );

    expect(store.sending()).toBe(false);
    expect(store.error()).toBeTruthy();
    expect(store.messages().length).toBe(1);
    expect(store.messages()[0].role).toBe('user');
  });

  it('retry() re-sends the last user message without duplicating it', () => {
    store.sendMessage('Hello');
    httpMock
      .expectOne((r) => r.url.endsWith('/chat'))
      .flush(
        { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
        { status: 500, statusText: 'Internal Server Error' },
      );
    expect(store.error()).toBeTruthy();

    store.retry();
    expect(store.sending()).toBe(true);
    expect(store.error()).toBeNull();

    const req = httpMock.expectOne((r) => r.url.endsWith('/chat'));
    expect(req.request.body).toEqual({ message: 'Hello' });
    req.flush(okEnvelope({ message: 'Hi, sorry about that!' }));

    expect(store.messages().length).toBe(2); // still just 1 user + 1 assistant
    expect(store.messages().filter((m) => m.role === 'user').length).toBe(1);
  });

  it('clear() resets messages, error and sending — no HTTP call', () => {
    store.sendMessage('Hello');
    httpMock
      .expectOne((r) => r.url.endsWith('/chat'))
      .flush(
        { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
        { status: 500, statusText: 'Internal Server Error' },
      );

    store.clear();

    expect(store.messages()).toEqual([]);
    expect(store.error()).toBeNull();
    expect(store.sending()).toBe(false);
    // No further request is made by clear() itself — httpMock.verify() in
    // afterEach already confirms nothing is left outstanding.
  });
});
