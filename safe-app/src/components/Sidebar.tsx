import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  Animated,
  Dimensions,
  PanResponder,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../constants/theme';
import { CrisisLevel } from '../utils/crisisDetector';
import { useAppLanguage } from '../context/AppLanguageContext';
import { SupportedAppLanguage } from '../services/storage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SIDEBAR_WIDTH = SCREEN_WIDTH * 0.78;

interface MenuItem {
  id: string;
  icon: string;
  label: string;
  subLabel: string;
  onPress: () => void;
  isEmoji?: boolean;
}

const COPY: Record<
  SupportedAppLanguage,
  {
    badge: string;
    identityTitle: string;
    crisisLabel: string;
    menu: {
      memory: [string, string];
      scale: [string, string];
      legal: [string, string];
      breathing: [string, string];
    };
  }
> = {
  english: {
    badge: 'SAFE PRIVATE BETA',
    identityTitle: 'SAFE',
    crisisLabel: 'Checking in',
    menu: {
      memory: ['Who I Am', 'Personal memory'],
      scale: ['Scale Analysis', 'Think it through'],
      legal: ['Case File', 'Legal support'],
      breathing: ['Breathing Room', 'Slow down'],
    },
  },
  french: {
    badge: 'SAFE BETA PRIVEE',
    identityTitle: 'SAFE',
    crisisLabel: 'Je suis avec toi',
    menu: {
      memory: ['Qui je suis', 'Memoire personnelle'],
      scale: ['Analyse', 'Reflechir ensemble'],
      legal: ['Dossier', 'Soutien legal'],
      breathing: ['Respiration', 'Ralentir'],
    },
  },
  darija: {
    badge: 'SAFE PRIVATE BETA',
    identityTitle: 'sa7bek SAFE',
    crisisLabel: 'Wash bkhir?',
    menu: {
      memory: ['من أنا', 'Who I Am'],
      scale: ['الميزان', 'Scale Analysis'],
      legal: ['ملف قضيتي', 'Case File'],
      breathing: ['Rta7 shwiya', 'Breathing Room'],
    },
  },
};

interface Props {
  visible: boolean;
  onClose: () => void;
  userCode: string;
  crisisLevel: CrisisLevel;
  activeScreen?: string;
  onOpenMemory: () => void;
  onOpenScale: () => void;
  onOpenLegalCase: () => void;
  onOpenBreathing: () => void;
}

