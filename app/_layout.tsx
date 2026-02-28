import { Stack } from 'expo-router';

import { MedicationsProvider } from '@/src/features/medications/medications-context';
import { MissionsProvider } from '@/src/features/missions/missions-context';
import { OnboardingProvider } from '@/src/features/onboarding/onboarding-context';
import { WalkProvider } from '@/src/features/walk/walk-context';

export default function RootLayout() {
  return (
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
  );
}
