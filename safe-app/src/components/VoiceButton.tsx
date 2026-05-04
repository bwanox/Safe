import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import { isVoiceNoticeShown, setVoiceNoticeShown } from '../services/storage';
import { useAppLanguage } from '../context/AppLanguageContext';

interface Props {
  onTranscription: (text: string) => void;
  disabled?: boolean;
}

export default function VoiceButton({ onTranscription, disabled }: Props) {
  const { preferredLanguage } = useAppLanguage();
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(0.6)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);
  const copy =
    preferredLanguage === 'english'
      ? {
          privacyTitle: 'Voice Privacy',
          privacyBody: 'Audio is transcribed to text and immediately deleted. Nothing is stored or sent to third parties.',
          cancel: 'Cancel',
          gotIt: 'Got it',
          voiceTitle: 'Voice Mode',
          voiceBody:
            'Voice transcription requires a Whisper API endpoint.\n\nSet up the /api/transcribe endpoint in the backend to enable this feature.\n\nThe UI, privacy controls, and animation are ready.',
          transcribing: 'Transcribing...',
          listening: 'Listening...',
        }
      : preferredLanguage === 'french'
        ? {
            privacyTitle: 'Confidentialite vocale',
            privacyBody: "L'audio est transforme en texte puis supprime aussitot. Rien n'est garde ni envoye a des tiers.",
            cancel: 'Annuler',
            gotIt: 'Compris',
            voiceTitle: 'Mode vocal',
            voiceBody:
              "La transcription vocale a besoin d'un endpoint Whisper.\n\nConfigure /api/transcribe dans le backend pour activer cette fonction.\n\nL'interface, la confidentialite et les animations sont pretes.",
            transcribing: 'Transcription...',
            listening: 'Ecoute...',
          }
        : {
            privacyTitle: 'Voice Privacy',
            privacyBody: 'Audio is transcribed to text and immediately deleted. Nothing is stored or sent to third parties.',
            cancel: 'Cancel',
            gotIt: 'Got it',
            voiceTitle: 'Voice Mode',
            voiceBody:
              'Voice transcription requires a Whisper API endpoint.\n\nSet up the /api/transcribe endpoint in the backend to enable this feature.\n\nThe UI, privacy controls, and animation are ready.',
            transcribing: 'Transcribing...',
            listening: 'Listening...',
          };

  useEffect(() => {
    if (isRecording) {
      pulseLoop.current = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(pulseAnim, {
              toValue: 1.4,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(pulseAnim, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(opacityAnim, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(opacityAnim, {
              toValue: 0.4,
              duration: 800,
              useNativeDriver: true,
            }),
          ]),
        ])
      );
      pulseLoop.current.start();
    } else {
      pulseLoop.current?.stop();
      pulseAnim.setValue(1);
      opacityAnim.setValue(0.6);
    }
    return () => {
      pulseLoop.current?.stop();
    };
  }, [isRecording]);

  const showPrivacyNotice = async () => {
    const shown = await isVoiceNoticeShown();
    if (!shown) {
      return new Promise<boolean>((resolve) => {
        Alert.alert(
          copy.privacyTitle,
          copy.privacyBody,
          [
            { text: copy.cancel, style: 'cancel', onPress: () => resolve(false) },
            {
              text: copy.gotIt,
              onPress: async () => {
                await setVoiceNoticeShown();
                resolve(true);
              },
            },
          ]
        );
      });
    }
    return true;
  };

  const handlePressIn = async () => {
    if (disabled || isTranscribing) return;

    const allowed = await showPrivacyNotice();
    if (!allowed) return;

    setIsRecording(true);

    // Note: Full speech recognition requires expo-speech-recognition or 
    // a native module. This implementation provides the UI framework.
    // The actual recording will use the platform's speech recognition.
    // For now, we simulate the hold-to-talk UX.
  };

  const handlePressOut = async () => {
    if (!isRecording) return;
    setIsRecording(false);
    setIsTranscribing(true);

    // Simulated transcription delay — replace with actual Whisper API call
    // In production: send audio to backend /api/transcribe endpoint
    setTimeout(() => {
      setIsTranscribing(false);
      // For demo: show that voice mode is ready for integration
      Alert.alert(
        copy.voiceTitle,
        copy.voiceBody,
        [{ text: 'OK' }]
      );
    }, 1500);
  };

  return (
    <View style={styles.container}>
      {isRecording && (
        <Animated.View
          style={[
            styles.pulseRing,
            {
              transform: [{ scale: pulseAnim }],
              opacity: opacityAnim,
            },
          ]}
        />
      )}
      <TouchableOpacity
        style={[
          styles.button,
          isRecording && styles.buttonRecording,
          isTranscribing && styles.buttonTranscribing,
          disabled && styles.buttonDisabled,
        ]}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || isTranscribing}
        activeOpacity={0.8}
      >
        {isTranscribing ? (
          <Text style={styles.transcribingText}>...</Text>
        ) : (
          <Ionicons
            name={isRecording ? 'radio' : 'mic'}
            size={18}
            color={isRecording ? COLORS.text : COLORS.textSecondary}
          />
        )}
      </TouchableOpacity>
      {isTranscribing && (
        <Text style={styles.statusText}>{copy.transcribing}</Text>
      )}
      {isRecording && (
        <Text style={styles.statusText}>{copy.listening}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pulseRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.danger,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonRecording: {
    backgroundColor: COLORS.danger,
  },
  buttonTranscribing: {
    backgroundColor: COLORS.surfaceLight,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  transcribingText: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    fontWeight: '700',
  },
  statusText: {
    position: 'absolute',
    top: -20,
    color: COLORS.textMuted,
    fontSize: 10,
    width: 80,
    textAlign: 'center',
  },
});
