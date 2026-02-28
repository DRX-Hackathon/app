import { Redirect, type Href } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useOnboarding } from '@/src/features/onboarding/onboarding-context';

const STEP_ONE_ROUTE = '/(onboarding)/step-1' as Href;

export default function IndexScreen() {
  const { isHydrated, isCompleted } = useOnboarding();

  if (!isHydrated) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#0a7ea4" />
      </View>
    );
  }

  if (!isCompleted) {
    return <Redirect href={STEP_ONE_ROUTE} />;
  }

  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eef3ef',
  },
});
