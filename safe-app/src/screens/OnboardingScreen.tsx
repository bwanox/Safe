import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  FlatList,
  TouchableOpacity,
  Animated,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { COLORS, SIZES } from '../constants/theme';
import Atmosphere from '../components/Atmosphere';
import { useAppLanguage } from '../context/AppLanguageContext';
import { SupportedAppLanguage } from '../services/storage';

const { width } = Dimensions.get('window');

interface OnboardingSlide {
  id: string;
  title: string;
  subtitle: string;
  body: string;
  smallNote?: string;
}

const COPY: Record<
  SupportedAppLanguage,
  {
    slides: OnboardingSlide[];
    skip: string;
    next: string;
    start: string;
    bottomNote: string;
  }
> = {
  english: {
    slides: [
      { id: '1', title: 'Welcome', subtitle: "I'm here with you.", body: '' },
      {
        id: '2',
        title: 'Your space',
        subtitle: 'A private place to pause.',
        body: 'This app is not a doctor.\nIt is not a lawyer.\nIt offers support and general information.',
        smallNote: 'Some messages go to the backend so SAFE can reply. Chat history stays local unless you delete it.',
      },
      {
        id: '3',
        title: 'Start',
        subtitle: 'You can begin simply.',
        body: "You don't need to explain everything.\nYou don't need the right words.\nJust start talking.",
        smallNote: 'No signup. No email.',
      },
    ],
    skip: 'Skip',
    next: 'Next',
    start: 'Start chatting',
    bottomNote: 'No signup. No email.',
  },
  french: {
    slides: [
      { id: '1', title: 'Bienvenue', subtitle: 'Je suis la avec toi.', body: '' },
      {
        id: '2',
        title: 'Ton espace',
        subtitle: 'Un endroit prive pour souffler.',
        body: "Cette appli n'est pas un medecin.\nCe n'est pas un avocat.\nElle donne du soutien et des infos generales.",
        smallNote: 'Certains messages passent par le backend pour que SAFE puisse repondre. L’historique reste local sauf si tu le supprimes.',
      },
      {
        id: '3',
        title: 'Commencer',
        subtitle: 'Tu peux commencer simplement.',
        body: "Tu n'as pas besoin d'expliquer tout.\nTu n'as pas besoin des mots parfaits.\nParle seulement.",
        smallNote: 'Pas de compte. Pas d’email.',
      },
    ],
    skip: 'Passer',
    next: 'Suivant',
    start: 'Commencer a parler',
    bottomNote: 'Pas de compte. Pas d’email.',
  },
  darija: {
    slides: [
      { id: '1', title: 'مرحبا', subtitle: 'Ana hna m3ak.', body: '' },
      {
        id: '2',
        title: 'Makan dyalek',
        subtitle: 'مكان ديالك',
        body: 'Had lapp mashi doktor.\nMashi mu7ami.\nKay3tik support w ma3loumat 3amma.',
        smallNote: 'Ba3d lmessages kaymchiw l backend bach SAFE yjawbek. Chat history katb9a local ila ma mshithash.',
      },
      {
        id: '3',
        title: 'Bda',
        subtitle: 'ابدأ',
        body: "Ma3ndeksh bash t3arraf b rasek.\nMa3ndeksh bash tfhemna klshi.\nGha hdr.",
        smallNote: 'Bli tsjil. Bli email.',
      },
    ],
    skip: 'Skip',
    next: 'Kmml',
    start: 'Bda lhdra',
    bottomNote: 'Bli tsjil. Bli email.',
  },
};

interface Props {
  onComplete: () => void;
}

