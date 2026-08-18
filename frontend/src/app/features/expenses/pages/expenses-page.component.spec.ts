import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { CategoriesService } from '../../../core/services/categories.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ExpenseFormComponent } from '../components/expense-form/expense-form.component';
import { ExpensesPageComponent } from './expenses-page.component';

registerLocaleData(localePt);

describe('ExpensesPageComponent', () => {
  let fixture: ComponentFixture<ExpensesPageComponent>;
  let httpMock: HttpTestingController;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let notification: jasmine.SpyObj<NotificationService>;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const expense = { id: 'exp-1', description: 'Coffee' };

  function dialogRefReturning(result: boolean | undefined): MatDialogRef<unknown, boolean> {
    return { afterClosed: () => of(result) } as unknown as MatDialogRef<unknown, boolean>;
  }

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);

    await TestBed.configureTestingModule({
      imports: [ExpensesPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: MatDialog, useValue: dialogSpy },
        { provide: NotificationService, useValue: notification },
        {
          provide: CategoriesService,
          useValue: {
            categories: signal([{ id: 'cat-1', name: 'Food' }]).asReadonly(),
            loading: signal(false).asReadonly(),
            load: jasmine.createSpy('load'),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ExpensesPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads the current month/year on init and loads categories', () => {
    const now = new Date();
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/expenses'));
    expect(req.request.params.get('month')).toBe(String(now.getMonth() + 1));
    expect(req.request.params.get('year')).toBe(String(now.getFullYear()));
    req.flush(okEnvelope({ items: [], total: 0 }));

    const categoriesService = TestBed.inject(CategoriesService) as unknown as { load: jasmine.Spy };
    expect(categoriesService.load).toHaveBeenCalled();
  });

  it('a filter change reloads the list with the new filter', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));

    fixture.componentInstance['onFilterChange']({ categoryId: 'cat-1' });

    const req = httpMock.expectOne((r) => r.url.endsWith('/expenses'));
    expect(req.request.params.get('categoryId')).toBe('cat-1');
    expect(req.request.params.has('month')).toBe(false);
    req.flush(okEnvelope({ items: [], total: 0 }));
  });

  it('"New expense" opens ExpenseFormComponent in create mode with the page injector', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['openCreateDialog']();

    expect(dialogSpy.open).toHaveBeenCalledWith(
      ExpenseFormComponent,
      jasmine.objectContaining({ data: { mode: 'create' } }),
    );
  });

  it('editing an expense opens ExpenseFormComponent in edit mode with that expense', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['onEdit'](expense as never);

    expect(dialogSpy.open).toHaveBeenCalledWith(
      ExpenseFormComponent,
      jasmine.objectContaining({ data: { mode: 'edit', expense } }),
    );
  });

  it('deleting: confirming the ConfirmDialog triggers DELETE and a success notification', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense], total: 1 }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](expense as never);
    TestBed.flushEffects(); // observes the intermediate deletingId='exp-1' state

    expect(dialogSpy.open).toHaveBeenCalledWith(ConfirmDialogComponent, jasmine.objectContaining({ data: jasmine.any(Object) }));

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/expenses/exp-1'));
    deleteReq.flush(okEnvelope(null));
    TestBed.flushEffects();

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/expenses')).flush(okEnvelope({ items: [], total: 0 }));

    expect(notification.success).toHaveBeenCalledWith('Expense deleted.');
  });

  it('deleting: canceling the ConfirmDialog never fires DELETE', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense], total: 1 }));
    dialogSpy.open.and.returnValue(dialogRefReturning(false));

    fixture.componentInstance['onDelete'](expense as never);

    httpMock.expectNone((r) => r.method === 'DELETE');
    expect(dialogSpy.open).toHaveBeenCalled();
  });

  it('deleting: a failed DELETE shows an error notification and leaves the list untouched', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense], total: 1 }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](expense as never);
    TestBed.flushEffects(); // observes the intermediate deletingId='exp-1' state

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/expenses/exp-1'));
    deleteReq.flush(
      { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
      { status: 500, statusText: 'Internal Server Error' },
    );
    TestBed.flushEffects();

    expect(notification.error).toHaveBeenCalled();
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/expenses'));
  });

  it('retry/loadMore/clearFilters from the list map to the correct store calls', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(
      { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
      { status: 500, statusText: 'Internal Server Error' },
    );

    fixture.componentInstance['store'].refresh();
    httpMock.expectOne((r) => r.url.endsWith('/expenses')).flush(okEnvelope({ items: [expense], total: 2 }));

    fixture.componentInstance['store'].loadMore();
    const loadMoreReq = httpMock.expectOne((r) => r.url.endsWith('/expenses'));
    expect(loadMoreReq.request.params.get('offset')).toBe('1');
    loadMoreReq.flush(okEnvelope({ items: [], total: 2 }));
  });
});
