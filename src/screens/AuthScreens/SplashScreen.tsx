import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Image, StatusBar, Animated, Easing } from 'react-native';
import GlassCard from '../../components/ui/GlassCard';
import { colors, radius, spacing } from '../../theme/colors';

// Direction B splash: light-blue ambient circles + glass skeleton cards
// behind the centred logo. Visual only — when to leave this screen is
// decided by RootNavigator, exactly as before.
const SplashScreen = () => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 0.8,
      duration: 1800,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Ambient solid circles, partially off-screen */}
      <View pointerEvents="none" style={[styles.circle, styles.circleTop]} />
      <View pointerEvents="none" style={[styles.circle, styles.circleBottom]} />

      {/* Glass skeleton card aura */}
      <GlassCard pointerEvents="none" style={[styles.skeletonCard, styles.skeletonTop]}>
        <View style={[styles.skeletonLine, styles.skeletonLineWide]} />
        <View style={[styles.skeletonLine, styles.skeletonLineMid]} />
        <View style={[styles.skeletonLine, styles.skeletonLineNarrow]} />
      </GlassCard>
      <GlassCard pointerEvents="none" style={[styles.skeletonCard, styles.skeletonBottom]}>
        <View style={[styles.skeletonLine, styles.skeletonLineMid]} />
        <View style={[styles.skeletonLine, styles.skeletonLineWide]} />
      </GlassCard>

      <Image
        source={require('../../assets/logo.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.tagline}>READ · LEARN · FLY</Text>

      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
      </View>
      <Text style={styles.loadingText}>Loading FlyBook...</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  circle: {
    position: 'absolute',
    borderRadius: radius.pill,
  },
  circleTop: {
    width: 320,
    height: 320,
    top: -130,
    left: -110,
    backgroundColor: colors.blobBlue,
    opacity: 0.55,
  },
  circleBottom: {
    width: 280,
    height: 280,
    bottom: -120,
    right: -100,
    backgroundColor: colors.blobSky,
    opacity: 0.5,
  },
  skeletonCard: {
    position: 'absolute',
    width: 150,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  skeletonTop: {
    top: '16%',
    left: spacing.xl,
  },
  skeletonBottom: {
    bottom: '16%',
    right: spacing.xl,
  },
  skeletonLine: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.iconTile,
  },
  skeletonLineWide: { width: '100%' },
  skeletonLineMid: { width: '72%' },
  skeletonLineNarrow: { width: '48%' },
  logo: {
    width: 220,
    height: 100,
  },
  tagline: {
    marginTop: spacing.md,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 4,
    color: colors.textMuted,
  },
  progressTrack: {
    width: 180,
    height: 4,
    marginTop: spacing.xxl * 2,
    borderRadius: radius.pill,
    backgroundColor: colors.iconTile,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.sky,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 13,
    color: colors.textFaint,
  },
});

export default SplashScreen;
