import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { GoalFormComponent } from '../components/goal-form/goal-form.component';
import { GoalsPageComponent } from './goals-page.component';

describe('GoalsPageComponent', () => {
  let fixture: ComponentFixture<GoalsPageComponent>;
  let httpMock: HttpTestingController;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let notification: jasmine.SpyObj<NotificationService>;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const goal = { id: 'goal-1', type: 'vacation', targetAmount: 200000, planningMonth: 8, planningYear: 2026 };

  function dialogRefReturning(result: boolean | undefined): MatDialogRef<unknown, boolean> {
    return { afterClosed: () => of(result) } as unknown as MatDialogRef<unknown, boolean>;
  }

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      imports: [GoalsPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: MatDialog, useValue: dialogSpy },
        { provide: NotificationService, useValue: notification },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GoalsPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads the current period on init', () => {
    const now = new Date();
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/goals'));
    expect(req.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(req.request.params.get('year')).toBe(String(now.getFullYear()));
    req.flush(okEnvelope({ goals: [] }));
  });

  it('changing the period reloads with the new month/year', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [] }));

    fixture.componentInstance['onPeriodChange']('2027-02');

    const req = httpMock.expectOne((r) => r.url.endsWith('/goals'));
    expect(req.request.params.get('month')).toBe('2');
    expect(req.request.params.get('year')).toBe('2027');
    req.flush(okEnvelope({ goals: [] }));
  });

  it('"New goal" opens GoalFormComponent in create mode with the currently selected period', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));
    const now = new Date();

    fixture.componentInstance['openCreateDialog']();

    expect(dialogSpy.open).toHaveBeenCalledWith(
      GoalFormComponent,
      jasmine.objectContaining({
        data: { mode: 'create', period: { month: now.getMonth() + 1, year: now.getFullYear() } },
      }),
    );
  });

  it('editing a goal opens GoalFormComponent in edit mode with that goal', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['onEdit'](goal as never);

    expect(dialogSpy.open).toHaveBeenCalledWith(
      GoalFormComponent,
      jasmine.objectContaining({ data: { mode: 'edit', goal } }),
    );
  });

  it('deleting: confirming the ConfirmDialog triggers DELETE and a success notification', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](goal as never);
    TestBed.flushEffects();

    expect(dialogSpy.open).toHaveBeenCalledWith(ConfirmDialogComponent, jasmine.objectContaining({ data: jasmine.any(Object) }));

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/goals/goal-1'));
    deleteReq.flush(okEnvelope(null));
    TestBed.flushEffects();

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/goals')).flush(okEnvelope({ goals: [] }));

    expect(notification.success).toHaveBeenCalledWith('Goal deleted.');
  });

  it('deleting: canceling the ConfirmDialog never fires DELETE', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(false));

    fixture.componentInstance['onDelete'](goal as never);

    httpMock.expectNone((r) => r.method === 'DELETE');
    expect(dialogSpy.open).toHaveBeenCalled();
  });

  it('deleting: a failed DELETE (GOAL_NOT_FOUND) shows an error notification and leaves the list untouched', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/goals')).flush(okEnvelope({ goals: [goal] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](goal as never);
    TestBed.flushEffects();

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/goals/goal-1'));
    deleteReq.flush(
      { success: false, errors: [{ code: 'GOAL_NOT_FOUND', message: 'Goal not found.' }] },
      { status: 404, statusText: 'Not Found' },
    );
    TestBed.flushEffects();

    expect(notification.error).toHaveBeenCalled();
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/goals'));
  });

  it('retry from the list refetches the currently selected period', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/goals'))
      .flush({ success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] }, { status: 500, statusText: 'Internal Server Error' });

    fixture.componentInstance['store'].refresh();

    const req = httpMock.expectOne((r) => r.url.endsWith('/goals'));
    expect(req.request.method).toBe('GET');
    req.flush(okEnvelope({ goals: [] }));
  });
});
