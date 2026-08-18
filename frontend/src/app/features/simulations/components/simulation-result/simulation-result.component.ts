import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { SimulationResult } from '../../../../core/models';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

// Presentational only — every figure comes straight from SimulationResult,
// never recalculated. `affordable` and `goalPreserved` are rendered as two
// independent indicators (approved Phase 2.7 decision) — the domain
// deliberately keeps them separate (a purchase can be affordable while
// still missing the investment goal). Budget impact uses a single
// mat-progress-bar reflecting the AFTER state only, with before/after
// values shown as plain text — not two bars.
@Component({
  selector: 'app-simulation-result',
  standalone: true,
  imports: [MatIconModule, MatProgressBarModule, MoneyPipe],
  templateUrl: './simulation-result.component.html',
  styleUrl: './simulation-result.component.scss',
})
export class SimulationResultComponent {
  readonly result = input.required<SimulationResult>();
}
