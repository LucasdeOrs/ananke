import { NavigationItem } from '../models/navigation.model';

export const NAVIGATION_ITEMS: NavigationItem[] = [
  { label: 'Dashboard', route: '/dashboard', icon: 'dashboard' },
  { label: 'Expenses', route: '/expenses', icon: 'receipt_long' },
  { label: 'Budgets', route: '/budgets', icon: 'pie_chart' },
  { label: 'Categories', route: '/categories', icon: 'category' },
  { label: 'Goals', route: '/goals', icon: 'flag' },
  { label: 'Recurring Expenses', route: '/recurring-expenses', icon: 'autorenew' },
  { label: 'Planning', route: '/planning', icon: 'insights' },
  { label: 'Insights', route: '/insights', icon: 'query_stats' },
  { label: 'Simulations', route: '/simulations', icon: 'calculate' },
  { label: 'Profile', route: '/profile', icon: 'person' },
  { label: 'Chat', route: '/chat', icon: 'chat' },
];
