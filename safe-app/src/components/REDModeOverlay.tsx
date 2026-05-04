/**
 * RED Mode Overlay — Crisis Intervention UI
 * 
 * Design principles:
 * - Minimal cognitive load (one-step actions only)
 * - Large readable elements
 * - Calming dark colors (not alarming red)
 * - Bilingual labels (Darija + French/English)
 * - Cannot be accidentally dismissed
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
  Linking,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Try to import LinearGradient, fallback to View if not available
let LinearGradient: any = View;
try {
  LinearGradient = require('expo-linear-gradient').LinearGradient;
} catch {
  // LinearGradient not available, use solid background
}

const { height } = Dimensions.get('window');

// ============================================================================
// TYPES
// ============================================================================

interface REDModeOverlayProps {
  isVisible: boolean;
  onDismiss: () => void;
  onAction: (actionId: string, data?: any) => void;
  safetyPlanAvailable?: boolean;
  trustedContactsAvailable?: boolean;
  userName?: string;
}

interface ActionButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  titleDarija: string;
  subtitle?: string;
  color: string;
  onPress: () => void;
  priority?: number;
}

interface GroundingButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export const REDModeOverlay: React.FC<REDModeOverlayProps> = ({
  isVisible,
  onDismiss,
  onAction,
  safetyPlanAvailable = false,
  trustedContactsAvailable = false,
  userName,
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isVisible) {
      // Entrance animation
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 50,
          friction: 9,
          useNativeDriver: true,
        }),
      ]).start();

      // Gentle pulsing for the header
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [isVisible]);

  if (!isVisible) return null;

  const handleCall141 = () => {
    Alert.alert(
      '141 — Medical emergency',
      'Moroccan medical emergency/SAMU access. Use for urgent medical help.\n\nMossa3ada tibbiya مستعجلة.',
      [
        { text: 'Cancel / Là', style: 'cancel' },
        { 
          text: 'Call / 3yet', 
          onPress: () => {
            onAction('call_141');
            Linking.openURL('tel:141');
          }
        },
      ]
    );
  };

  const handleCall190 = () => {
    Alert.alert(
      '190 — Emergency / Tawari2',
      'Police emergency. Use only for immediate danger.\n\nDarak. Ghir f halat khatera.',
      [
        { text: 'Cancel / Là', style: 'cancel' },
        { 
          text: 'Call / 3yet', 
          style: 'destructive',
          onPress: () => {
            onAction('call_190');
            Linking.openURL('tel:190');
          }
        },
      ]
    );
  };

  const handleDismiss = () => {
    Alert.alert(
      'Hssen? / Are you sure?',
      "Are you safe to continue? We're still here if you need us.\n\nWash 7ess b laman? Mazal hna ila htajti.",
      [
        { 
          text: 'Stay here / B9a', 
          style: 'cancel',
          onPress: () => {} // Do nothing, stay in RED mode
        },
        { 
          text: "I'm okay / Hssen", 
          onPress: () => {
            Animated.timing(fadeAnim, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
            }).start(() => onDismiss());
          }
        },
      ]
    );
  };

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
      {/* Calming gradient background */}
      <LinearGradient
        colors={['#1a1a2e', '#16213e', '#0f3460']}
        style={StyleSheet.absoluteFillObject}
      />

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View 
          style={[
            styles.header,
            { transform: [{ translateY: slideAnim }] }
          ]}
        >
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <Ionicons name="heart" size={48} color="#e8a87c" />
          </Animated.View>
          <Text style={styles.headerTitle}>Ana hna m3ak</Text>
          <Text style={styles.headerSubtitle}>I'm here with you</Text>
          <Text style={styles.headerHint}>
            You're not alone / Mashi wa7dek
          </Text>
        </Animated.View>

        {/* Primary Actions */}
        <View style={styles.primarySection}>
          {safetyPlanAvailable && (
            <ActionButton
              icon="shield"
              title="My Safety Plan"
              titleDarija="Plani"
              subtitle="Your personal guide"
              color="#e8a87c"
              onPress={() => onAction('safety_plan')}
              priority={1}
            />
          )}

          {trustedContactsAvailable && (
            <ActionButton
              icon="person"
              title="Someone I Trust"
              titleDarija="Nssiti"
              subtitle="Reach out now"
              color="#6b8fd4"
              onPress={() => onAction('trusted_contact')}
              priority={2}
            />
          )}

          {/* Always show call 141 */}
          <ActionButton
            icon="call"
            title="Call 141"
            titleDarija="3yet 141"
            subtitle="Medical emergency / SAMU"
            color="#52b788"
            onPress={handleCall141}
            priority={3}
          />
        </View>

        {/* Emergency Numbers */}
        <View style={styles.emergencySection}>
          <Text style={styles.sectionLabel}>Tawari2 / Emergency</Text>
          <View style={styles.emergencyButtons}>
            <TouchableOpacity 
              style={styles.emergencyButton}
              onPress={handleCall190}
            >
              <Text style={styles.emergencyNumber}>190</Text>
              <Text style={styles.emergencyLabel}>Darak</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.emergencyButton}
              onPress={() => Linking.openURL('tel:150')}
            >
              <Text style={styles.emergencyNumber}>150</Text>
              <Text style={styles.emergencyLabel}>Pompiers</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Grounding */}
        <View style={styles.groundingSection}>
          <Text style={styles.sectionLabel}>Chi 7wayej daba / Quick grounding</Text>
          <View style={styles.groundingGrid}>
            <GroundingButton
              icon="water"
              label="Lma / Water"
              onPress={() => onAction('grounding_water')}
            />
            <GroundingButton
              icon="leaf"
              label="Nfees / Breathe"
              onPress={() => onAction('grounding_breathe')}
            />
            <GroundingButton
              icon="hand-left"
              label="Lmes / Touch"
              onPress={() => onAction('grounding_touch')}
            />
            <GroundingButton
              icon="ear"
              label="Sme3 / Listen"
              onPress={() => onAction('grounding_listen')}
            />
          </View>
        </View>

        {/* Dismiss button */}
        <TouchableOpacity 
          style={styles.dismissButton}
          onPress={handleDismiss}
        >
          <Text style={styles.dismissText}>Hssen / I'm okay now</Text>
          <Text style={styles.dismissHint}>Tap if you're feeling safer</Text>
        </TouchableOpacity>

        {/* Bottom padding */}
        <View style={styles.bottomPadding} />
      </ScrollView>
    </Animated.View>
  );
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

