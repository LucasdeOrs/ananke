import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { NotificationService } from '../../../core/services/notification.service';
import { ProfilePageComponent } from './profile-page.component';

describe('ProfilePageComponent', () => {
  let fixture: ComponentFixture<ProfilePageComponent>;
  let httpMock: HttpTestingController;
  let notification: jasmine.SpyObj<NotificationService>;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const profile = {
    monthlyIncome: 500000,
    investmentGoal: 100000,
    currency: 'BRL',
    timezone: 'America/Sao_Paulo',
    updatedAt: '2026-08-01T00:00:00Z',
  };

  beforeEach(async () => {
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      imports: [ProfilePageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: NotificationService, useValue: notification },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilePageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('fires a GET /profile on init', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/profile'));
    expect(req.request.method).toBe('GET');
    req.flush(okEnvelope(profile));
    fixture.detectChanges();
  });

  it('shows the loading state before the response arrives', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();

    httpMock.expectOne((r) => r.url.endsWith('/profile')).flush(okEnvelope(profile));
  });

  it('shows the error state on a failed GET, with a working retry', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/profile'))
      .flush(
        { success: false, errors: [{ code: 'FINANCIAL_PROFILE_NOT_FOUND', message: 'boom' }] },
        { status: 404, statusText: 'Not Found' },
      );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    httpMock.expectOne((r) => r.url.endsWith('/profile')).flush(okEnvelope(profile));
  });

  it('renders the form once the profile loads', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/profile')).flush(okEnvelope(profile));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-profile-form')).toBeTruthy();
  });

  it('save success: PUTs, updates the store from the response, and shows a success notification', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/profile')).flush(okEnvelope(profile));
    fixture.detectChanges();

    const request = { monthlyIncome: 600000, investmentGoal: 150000, currency: 'BRL', timezone: 'America/Sao_Paulo' };
    fixture.componentInstance['onSave'](request);
    TestBed.flushEffects(); // observes the intermediate saving=true state

    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/profile'));
    expect(putReq.request.body).toEqual(request);
    putReq.flush(okEnvelope({ ...profile, ...request }));
    TestBed.flushEffects();

    expect(notification.success).toHaveBeenCalledWith('Profile updated.');
    expect(fixture.componentInstance['store'].profile()).toEqual({ ...profile, ...request });
  });

  it('save failure without a field: shows an error notification, keeps the previous profile', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/profile')).flush(okEnvelope(profile));
    fixture.detectChanges();

    fixture.componentInstance['onSave']({ monthlyIncome: -100 });
    TestBed.flushEffects();
    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/profile'));
    putReq.flush(
      { success: false, errors: [{ code: 'VALIDATION_ERROR', message: 'monthlyIncome must not be less than 0' }] },
      { status: 400, statusText: 'Bad Request' },
    );
    TestBed.flushEffects();

    expect(notification.error).toHaveBeenCalled();
    expect(notification.success).not.toHaveBeenCalled();
    expect(fixture.componentInstance['store'].profile()).toEqual(profile);
  });

  it('save failure with a field: does NOT show a notification (handled inline by the form)', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/profile')).flush(okEnvelope(profile));
    fixture.detectChanges();

    fixture.componentInstance['onSave']({ currency: '' });
    const putReq = httpMock.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/profile'));
    putReq.flush(
      {
        success: false,
        errors: [{ code: 'INVALID_CURRENCY', message: 'currency must not be empty', field: 'currency' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );

    expect(notification.error).not.toHaveBeenCalled();
    expect(notification.success).not.toHaveBeenCalled();
  });
});