export default function OnboardingScreen({ onComplete }: Props) {
  const { preferredLanguage } = useAppLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 2000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const copy = COPY[preferredLanguage] ?? COPY.darija;
  const slides = copy.slides;

  const handleNext = () => {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
      setCurrentIndex(currentIndex + 1);
    } else {
      onComplete();
    }
  };

  const handleSkip = () => {
    onComplete();
  };

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    { useNativeDriver: false }
  );

  const onMomentumScrollEnd = (e: any) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / width);
    setCurrentIndex(index);
  };

  const renderSlide = ({ item, index }: { item: OnboardingSlide; index: number }) => (
    <View style={[styles.slide, index === 0 && styles.slideFirst]}>
      {index === 0 && (
        <Animated.View style={[styles.glowCircle, { transform: [{ scale: pulseAnim }] }]}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconText}>S</Text>
          </View>
        </Animated.View>
      )}
      {index === 1 && (
        <View style={styles.iconCircle}>
          <Text style={styles.iconEmoji}>🛡️</Text>
        </View>
      )}
      {index === 2 && (
        <View style={styles.iconCircle}>
          <Text style={styles.iconEmoji}>🚪</Text>
        </View>
      )}
      <Text style={[styles.title, index === 0 && { marginTop: 32 }]}>{item.title}</Text>
      <Text style={[styles.subtitle, index === 0 && { marginBottom: 0 }]}>{item.subtitle}</Text>
      {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
      {item.smallNote && (
        <Text style={styles.smallNote}>{item.smallNote}</Text>
      )}
    </View>
  );

  const isLast = currentIndex === slides.length - 1;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <Atmosphere intensity="medium" />

      {!isLast && (
        <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
          <Text style={styles.skipText}>{copy.skip}</Text>
        </TouchableOpacity>
      )}

      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onMomentumScrollEnd={onMomentumScrollEnd}
        scrollEventThrottle={16}
      />

      {/* Dots */}
      <View style={styles.dotsContainer}>
        {slides.map((_, index) => {
          const inputRange = [
            (index - 1) * width,
            index * width,
            (index + 1) * width,
          ];
          const dotWidth = scrollX.interpolate({
            inputRange,
            outputRange: [6, 20, 6],
            extrapolate: 'clamp',
          });
          const dotOpacity = scrollX.interpolate({
            inputRange,
            outputRange: [0.3, 1, 0.3],
            extrapolate: 'clamp',
          });
          return (
            <Animated.View
              key={index}
              style={[
                styles.dot,
                { width: dotWidth, opacity: dotOpacity },
              ]}
            />
          );
        })}
      </View>

      {/* Bottom button */}
      <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
        <Text style={styles.nextButtonText}>
          {isLast ? copy.start : copy.next}
        </Text>
      </TouchableOpacity>
      {isLast && (
        <Text style={styles.bottomNote}>{copy.bottomNote}</Text>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  skipButton: {
    position: 'absolute',
    top: 56,
    right: 24,
    zIndex: 10,
  },
  skipText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  slide: {
    width,
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  slideFirst: {
    justifyContent: 'flex-start',
    paddingTop: '38%',
  },
  glowCircle: {
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: 'rgba(241, 183, 143, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  iconCircle: {
    width: 94,
    height: 94,
    borderRadius: 47,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
  },
  iconText: {
    color: COLORS.background,
    fontSize: 36,
    fontWeight: '700',
    marginBottom: 0,
  },
  iconEmoji: {
    fontSize: 36,
    marginBottom: 0,
  },
  title: {
    color: COLORS.text,
    fontSize: SIZES.xxxl,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: SIZES.xl,
    textAlign: 'center',
    marginBottom: 24,
  },
  body: {
    color: COLORS.textSecondary,
    fontSize: SIZES.md,
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 300,
  },
  smallNote: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 18,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    gap: 6,
  },
  dot: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.accent,
  },
  nextButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.accent,
    marginHorizontal: 24,
    marginBottom: 16,
    paddingVertical: 16,
    borderRadius: 24,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
  },
  nextButtonText: {
    color: COLORS.background,
    fontSize: SIZES.xl,
    fontWeight: '700',
  },
  bottomNote: {
    color: COLORS.textMuted,
    fontSize: SIZES.xs,
    textAlign: 'center',
    marginBottom: 30,
  },
});
