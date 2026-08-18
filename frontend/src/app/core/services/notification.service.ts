import { Injectable, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

const DEFAULT_DURATION_MS = 4000;
const DISMISS_LABEL = 'Dismiss';

// Thin wrapper over MatSnackBar — small, deliberately dumb API. Nothing in
// this app calls it automatically (see core/interceptors/error.interceptor.ts,
// which only normalizes errors); every notification is a decision a
// feature makes explicitly.
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string, durationMs = DEFAULT_DURATION_MS): void {
    this.show(message, 'notification-success', durationMs);
  }

  error(message: string, durationMs = DEFAULT_DURATION_MS): void {
    this.show(message, 'notification-error', durationMs);
  }

  info(message: string, durationMs = DEFAULT_DURATION_MS): void {
    this.show(message, 'notification-info', durationMs);
  }

  private show(message: string, panelClass: string, durationMs: number): void {
    const config: MatSnackBarConfig = { duration: durationMs, panelClass };
    this.snackBar.open(message, DISMISS_LABEL, config);
  }
}
