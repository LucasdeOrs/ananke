import { Routes } from '@angular/router';

// Every route is lazy-loaded. Each page renders PageContainer + EmptyState
// (Phase 2.1's shared design-system components) — routes and the visual
// pattern are real, but no feature page has real content yet.
export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/pages/dashboard-page.component').then((m) => m.DashboardPageComponent),
  },
  {
    path: 'expenses',
    loadComponent: () =>
      import('./features/expenses/pages/expenses-page.component').then((m) => m.ExpensesPageComponent),
  },
  {
    path: 'budgets',
    loadComponent: () => import('./features/budgets/pages/budgets-page.component').then((m) => m.BudgetsPageComponent),
  },
  {
    path: 'categories',
    loadComponent: () =>
      import('./features/categories/pages/categories-page.component').then((m) => m.CategoriesPageComponent),
  },
  {
    path: 'goals',
    loadComponent: () => import('./features/goals/pages/goals-page.component').then((m) => m.GoalsPageComponent),
  },
  {
    path: 'insights',
    loadComponent: () => import('./features/insights/pages/insights-page.component').then((m) => m.InsightsPageComponent),
  },
  {
    path: 'recurring-expenses',
    loadComponent: () =>
      import('./features/recurring-expenses/pages/recurring-expenses-page.component').then(
        (m) => m.RecurringExpensesPageComponent,
      ),
  },
  {
    path: 'planning',
    loadComponent: () =>
      import('./features/planning/pages/planning-page.component').then((m) => m.PlanningPageComponent),
  },
  {
    path: 'simulations',
    loadComponent: () =>
      import('./features/simulations/pages/simulations-page.component').then((m) => m.SimulationsPageComponent),
  },
  {
    path: 'profile',
    loadComponent: () => import('./features/profile/pages/profile-page.component').then((m) => m.ProfilePageComponent),
  },
  {
    path: 'chat',
    loadComponent: () => import('./features/chat/pages/chat-page.component').then((m) => m.ChatPageComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];
