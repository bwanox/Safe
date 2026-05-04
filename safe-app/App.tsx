import React, { useState, useEffect, useRef } from 'react';
import ChatScreen from './src/screens/ChatScreen';
import BetaAccessScreen from './src/screens/BetaAccessScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import ProfileSetupScreen from './src/screens/ProfileSetupScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import MoodCheckInScreen from './src/screens/MoodCheckInScreen';
import BreathingScreen from './src/screens/BreathingScreen';
import LegalCaseBuilderScreen from './src/screens/LegalCaseBuilderScreen';
import ScaleAnalysisScreen from './src/screens/ScaleAnalysisScreen';
import MemoryScreen from './src/screens/MemoryScreen';
import { AppLanguageProvider, useAppLanguage } from './src/context/AppLanguageContext';
import {
  isOnboardingDone,
  setOnboardingDone,
  hasUserProfile,
  saveUserProfile,
  getUserProfile,
  getSettings,
  getBetaAccess,
  saveBetaAccess,
  SupportedAppLanguage,
  UserProfile,
} from './src/services/storage';
import { HarmfulDecisionResult } from './src/utils/crisisDetector';
import { scheduleDailyMoodCheckIn, addNotificationResponseListener } from './src/services/notifications';

type Screen = 'loading' | 'beta_access' | 'onboarding' | 'profile_setup' | 'chat' | 'settings' | 'mood' | 'breathing' | 'legal_case' | 'scale' | 'memory';

export default function App() {
  return (
    <AppLanguageProvider>
      <AppNavigator />
    </AppLanguageProvider>
  );
}

function AppNavigator() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [openTrustedCircleComposer, setOpenTrustedCircleComposer] = useState(false);
  const [chatPreMessage, setChatPreMessage] = useState<string | undefined>();
  const [scaleCategory, setScaleCategory] = useState<HarmfulDecisionResult['category']>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const { preferredLanguage, setPreferredLanguage } = useAppLanguage();

  useEffect(() => {
    checkOnboarding();

    // Listen for notification taps
    const sub = addNotificationResponseListener((response) => {
      const data = response.notification.request.content.data;
      if (data?.type === 'mood_checkin') {
        setScreen('mood');
      } else if (data?.type === 'mood_streak' || data?.type === 'morning_checkin') {
        setScreen('chat');
      }
    });

    return () => sub.remove();
  }, []);

  const checkOnboarding = async () => {
    const settings = await getSettings();
    await setPreferredLanguage(settings.preferredLanguage);

    const betaAccess = await getBetaAccess();
    if (!betaAccess?.isAdult || !betaAccess.cloudProcessingConsent || !betaAccess.localStorageConsent || !betaAccess.legalInfoConsent) {
      setScreen('beta_access');
      return;
    }

    const done = await isOnboardingDone();
    if (!done) {
      setScreen('onboarding');
      return;
    }
    // Onboarding done - check if profile exists
    const profile = await getUserProfile();
    if (profile) setUserProfile(profile);
    const hasProfile = await hasUserProfile();
    setScreen(hasProfile ? 'chat' : 'profile_setup');
    if (hasProfile) scheduleDailyMoodCheckIn();
  };

  const handleOnboardingComplete = async () => {
    await setOnboardingDone();
    setScreen('profile_setup');
  };

  const handleProfileComplete = async (nickname: string, gender: string, age: string, context: string) => {
    await saveUserProfile({
      nickname: nickname || '',
      gender: gender as any,
      age,
      context,
      isMinor: false,
    });
    const profile = await getUserProfile();
    setUserProfile(profile);
    scheduleDailyMoodCheckIn();
    setScreen('chat');
  };

  if (screen === 'loading') return null;

  if (screen === 'beta_access') {
    return (
      <BetaAccessScreen
        onAccept={async (record) => {
          await saveBetaAccess(record);
          await setPreferredLanguage(record.preferredLanguage);
          setScreen('onboarding');
        }}
      />
    );
  }

  if (screen === 'onboarding') {
    return <OnboardingScreen onComplete={handleOnboardingComplete} />;
  }

  if (screen === 'profile_setup') {
    return <ProfileSetupScreen onComplete={handleProfileComplete} preferredLanguage={preferredLanguage} />;
  }

  if (screen === 'mood') {
    return (
      <MoodCheckInScreen
        onDismiss={() => setScreen('chat')}
        onOpenChat={(preMsg) => {
          setChatPreMessage(preMsg);
          setScreen('chat');
        }}
      />
    );
  }

  if (screen === 'breathing') {
    return (
      <BreathingScreen
        onClose={(askFollowUp) => {
          if (askFollowUp) {
            setChatPreMessage('__breathing_done__');
          }
          setScreen('chat');
        }}
      />
    );
  }

  if (screen === 'legal_case') {
    return <LegalCaseBuilderScreen onClose={() => setScreen('chat')} />;
  }

  if (screen === 'scale') {
    return (
      <ScaleAnalysisScreen
        onClose={() => setScreen('chat')}
        autoCategory={scaleCategory}
      />
    );
  }

  if (screen === 'memory') {
    return <MemoryScreen onClose={() => setScreen('chat')} />;
  }

  if (screen === 'settings') {
    return (
      <SettingsScreen
        onBack={() => {
          setOpenTrustedCircleComposer(false);
          setScreen('chat');
        }}
        openTrustedCircleComposer={openTrustedCircleComposer}
        onTrustedCircleComposerHandled={() => setOpenTrustedCircleComposer(false)}
      />
    );
  }

  return (
    <ChatScreen
      onOpenSettings={() => setScreen('settings')}
      onOpenTrustedCircle={() => {
        setOpenTrustedCircleComposer(true);
        setScreen('settings');
      }}
      onOpenBreathing={() => setScreen('breathing')}
      onOpenMood={() => setScreen('mood')}
      onOpenLegalCase={() => setScreen('legal_case')}
      onOpenScale={(category) => {
        setScaleCategory(category ?? null);
        setScreen('scale');
      }}
      onOpenMemory={() => setScreen('memory')}
      preMessage={chatPreMessage}
      onPreMessageConsumed={() => setChatPreMessage(undefined)}
      userProfile={userProfile}
    />
  );
}
