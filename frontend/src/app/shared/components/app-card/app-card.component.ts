import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

// Thin wrapper over mat-card — adds only an optional title header on top
// of what mat-card already gives. Not a place to grow feature-specific
// logic; if a feature needs more than title + projected content, it should
// compose mat-card directly instead of extending this.
@Component({
  selector: 'app-card',
  standalone: true,
  imports: [MatCardModule],
  templateUrl: './app-card.component.html',
  styleUrl: './app-card.component.scss',
})
export class AppCardComponent {
  readonly title = input<string>();
}
