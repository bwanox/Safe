import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableWithoutFeedback,
  StyleSheet,
  Animated,
  StatusBar,
  Easing,
} from 'react-native';
import { COLORS } from '../constants/theme';
import { useAppLanguage } from '../context/AppLanguageContext';
import { SupportedAppLanguage } from '../services/storage';

interface Props {
  onClose: (askFollowUp: boolean) => void;
}

type Phase = 'inhale' | 'hold' | 'exhale';

const PHASE_COPY: Record<SupportedAppLanguage, Record<Phase, { duration: number; label: string }>> = {
  english: {
    inhale: { duration: 4000, label: 'Breathe in...' },
    hold: { duration: 4000, label: 'Hold...' },
    exhale: { duration: 6000, label: 'Breathe out...' },
  },
  french: {
    inhale: { duration: 4000, label: 'Inspire...' },
    hold: { duration: 4000, label: 'Retiens...' },
    exhale: { duration: 6000, label: 'Expire...' },
  },
  darija: {
    inhale: { duration: 4000, label: 'Shhem...' },
    hold: { duration: 4000, label: 'Hbes...' },
    exhale: { duration: 6000, label: 'Khrej...' },
  },
};

const DONE_COPY: Record<SupportedAppLanguage, string> = {
  english: 'That was good. How do you feel now?',
  french: 'C etait bien. Comment tu te sens maintenant ?',
  darija: 'Zwin. Kifach nta daba?',
};

const TARGET_CYCLES = 4;
const TOTAL_CYCLE_MS = 14000;

export default function BreathingScreen({ onClose }: Props) {
  const { preferredLanguage } = useAppLanguage();
  const [phase, setPhase] = useState<Phase>('inhale');
  const [cycleCount, setCycleCount] = useState(0);
  const [done, setDone] = useState(false);
  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const opacityAnim = useRef(new Animated.Value(0.2)).current;
  const textOpacity = useRef(new Animated.Value(1)).current;
  const doneOpacity = useRef(new Animated.Value(0)).current;

  const phaseConfig = PHASE_COPY[preferredLanguage] ?? PHASE_COPY.darija;

  useEffect(() => {
    runCycle();
  }, []);

  useEffect(() => {
    if (done) {
      Animated.timing(doneOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start();
    }
  }, [done]);

  const runCycle = () => {
    runPhase('inhale', () => {
      runPhase('hold', () => {
        runPhase('exhale', () => {
          setCycleCount((prev) => {
            const next = prev + 1;
            if (next >= TARGET_CYCLES) {
              setDone(true);
              setTimeout(() => onClose(true), 3000);
            } else {
              runCycle();
            }
            return next;
          });
        });
      });
    });
  };

  const runPhase = (p: Phase, onComplete: () => void) => {
    setPhase(p);

    Animated.sequence([
      Animated.timing(textOpacity, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(textOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();

    const config = phaseConfig[p];
    const targetScale = p === 'exhale' ? 0.6 : 1.0;
    const targetOpacity = p === 'inhale' ? 0.6 : p === 'hold' ? 0.5 : 0.2;

    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: targetScale,
        duration: config.duration,
        easing: p === 'exhale' ? Easing.out(Easing.cubic) : Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: targetOpacity,
        duration: config.duration,
        useNativeDriver: true,
      }),
    ]).start(() => onComplete());
  };

  return (
    <TouchableWithoutFeedback onPress={() => onClose(false)}>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.breathing} />

        <View style={styles.content}>
          {/* Breathing circle */}
          <View style={styles.circleContainer}>
            <Animated.View
              style={[
                styles.outerGlow,
                {
                  opacity: opacityAnim,
                  transform: [{ scale: Animated.multiply(scaleAnim, 1.35) }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.circle,
                {
                  opacity: Animated.add(opacityAnim, 0.2),
                  transform: [{ scale: scaleAnim }],
                },
              ]}
            />
          </View>

          {/* Phase label */}
          {!done && (
            <Animated.View style={[styles.labelContainer, { opacity: textOpacity }]}>
              <Text style={styles.phaseLabel}>{phaseConfig[phase].label}</Text>
            </Animated.View>
          )}

          {/* Done message */}
          {done && (
            <Animated.View style={[styles.labelContainer, { opacity: doneOpacity }]}>
              <Text style={styles.doneText}>{DONE_COPY[preferredLanguage] ?? DONE_COPY.darija}</Text>
            </Animated.View>
          )}

          {/* Cycle dots */}
          <View style={styles.dotsRow}>
            {Array.from({ length: TARGET_CYCLES }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.cycleDot,
                  i < cycleCount && styles.cycleDotActive,
                ]}
              />
            ))}
          </View>
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.breathing,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleContainer: {
    width: 260,
    height: 260,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 48,
  },
  outerGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: COLORS.accent,
  },
  circle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.accent,
  },
  labelContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  phaseLabel: {
    color: 'rgba(240,244,255,0.85)',
    fontSize: 24,
    fontWeight: '300',
    letterSpacing: 3,
  },
  doneText: {
    color: 'rgba(240,244,255,0.8)',
    fontSize: 20,
    fontWeight: '300',
    marginBottom: 6,
  },
  doneTextAr: {
    color: 'rgba(240,244,255,0.4)',
    fontSize: 16,
    writingDirection: 'rtl',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
    position: 'absolute',
    bottom: 80,
  },
  cycleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(240,244,255,0.15)',
  },
  cycleDotActive: {
    backgroundColor: COLORS.accent,
  },
});
