import { TestBed } from '@angular/core/testing';
import { Recommendation } from '../../../core/models';
import { RecommendationListComponent } from './recommendation-list.component';

describe('RecommendationListComponent', () => {
  function create(recommendations: Recommendation[]) {
    const fixture = TestBed.createComponent(RecommendationListComponent);
    fixture.componentRef.setInput('recommendations', recommendations);
    return fixture;
  }

  it('renders nothing when recommendations is empty', () => {
    const fixture = create([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.recommendation-list')).toBeNull();
  });

  it('renders one item per recommendation, with title and description', () => {
    const fixture = create([
      { type: 'BUDGET_WARNING', severity: 'warning', title: 'Nearing budget limit', description: 'Shopping is at 85%.' },
      { type: 'GOAL_AT_RISK', severity: 'warning', title: 'Investment goal at risk', description: 'Projected below target.' },
    ]);
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('.recommendation-list__item');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Nearing budget limit');
    expect(items[0].textContent).toContain('Shopping is at 85%.');
    expect(items[1].textContent).toContain('Investment goal at risk');
  });

  it('maps severity to the correct icon and modifier class', () => {
    const fixture = create([
      { type: 'BUDGET_EXCEEDED', severity: 'critical', title: 'Over budget', description: 'Shopping exceeded its limit.' },
      { type: 'BUDGET_WARNING', severity: 'warning', title: 'Nearing limit', description: 'Food is at 82%.' },
      { type: 'SAFE_TO_SPEND', severity: 'info', title: 'On track', description: 'No issues detected.' },
    ]);
    fixture.detectChanges();

    const items: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.recommendation-list__item');
    expect(items[0].classList).toContain('recommendation-list__item--critical');
    expect(items[0].querySelector('mat-icon')?.textContent).toContain('error');

    expect(items[1].classList).toContain('recommendation-list__item--warning');
    expect(items[1].querySelector('mat-icon')?.textContent).toContain('warning');

    expect(items[2].classList).toContain('recommendation-list__item--info');
    expect(items[2].querySelector('mat-icon')?.textContent).toContain('info');
  });

  it('only shows suggestedAction when present', () => {
    const fixture = create([
      { type: 'BUDGET_WARNING', severity: 'warning', title: 'Nearing limit', description: 'Food is at 82%.' },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.recommendation-list__action')).toBeNull();

    const fixture2 = create([
      {
        type: 'BUDGET_WARNING',
        severity: 'warning',
        title: 'Nearing limit',
        description: 'Food is at 82%.',
        suggestedAction: 'Consider reducing spending in this category.',
      },
    ]);
    fixture2.detectChanges();
    expect(fixture2.nativeElement.querySelector('.recommendation-list__action')?.textContent).toContain(
      'Consider reducing spending',
    );
  });
});
