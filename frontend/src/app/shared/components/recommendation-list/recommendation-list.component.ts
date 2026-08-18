import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Recommendation, RecommendationSeverity } from '../../../core/models';

const SEVERITY_ICON: Record<RecommendationSeverity, string> = {
  critical: 'error',
  warning: 'warning',
  info: 'info',
};

// Purely presentational — renders exactly what the backend's Recommendation
// Engine already computed. Never fetches, derives, or invents a
// recommendation itself. Renders nothing when the array is empty (the
// common case: most periods have no alerts).
@Component({
  selector: 'app-recommendation-list',
  standalone: true,
  imports: [MatIconModule],
  templateUrl: './recommendation-list.component.html',
  styleUrl: './recommendation-list.component.scss',
})
export class RecommendationListComponent {
  readonly recommendations = input.required<Recommendation[]>();

  trackByRecommendation(_index: number, rec: Recommendation): string {
    return `${rec.type}-${rec.categoryId ?? ''}`;
  }

  iconFor(severity: RecommendationSeverity): string {
    return SEVERITY_ICON[severity];
  }
}
