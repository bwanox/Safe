import Constants from 'expo-constants';
import { Platform } from 'react-native';

type DeploymentEnvironment = 'development' | 'staging' | 'production';

function resolveEnvironment(): DeploymentEnvironment {
  const configured = process.env.EXPO_PUBLIC_APP_ENV;
  if (configured === 'staging' || configured === 'production') return configured;
  return __DEV__ ? 'development' : 'production';
}

function inferLocalhostBaseUrl(): string {
  if (Platform.OS === 'web') {
    return 'http://localhost:3001';
  }
  return 'http://127.0.0.1:3001';
}

export function getApiBaseUrl(): string {
  const configured =
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    Constants.expoConfig?.extra?.apiBaseUrl;

  if (configured && typeof configured === 'string') {
    return configured.replace(/\/$/, '');
  }

  return inferLocalhostBaseUrl();
}

export function getAppEnvironment(): DeploymentEnvironment {
  return resolveEnvironment();
}

export function getClientVersion(): string {
  return Constants.expoConfig?.version || '1.0.0';
}
