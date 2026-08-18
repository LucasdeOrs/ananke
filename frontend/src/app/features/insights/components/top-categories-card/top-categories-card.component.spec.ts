import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CategoryAmount } from '../../../../core/models';
import { CategoriesService } from '../../../../core/services/categories.service';
import { TopCategoriesCardComponent } from './top-categories-card.component';

registerLocaleData(localePt);

describe('TopCategoriesCardComponent', () => {
  let fixture: ComponentFixture<TopCategoriesCardComponent>;
  let httpMock: HttpTestingController;

  const categories: CategoryAmount[] = [
    { categoryId: 'cat-1', amount: 30000, percentageOfTotal: 60 },
    { categoryId: 'cat-2', amount: 20000, percentageOfTotal: 40 },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TopCategoriesCardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(TopCategoriesCardComponent);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('shows the loading state when loading', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-loading-state')).toBeTruthy();
  });

  it('shows the error state and emits retry on click', () => {
    fixture.componentRef.setInput('error', 'Something went wrong.');
    fixture.detectChanges();

    const retrySpy = jasmine.createSpy('retry');
    fixture.componentInstance.retry.subscribe(retrySpy);

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('app-error-state button');
    button.click();

    expect(retrySpy).toHaveBeenCalled();
  });

  it('shows the empty state when there is no spending', () => {
    fixture.componentRef.setInput('categories', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-empty-state')).toBeTruthy();
  });

  it('renders each category with amount, percentage, and a progress bar', () => {
    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('300,00');
    expect(text).toContain('60% of total');
    expect(fixture.nativeElement.querySelectorAll('mat-progress-bar').length).toBe(2);
  });

  it('resolves the real category name once CategoriesService has loaded', () => {
    const categoriesService = TestBed.inject(CategoriesService);
    categoriesService.load();
    httpMock
      .expectOne((r) => r.url.endsWith('/categories'))
      .flush({ success: true, data: { categories: [{ id: 'cat-1', name: 'Food' }] }, recommendations: [], warnings: [] });

    fixture.componentRef.setInput('categories', categories);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Food');
  });
});
