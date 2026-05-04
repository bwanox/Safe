import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { COLORS } from '../constants/theme';

interface Props {
  intensity?: 'soft' | 'medium' | 'deep';
}

export default function Atmosphere({ intensity = 'medium' }: Props) {
  const driftA = useRef(new Animated.Value(0)).current;
  const driftB = useRef(new Animated.Value(0)).current;
  const driftC = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const makeLoop = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(value, {
            toValue: 1,
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration,
            useNativeDriver: true,
          }),
        ])
      );

    const loops = [
      makeLoop(driftA, 8000),
      makeLoop(driftB, 10000),
      makeLoop(driftC, 12000),
    ];

    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, []);

  const opacity = intensity === 'soft' ? 0.55 : intensity === 'deep' ? 0.9 : 0.72;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      <View style={styles.base} />
      <Animated.View
        style={[
          styles.orb,
          styles.orbWarm,
          {
            opacity,
            transform: [
              {
                translateX: driftA.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-18, 18],
                }),
              },
              {
                translateY: driftA.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 24],
                }),
              },
              {
                scale: driftA.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.12],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          styles.orbCool,
          {
            opacity: opacity * 0.9,
            transform: [
              {
                translateX: driftB.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, -20],
                }),
              },
              {
                translateY: driftB.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -18],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          styles.orbLavender,
          {
            opacity: opacity * 0.7,
            transform: [
              {
                translateX: driftC.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 16],
                }),
              },
              {
                translateY: driftC.interpolate({
                  inputRange: [0, 1],
                  outputRange: [16, -12],
                }),
              },
            ],
          },
        ]}
      />
      <View style={styles.mesh} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.background,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbWarm: {
    width: 260,
    height: 260,
    top: -70,
    right: -40,
    backgroundColor: 'rgba(241, 183, 143, 0.12)',
  },
  orbCool: {
    width: 300,
    height: 300,
    left: -100,
    top: '28%',
    backgroundColor: 'rgba(123, 211, 200, 0.1)',
  },
  orbLavender: {
    width: 220,
    height: 220,
    bottom: -60,
    right: 30,
    backgroundColor: 'rgba(178, 183, 255, 0.08)',
  },
  mesh: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    borderColor: 'rgba(248, 242, 233, 0.02)',
    borderWidth: 0,
  },
});
