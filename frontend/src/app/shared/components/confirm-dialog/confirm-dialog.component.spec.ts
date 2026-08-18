import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TestBed } from '@angular/core/testing';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<ConfirmDialogComponent, boolean>>;
  const data: ConfirmDialogData = { title: 'Delete expense', message: 'This cannot be undone.' };

  beforeEach(() => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);

    TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
    });
  });

  it('renders the title and message', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Delete expense');
    expect(fixture.nativeElement.textContent).toContain('This cannot be undone.');
  });

  it('confirm() closes the dialog with true', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();

    fixture.componentInstance.confirm();

    expect(dialogRefSpy.close).toHaveBeenCalledWith(true);
  });

  it('cancel() closes the dialog with false', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();

    fixture.componentInstance.cancel();

    expect(dialogRefSpy.close).toHaveBeenCalledWith(false);
  });

  it('clicking the confirm button calls confirm()', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();

    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    const confirmButton = buttons.find((b) => b.textContent?.includes('Confirm'));
    confirmButton?.click();

    expect(dialogRefSpy.close).toHaveBeenCalledWith(true);
  });

  it('uses custom labels when provided', () => {
    TestBed.overrideProvider(MAT_DIALOG_DATA, {
      useValue: { ...data, confirmLabel: 'Delete', cancelLabel: 'Keep' },
    });
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Delete');
    expect(fixture.nativeElement.textContent).toContain('Keep');
  });
});
