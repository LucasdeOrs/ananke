// Single source of truth for the app's primary navigation — consumed by
// both the Sidebar (renders the links) and the Header (derives the current
// page title). Adding a route here does not add it to the Router; it only
// makes it navigable from these two places once its route already exists
// in app.routes.ts.
export interface NavigationItem {
  label: string;
  route: string;
  icon: string;
}
