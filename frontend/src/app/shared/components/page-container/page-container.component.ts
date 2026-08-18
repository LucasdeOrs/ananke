import { Component, input } from '@angular/core';

// The structural wrapper every feature page uses: title/subtitle header,
// an optional actions slot, and a content area. Purely presentational — no
// HTTP, no ApiService, no business logic.
@Component({
  selector: 'app-page-container',
  standalone: true,
  templateUrl: './page-container.component.html',
  styleUrl: './page-container.component.scss',
})
export class PageContainerComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
