import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  StatusBar,
  SafeAreaView,
} from 'react-native';

type WelcomeScreenProps = {
  onComplete: () => void;
};

export function WelcomeScreen({ onComplete }: WelcomeScreenProps) {
  // Renamed for clarity: one for the zoom, one for the entire screen fade
  const logoScale = useRef(new Animated.Value(1)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current; 

  useEffect(() => {
    const animation = Animated.sequence([
      // 1. Zoom in the logo
      Animated.timing(logoScale, {
        toValue: 1.7,
        duration: 1400,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      // 2. Fade out the entire screen (logo + footer)
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 600,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]);

    animation.start(({ finished }) => {
      if (finished) {
        onComplete();
      }
    });

    return () => {
      animation.stop();
    };
  }, [logoScale, screenOpacity, onComplete]); // Added missing dependencies

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#1A1A1A"
      />

      {/* Wrapping the content in an Animated.View to fade everything out together */}
      <Animated.View style={[styles.container, { opacity: screenOpacity }]}>
        <Animated.Image
          source={require('../../assets/lgof.png')}
          resizeMode="contain"
          accessible={true}
          accessibilityLabel="App Logo"
          style={[
            styles.logo,
            { transform: [{ scale: logoScale }] },
          ]}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Built with ❤️ in India
          </Text>
          <Text style={styles.footerText}>
            by <Text style={styles.bold}>Sattwik Sarkar</Text>
          </Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#191919ff',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: 180,
    height: 180,
  },
  footer: {
    position: 'absolute',
    bottom: 48,
    alignItems: 'center',
  },
  footerText: {
    color: '#AAAAAA',
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
    textAlign: 'center',
    lineHeight: 20,
  },
  bold: {
    fontFamily: 'Poppins_600SemiBold',
    color: '#FFFFFF',
  },
});