export default function Sidebar({
  visible,
  onClose,
  userCode,
  crisisLevel,
  activeScreen,
  onOpenMemory,
  onOpenScale,
  onOpenLegalCase,
  onOpenBreathing,
}: Props) {
  const { preferredLanguage } = useAppLanguage();
  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const copy = COPY[preferredLanguage] ?? COPY.darija;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -SIDEBAR_WIDTH,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dx < -10 && Math.abs(gesture.dy) < Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) => {
        if (gesture.dx < 0) {
          slideAnim.setValue(gesture.dx);
          overlayOpacity.setValue(1 + gesture.dx / SIDEBAR_WIDTH);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx < -80 || gesture.vx < -0.5) {
          onClose();
        } else {
          Animated.parallel([
            Animated.timing(slideAnim, {
              toValue: 0,
              duration: 200,
              useNativeDriver: true,
            }),
            Animated.timing(overlayOpacity, {
              toValue: 1,
              duration: 200,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    })
  ).current;

  const handleNav = (action: () => void) => {
    onClose();
    setTimeout(action, 280);
  };

  const menuItems: MenuItem[] = [
    { id: 'memory', icon: '🪞', label: copy.menu.memory[0], subLabel: copy.menu.memory[1], onPress: () => handleNav(onOpenMemory), isEmoji: true },
    { id: 'scale', icon: '⚖️', label: copy.menu.scale[0], subLabel: copy.menu.scale[1], onPress: () => handleNav(onOpenScale), isEmoji: true },
    { id: 'legal', icon: '📁', label: copy.menu.legal[0], subLabel: copy.menu.legal[1], onPress: () => handleNav(onOpenLegalCase), isEmoji: true },
    { id: 'breathing', icon: '🍃', label: copy.menu.breathing[0], subLabel: copy.menu.breathing[1], onPress: () => handleNav(onOpenBreathing), isEmoji: true },
  ];


  if (!visible) return null;

  return (
    <View style={styles.root}>
      {/* Overlay */}
      <TouchableWithoutFeedback onPress={onClose}>
        <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]} />
      </TouchableWithoutFeedback>

      {/* Sidebar panel */}
      <Animated.View
        style={[styles.sidebar, { transform: [{ translateX: slideAnim }] }]}
        {...panResponder.panHandlers}
      >
        <View style={styles.glowTop} />
        <View style={styles.glowBottom} />
        {/* Header */}
        <View style={styles.sidebarHeader}>
          <Text style={styles.badge}>{copy.badge}</Text>
          <View style={styles.avatarRing}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>S</Text>
            </View>
          </View>
          <View style={styles.codeRow}>
            <Text style={styles.identityTitle}>{copy.identityTitle}</Text>
            <Text style={styles.codeText}>code — {userCode || '...'}</Text>
            {crisisLevel !== 'GREEN' && (
              <View style={styles.crisisRow}>
                <View
                  style={[
                    styles.crisisDot,
                    {
                      backgroundColor:
                        crisisLevel === 'RED' ? COLORS.danger : COLORS.warning,
                    },
                  ]}
                />
                <Text style={styles.crisisLabel}>{copy.crisisLabel}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Menu items */}
        <View style={styles.menuSection}>
          {menuItems.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.menuItem, isActive && styles.menuItemActive]}
                onPress={item.onPress}
                activeOpacity={0.7}
              >
                {item.isEmoji ? (
                  <Text style={styles.menuEmoji}>{item.icon}</Text>
                ) : (
                  <Ionicons
                    name={item.icon as any}
                    size={20}
                    color={isActive ? COLORS.accent : COLORS.textMuted}
                  />
                )}
                <View style={styles.menuTextGroup}>
                  <Text style={[styles.menuLabel, isActive && styles.menuLabelActive]}>
                    {item.label}
                  </Text>
                  <Text style={styles.menuSubLabel}>{item.subLabel}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    elevation: 100,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.overlay,
  },
  sidebar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: SIDEBAR_WIDTH,
    backgroundColor: 'rgba(8, 18, 31, 0.98)',
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    overflow: 'hidden',
  },
  glowTop: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    top: -40,
    right: -20,
    backgroundColor: 'rgba(241, 183, 143, 0.12)',
  },
  glowBottom: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    bottom: -70,
    left: -70,
    backgroundColor: 'rgba(123, 211, 200, 0.08)',
  },
  sidebarHeader: {
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: 28,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  badge: {
    color: COLORS.textMuted,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  avatarRing: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: 'rgba(241, 183, 143, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: {
    color: COLORS.background,
    fontSize: 28,
    fontWeight: '700',
  },
  codeRow: {
    alignItems: 'center',
    gap: 4,
  },
  identityTitle: {
    color: COLORS.text,
    fontSize: SIZES.lg,
    fontWeight: '700',
  },
  codeText: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  crisisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  crisisDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  crisisLabel: {
    color: COLORS.accent,
    fontSize: 12,
  },
  menuSection: {
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
    borderRadius: 22,
    marginVertical: 4,
  },
  menuItemActive: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  menuEmoji: {
    fontSize: 20,
    width: 28,
    textAlign: 'center',
  },
  menuTextGroup: {
    flex: 1,
  },
  menuLabel: {
    color: COLORS.text,
    fontSize: SIZES.md,
    writingDirection: 'rtl',
    fontWeight: '600',
  },
  menuLabelActive: {
    color: COLORS.accentSoft,
  },
  menuSubLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 3,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 20,
    marginVertical: 4,
  },
});
