import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { RecurringExpenseFormComponent } from '../components/recurring-expense-form/recurring-expense-form.component';
import { RecurringExpensesPageComponent } from './recurring-expenses-page.component';

describe('RecurringExpensesPageComponent', () => {
  let fixture: ComponentFixture<RecurringExpensesPageComponent>;
  let httpMock: HttpTestingController;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let notification: jasmine.SpyObj<NotificationService>;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const recurringExpense = {
    id: 'r1',
    categoryId: 'cat-1',
    description: 'Netflix',
    amount: 4990,
    frequency: 'monthly',
    startDate: '2026-01-10T00:00:00.000Z',
  };

  function dialogRefReturning(result: boolean | undefined): MatDialogRef<unknown, boolean> {
    return { afterClosed: () => of(result) } as unknown as MatDialogRef<unknown, boolean>;
  }

  function flushInitialLoads(): void {
    httpMock.expectOne((r) => r.url.endsWith('/recurring-expenses')).flush(okEnvelope({ recurringExpenses: [] }));
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
  }

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      imports: [RecurringExpensesPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: MatDialog, useValue: dialogSpy },
        { provide: NotificationService, useValue: notification },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RecurringExpensesPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads the full list and categories on init', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/recurring-expenses'));
    expect(req.request.method).toBe('GET');
    req.flush(okEnvelope({ recurringExpenses: [] }));
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
  });

  it('"New recurring expense" opens RecurringExpenseFormComponent in create mode', () => {
    fixture.detectChanges();
    flushInitialLoads();
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['openCreateDialog']();

    expect(dialogSpy.open).toHaveBeenCalledWith(
      RecurringExpenseFormComponent,
      jasmine.objectContaining({ data: { mode: 'create' } }),
    );
  });

  it('editing an item opens RecurringExpenseFormComponent in edit mode with that item', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense] }));
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['onEdit'](recurringExpense as never);

    expect(dialogSpy.open).toHaveBeenCalledWith(
      RecurringExpenseFormComponent,
      jasmine.objectContaining({ data: { mode: 'edit', recurringExpense } }),
    );
  });

  it('deleting: confirming the ConfirmDialog triggers DELETE and a success notification', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense] }));
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](recurringExpense as never);
    TestBed.flushEffects();

    expect(dialogSpy.open).toHaveBeenCalledWith(
      ConfirmDialogComponent,
      jasmine.objectContaining({ data: jasmine.any(Object) }),
    );

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/recurring-expenses/r1'));
    deleteReq.flush(okEnvelope(null));
    TestBed.flushEffects();

    httpMock
      .expectOne((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [] }));

    expect(notification.success).toHaveBeenCalledWith('Recurring expense deleted.');
  });

  it('deleting: canceling the ConfirmDialog never fires DELETE', () => {
    fixture.detectChanges();
    flushInitialLoads();
    dialogSpy.open.and.returnValue(dialogRefReturning(false));

    fixture.componentInstance['onDelete'](recurringExpense as never);

    httpMock.expectNone((r) => r.method === 'DELETE');
    expect(dialogSpy.open).toHaveBeenCalled();
  });

  it('deleting: a failed DELETE shows an error notification and leaves the list untouched', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(okEnvelope({ recurringExpenses: [recurringExpense] }));
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](recurringExpense as never);
    TestBed.flushEffects();

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/recurring-expenses/r1'));
    deleteReq.flush(
      { success: false, errors: [{ code: 'RECURRING_EXPENSE_NOT_FOUND', message: 'Not found.' }] },
      { status: 404, statusText: 'Not Found' },
    );
    TestBed.flushEffects();

    expect(notification.error).toHaveBeenCalled();
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/recurring-expenses'));
  });

  it('retry from the list refetches the list', () => {
    fixture.detectChanges();
    httpMock
      .expectOne((r) => r.url.endsWith('/recurring-expenses'))
      .flush(
        { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
        { status: 500, statusText: 'Internal Server Error' },
      );
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));

    fixture.componentInstance['store'].refresh();

    const req = httpMock.expectOne((r) => r.url.endsWith('/recurring-expenses'));
    expect(req.request.method).toBe('GET');
    req.flush(okEnvelope({ recurringExpenses: [] }));
  });
});
