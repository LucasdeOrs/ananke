import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { errorInterceptor } from '../../../core/interceptors/error.interceptor';
import { CategoriesService } from '../../../core/services/categories.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { CategoryFormComponent } from '../components/category-form/category-form.component';
import { CategoriesPageComponent } from './categories-page.component';

describe('CategoriesPageComponent', () => {
  let fixture: ComponentFixture<CategoriesPageComponent>;
  let httpMock: HttpTestingController;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let notification: jasmine.SpyObj<NotificationService>;
  let categoriesServiceRefresh: jasmine.Spy;

  const okEnvelope = (data: unknown) => ({ success: true, data, recommendations: [], warnings: [] });
  const category = { id: 'cat-1', name: 'Food' };

  function dialogRefReturning(result: boolean | undefined): MatDialogRef<unknown, boolean> {
    return { afterClosed: () => of(result) } as unknown as MatDialogRef<unknown, boolean>;
  }

  beforeEach(async () => {
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    notification = jasmine.createSpyObj('NotificationService', ['success', 'error']);
    categoriesServiceRefresh = jasmine.createSpy('refresh');

    await TestBed.configureTestingModule({
      imports: [CategoriesPageComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: MatDialog, useValue: dialogSpy },
        { provide: NotificationService, useValue: notification },
        { provide: CategoriesService, useValue: { refresh: categoriesServiceRefresh } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoriesPageComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads the category list on init', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/categories'));
    req.flush(okEnvelope({ categories: [category] }));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Food');
  });

  it('"New category" opens CategoryFormComponent in create mode with the page injector', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['openCreateDialog']();

    expect(dialogSpy.open).toHaveBeenCalledWith(
      CategoryFormComponent,
      jasmine.objectContaining({ data: { mode: 'create' } }),
    );
  });

  it('editing a category opens CategoryFormComponent in edit mode with that category', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(undefined));

    fixture.componentInstance['onEdit'](category);

    expect(dialogSpy.open).toHaveBeenCalledWith(
      CategoryFormComponent,
      jasmine.objectContaining({ data: { mode: 'edit', category } }),
    );
  });

  it('deleting: confirming the ConfirmDialog triggers DELETE, refreshes the cache, and shows a success notification', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](category);
    TestBed.flushEffects();

    expect(dialogSpy.open).toHaveBeenCalledWith(ConfirmDialogComponent, jasmine.objectContaining({ data: jasmine.any(Object) }));

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categories/cat-1'));
    deleteReq.flush(okEnvelope(null));
    TestBed.flushEffects();

    httpMock.expectOne((r) => r.method === 'GET' && r.url.endsWith('/categories')).flush(okEnvelope({ categories: [] }));

    expect(notification.success).toHaveBeenCalledWith('Category deleted.');
    expect(categoriesServiceRefresh).toHaveBeenCalled();
  });

  it('deleting: canceling the ConfirmDialog never fires DELETE', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(false));

    fixture.componentInstance['onDelete'](category);

    httpMock.expectNone((r) => r.method === 'DELETE');
    expect(dialogSpy.open).toHaveBeenCalled();
  });

  it('deleting: CATEGORY_IN_USE shows the backend\'s specific message, not a generic one', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](category);
    TestBed.flushEffects();

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categories/cat-1'));
    deleteReq.flush(
      {
        success: false,
        errors: [
          {
            code: 'CATEGORY_IN_USE',
            message: 'This category is used by existing expenses or budgets and cannot be deleted.',
            field: 'categoryId',
          },
        ],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    TestBed.flushEffects();

    expect(notification.error).toHaveBeenCalledWith(
      'This category is used by existing expenses or budgets and cannot be deleted.',
    );
    httpMock.expectNone((r) => r.method === 'GET' && r.url.endsWith('/categories'));
    expect(categoriesServiceRefresh).not.toHaveBeenCalled();
  });

  it('deleting: CATEGORY_IS_DEFAULT shows a distinct message from CATEGORY_IN_USE', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(okEnvelope({ categories: [category] }));
    dialogSpy.open.and.returnValue(dialogRefReturning(true));

    fixture.componentInstance['onDelete'](category);
    TestBed.flushEffects();

    const deleteReq = httpMock.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/categories/cat-1'));
    deleteReq.flush(
      {
        success: false,
        errors: [{ code: 'CATEGORY_IS_DEFAULT', message: 'Default categories cannot be deleted.', field: 'categoryId' }],
      },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    TestBed.flushEffects();

    expect(notification.error).toHaveBeenCalledWith('Default categories cannot be deleted.');
  });

  it('a failed load shows the error state without crashing', () => {
    fixture.detectChanges();
    httpMock.expectOne((r) => r.url.endsWith('/categories')).flush(
      { success: false, errors: [{ code: 'INTERNAL_ERROR', message: 'boom' }] },
      { status: 500, statusText: 'Internal Server Error' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();
  });
});
