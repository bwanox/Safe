import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getLastCrisis, clearLastCrisis, getSettings } from './storage';

const isWeb = Platform.OS === 'web';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestPermissions(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return false;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('safe-checkin', {
      name: 'SAFE Check-ins',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: undefined,
    });
  }

  return true;
}

export async function scheduleMorningCheckIn(crisisLevel: 'YELLOW' | 'RED'): Promise<void> {
  if (isWeb) return;
  const settings = await getSettings();
  if (!settings.notificationsEnabled) return;

  const hasPermission = await requestPermissions();
  if (!hasPermission) return;

  // Cancel any existing check-in
  await cancelMorningCheckIn();

  // Schedule for 9am next day
  const now = new Date();
  const tomorrow9am = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    9, 0, 0
  );

  const isLegal = crisisLevel === 'YELLOW';

  const messages = {
    emotional: {
      title: 'SAFE 🤍',
      body: 'Sbah lkhir. Kifach nta/nti? ☀️',
    },
    legal: {
      title: 'SAFE 🤍',
      body: 'Sbah lkhir. Wach tqda dak lmochkil? Ma khaskch tkoun wahdek. ☀️',
    },
  };

  const msg = isLegal ? messages.legal : messages.emotional;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: msg.title,
      body: msg.body,
      data: { type: 'morning_checkin', crisisLevel },
      ...(Platform.OS === 'android' && { channelId: 'safe-checkin' }),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: tomorrow9am,
    },
  });
}

export async function cancelMorningCheckIn(): Promise<void> {
  if (isWeb) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notif of scheduled) {
    if (notif.content.data?.type === 'morning_checkin') {
      await Notifications.cancelScheduledNotificationAsync(notif.identifier);
    }
  }
}

export async function scheduleDailyMoodCheckIn(): Promise<void> {
  if (isWeb) return;
  const settings = await getSettings();
  if (!settings.notificationsEnabled) return;

  const hasPermission = await requestPermissions();
  if (!hasPermission) return;

  // Cancel existing mood check-ins
  await cancelNotificationType('mood_checkin');

  // Schedule daily at 6pm
  const now = new Date();
  let today6pm = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0);
  if (now >= today6pm) {
    today6pm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 18, 0, 0);
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'SAFE 🤍',
      body: 'Kifach nta/nti lyoum?',
      data: { type: 'mood_checkin' },
      ...(Platform.OS === 'android' && { channelId: 'safe-checkin' }),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 18,
      minute: 0,
    },
  });
}

export async function scheduleMoodStreakMessage(): Promise<void> {
  if (isWeb) return;
  const settings = await getSettings();
  if (!settings.notificationsEnabled) return;

  const hasPermission = await requestPermissions();
  if (!hasPermission) return;

  await cancelNotificationType('mood_streak');

  const now = new Date();
  const tomorrow9am = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0, 0);

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'SAFE 🤍',
      body: 'Lhayat kadir 3liha. Walakin ana hna. Wash bghiti ntkelmu shwiya?',
      data: { type: 'mood_streak' },
      ...(Platform.OS === 'android' && { channelId: 'safe-checkin' }),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: tomorrow9am,
    },
  });
}

async function cancelNotificationType(type: string): Promise<void> {
  if (isWeb) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notif of scheduled) {
    if (notif.content.data?.type === type) {
      await Notifications.cancelScheduledNotificationAsync(notif.identifier);
    }
  }
}

export function addNotificationResponseListener(
  handler: (response: Notifications.NotificationResponse) => void
) {
  return Notifications.addNotificationResponseReceivedListener(handler);
}

// ─── Post-RED follow-up notifications (3-wave) ───

/**
 * Schedule the 8h, 24h, and 72h follow-up notifications after a RED session.
 * Call this when a RED-level session closes or goes inactive.
 */
export async function schedulePostCrisisFollowUps(): Promise<void> {
  if (isWeb) return;
  const settings = await getSettings();
  if (!settings.notificationsEnabled) return;

  const hasPermission = await requestPermissions();
  if (!hasPermission) return;

  await cancelFollowUpNotifications();

  const now = Date.now();

  const waves: Array<{
    offsetMs: number;
    type: string;
    titleDarija: string;
    bodyDarija: string;
  }> = [
    {
      offsetMs: 8 * 60 * 60 * 1000,
      type: 'followup_8h',
      titleDarija: 'SAFE 🤍',
      bodyDarija: 'Sb7 l kheir. Wash rqedti chwiya? Ana hna.',
    },
    {
      offsetMs: 24 * 60 * 60 * 1000,
      type: 'followup_24h',
      titleDarija: 'SAFE 🤍',
      bodyDarija: 'Kif dayr/dayra? Lbara7 kant fi bali.',
    },
    {
      offsetMs: 72 * 60 * 60 * 1000,
      type: 'followup_72h',
      titleDarija: 'SAFE 🤍',
      bodyDarija: 'Tlata d lyyam w mazal kf-nta/nti fi bali. Kif 7al?',
    },
  ];

  for (const wave of waves) {
    const triggerDate = new Date(now + wave.offsetMs);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: wave.titleDarija,
        body: wave.bodyDarija,
        data: { type: wave.type },
        ...(Platform.OS === 'android' && { channelId: 'safe-checkin' }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
  }
}

export async function cancelFollowUpNotifications(): Promise<void> {
  if (isWeb) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notif of scheduled) {
    const type = String(notif.content.data?.type ?? '');
    if (type.startsWith('followup_')) {
      await Notifications.cancelScheduledNotificationAsync(notif.identifier);
    }
  }
}
