import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { MedicationsProvider } from '@/src/features/medications/medications-context';
import { MissionsProvider } from '@/src/features/missions/missions-context';
import { OnboardingProvider } from '@/src/features/onboarding/onboarding-context';
import { WalkProvider } from '@/src/features/walk/walk-context';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <OnboardingProvider>
        <WalkProvider>
          <MedicationsProvider>
            <MissionsProvider>
              <Stack>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              </Stack>
            </MissionsProvider>
          </MedicationsProvider>
        </WalkProvider>
      </OnboardingProvider>
    </GestureHandlerRootView>
  );
}
