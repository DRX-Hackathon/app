import { Redirect, type Href } from 'expo-router';

import { OnboardingStepTwoScreen } from '@/src/features/onboarding/step-two-screen';
import { useOnboarding } from '@/src/features/onboarding/onboarding-context';

const STEP_ONE_ROUTE = '/(onboarding)/step-1' as Href;

export default function OnboardingStepTwoRoute() {
  const { step1AgeGroup } = useOnboarding();

  if (!step1AgeGroup) {
    return <Redirect href={STEP_ONE_ROUTE} />;
  }

  return <OnboardingStepTwoScreen />;
}
