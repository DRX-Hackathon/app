import { Redirect, type Href } from 'expo-router';

import { OnboardingStepFourScreen } from '@/src/features/onboarding/step-four-screen';
import { useOnboarding } from '@/src/features/onboarding/onboarding-context';

const STEP_THREE_ROUTE = '/(onboarding)/step-3' as Href;

export default function OnboardingStepFourRoute() {
  const { step3HasChronicConditions, step3SelectedConditions } = useOnboarding();

  if (step3HasChronicConditions === null) {
    return <Redirect href={STEP_THREE_ROUTE} />;
  }

  if (step3HasChronicConditions && step3SelectedConditions.length === 0) {
    return <Redirect href={STEP_THREE_ROUTE} />;
  }

  return <OnboardingStepFourScreen />;
}
