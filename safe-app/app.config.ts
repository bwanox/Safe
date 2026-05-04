import type { ExpoConfig } from 'expo/config';
import appJson from './app.json';

const base = (appJson as { expo: ExpoConfig }).expo;
const appEnv = process.env.EXPO_PUBLIC_APP_ENV || 'development';
const apiBaseUrl =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (appEnv === 'production'
    ? 'https://api.safe.example.com'
    : appEnv === 'staging'
      ? 'https://staging-api.safe.example.com'
      : 'http://localhost:3001');

const config: ExpoConfig = {
  ...base,
  extra: {
    ...(base.extra || {}),
    appEnv,
    apiBaseUrl,
  },
};

export default config;
