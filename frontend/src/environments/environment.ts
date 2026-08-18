// Default/production environment. Swapped for environment.development.ts
// via the `development` build configuration's fileReplacements
// (see angular.json) — never hardcode the API URL in services, always read
// it from here.
export const environment = {
  production: true,
  apiBaseUrl: 'https://api.ananke.example.com/api/v1',
};