const ActionButton: React.FC<ActionButtonProps> = ({
  icon,
  title,
  titleDarija,
  subtitle,
  color,
  onPress,
}) => (
  <TouchableOpacity 
    style={[styles.actionButton, { borderColor: color }]}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View style={[styles.actionIconContainer, { backgroundColor: color + '20' }]}>
      <Ionicons name={icon} size={28} color={color} />
    </View>
    <View style={styles.actionTextContainer}>
      <Text style={styles.actionTitle}>{titleDarija}</Text>
      <Text style={[styles.actionSubtitle, { color }]}>{title}</Text>
      {subtitle && <Text style={styles.actionHint}>{subtitle}</Text>}
    </View>
    <Ionicons name="chevron-forward" size={24} color={color} />
  </TouchableOpacity>
);

const GroundingButton: React.FC<GroundingButtonProps> = ({ icon, label, onPress }) => (
  <TouchableOpacity 
    style={styles.groundingButton}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <Ionicons name={icon} size={24} color="#e8a87c" />
    <Text style={styles.groundingLabel}>{label}</Text>
  </TouchableOpacity>
);

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#ffffff',
    marginTop: 16,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  headerHint: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 12,
  },

  // Primary Actions
  primarySection: {
    gap: 12,
    marginBottom: 32,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  actionIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  actionTextContainer: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
  },
  actionSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 2,
  },
  actionHint: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 4,
  },

  // Emergency Section
  emergencySection: {
    marginBottom: 32,
  },
  sectionLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  emergencyButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  emergencyButton: {
    flex: 1,
    backgroundColor: 'rgba(232,88,88,0.15)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(232,88,88,0.3)',
    paddingVertical: 16,
    alignItems: 'center',
  },
  emergencyNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#e85858',
  },
  emergencyLabel: {
    fontSize: 12,
    color: 'rgba(232,88,88,0.8)',
    marginTop: 4,
  },

  // Grounding Section
  groundingSection: {
    marginBottom: 32,
  },
  groundingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  groundingButton: {
    width: '23%',
    aspectRatio: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  groundingLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 8,
    textAlign: 'center',
  },

  // Dismiss
  dismissButton: {
    alignSelf: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    marginTop: 16,
  },
  dismissText: {
    fontSize: 18,
    color: '#6b8fd4',
    fontWeight: '600',
    textAlign: 'center',
  },
  dismissHint: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
    textAlign: 'center',
    marginTop: 4,
  },

  bottomPadding: {
    height: 40,
  },
});

export default REDModeOverlay;
