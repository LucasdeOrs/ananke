// Used automatically by `ng serve` / `ng build --configuration development`
// (see angular.json fileReplacements). Matches the backend's dev port
// (backend/.env.example PORT=3001) and API prefix
// (backend main.ts app.setGlobalPrefix('api/v1')).
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:3001/api/v1',
};
