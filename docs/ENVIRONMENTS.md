# SAFE Environments

## App environments
- `development`
  - `EXPO_PUBLIC_APP_ENV=development`
  - default API URL: `http://localhost:3001`
- `staging`
  - `EXPO_PUBLIC_APP_ENV=staging`
  - expected API URL from `EXPO_PUBLIC_API_BASE_URL`
- `production`
  - `EXPO_PUBLIC_APP_ENV=production`
  - expected API URL from `EXPO_PUBLIC_API_BASE_URL`

App runtime config is resolved through [safe-app/app.config.ts](/Users/bilalsahili/aiProjects/Safe/safe-app/app.config.ts:1) and exposed via `expo.extra`.

## Backend environments
- `APP_ENV=development`
- `APP_ENV=staging`
- `APP_ENV=production`

Backend origin restrictions are controlled by `ALLOWED_ORIGINS`.

## Required variables

### App
- `EXPO_PUBLIC_APP_ENV`
- `EXPO_PUBLIC_API_BASE_URL`

### Backend
- `APP_ENV`
- `PORT`
- `ALLOWED_ORIGINS`
- `GROQ_API_KEY`
- `OPENAI_API_KEY`
- `TAVILY_API_KEY`
- `ADMIN_PASSWORD`

## Release rule
Do not ship a build unless app and backend environment variables point to the same environment tier and the health/readiness endpoints have been checked against that tier.
