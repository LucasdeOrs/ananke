import { MatSnackBar } from '@angular/material/snack-bar';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  beforeEach(() => {
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    TestBed.configureTestingModule({
      providers: [{ provide: MatSnackBar, useValue: snackBarSpy }],
    });

    service = TestBed.inject(NotificationService);
  });

  it('success() opens a snack bar with the success panel class', () => {
    service.success('Despesa criada');

    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Despesa criada',
      'Dismiss',
      jasmine.objectContaining({ panelClass: 'notification-success', duration: 4000 }),
    );
  });

  it('error() opens a snack bar with the error panel class', () => {
    service.error('Não foi possível salvar');

    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Não foi possível salvar',
      'Dismiss',
      jasmine.objectContaining({ panelClass: 'notification-error', duration: 4000 }),
    );
  });

  it('info() opens a snack bar with the info panel class', () => {
    service.info('Sincronizando...');

    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Sincronizando...',
      'Dismiss',
      jasmine.objectContaining({ panelClass: 'notification-info', duration: 4000 }),
    );
  });

  it('accepts a custom duration', () => {
    service.success('Ok', 1000);

    expect(snackBarSpy.open).toHaveBeenCalledWith('Ok', 'Dismiss', jasmine.objectContaining({ duration: 1000 }));
  });
});
