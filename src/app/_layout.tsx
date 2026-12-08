import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  NunitoSans_400Regular,
  NunitoSans_500Medium,
  NunitoSans_600SemiBold,
  NunitoSans_700Bold,
  NunitoSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito-sans';
import { AppText } from '../components/ui/Typography';
import { SessionProvider, useSession } from '../context/SessionContext';
import { ToastProvider } from '../context/ToastContext';
import { colors } from '../theme/colors';

function AuthNavigationGuard({ children }: { children: React.ReactNode }) {
  const { activeUser } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const onAuthRoute = segments[0] === 'auth';
    if (!activeUser && !onAuthRoute) {
      router.replace('/auth');
    } else if (activeUser && onAuthRoute) {
      router.replace('/(tabs)');
    }
  }, [activeUser, router, segments]);

  return <>{children}</>;
}

function RootNavigator() {
  return (
    <AuthNavigationGuard>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="auth" options={{ animation: 'fade' }} />
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="shifts/[id]" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="staff" />
        <Stack.Screen name="branch-settings" />
        <Stack.Screen name="availability" />
        <Stack.Screen name="timesheet" />
      </Stack>
    </AuthNavigationGuard>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    NunitoSans_400Regular,
    NunitoSans_500Medium,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
    NunitoSans_800ExtraBold,
  });

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.fontLoading}>
          <View style={styles.brandMark}>
            <AppText style={styles.brandMarkText}>S</AppText>
          </View>
          <AppText style={styles.brandName}>shiftswap</AppText>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ToastProvider>
        <SessionProvider>
          <RootNavigator />
        </SessionProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fontLoading: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    gap: 10,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  brandName: {
    color: colors.textPrimary,
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
});
