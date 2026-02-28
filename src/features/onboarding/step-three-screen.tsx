import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { OnboardingContinueButton } from '@/src/features/onboarding/components/onboarding-continue-button';
import { OnboardingProgressBar } from '@/src/features/onboarding/components/onboarding-progress-bar';
import {
  useOnboarding,
  type ChronicConditionId,
} from '@/src/features/onboarding/onboarding-context';

type ConditionOption = {
  id: ChronicConditionId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const STEP_FOUR_ROUTE = '/(onboarding)/step-4' as Href;

const CONDITION_OPTIONS: ConditionOption[] = [
  { id: 'hypertension', label: 'Hipertensão', icon: 'pulse' },
  { id: 'diabetes', label: 'Diabetes', icon: 'water' },
  { id: 'heart-disease', label: 'Doença cardíaca', icon: 'heart-half' },
  { id: 'arthritis', label: 'Artrite', icon: 'walk' },
  { id: 'asthma', label: 'Asma', icon: 'fitness' },
  { id: 'cholesterol', label: 'Colesterol alto', icon: 'flask' },
  { id: 'osteoporosis', label: 'Osteoporose', icon: 'barbell' },
  { id: 'thyroid', label: 'Tireoide', icon: 'medkit' },
];

export function OnboardingStepThreeScreen() {
  const {
    step3HasChronicConditions,
    step3SelectedConditions,
    setStep3HasChronicConditions,
    toggleStep3Condition,
  } = useOnboarding();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [error, setError] = useState('');

  const listDisabled = step3HasChronicConditions !== true;
  const canContinue = useMemo(() => {
    if (step3HasChronicConditions === null) return false;
    if (step3HasChronicConditions === false) return true;
    return step3SelectedConditions.length > 0;
  }, [step3HasChronicConditions, step3SelectedConditions.length]);

  const onSelectHasConditions = (value: boolean) => {
    setStep3HasChronicConditions(value);
    if (error) setError('');
  };

  const onToggleCondition = (conditionId: ChronicConditionId) => {
    if (listDisabled) return;
    toggleStep3Condition(conditionId);
    if (error) setError('');
  };

  const onContinue = () => {
    if (!canContinue) {
      setError('Selecione sim/não e, se necessário, ao menos 1 condição.');
      return;
    }

    router.push(STEP_FOUR_ROUTE);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.body}>
          <OnboardingProgressBar currentStep={3} totalSteps={4} />

          <View style={styles.content}>
            <View style={styles.questionRow}>
              <View style={styles.avatarCard}>
                <Image
                  source={require('../../../assets/images/imagevelho.png')}
                  style={styles.avatarImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.title}>Você tem alguma condição crônica?</Text>
            </View>

            <View style={styles.binaryRow}>
              <Pressable
                style={[
                  styles.binaryCard,
                  step3HasChronicConditions === false ? styles.binaryCardSelected : undefined,
                ]}
                onPress={() => onSelectHasConditions(false)}>
                <View style={styles.binaryIconWrap}>
                  <Ionicons name="close" size={26} color="#98a2ab" />
                </View>
                <Text style={styles.binaryText}>Não</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.binaryCard,
                  step3HasChronicConditions === true ? styles.binaryCardSelected : undefined,
                ]}
                onPress={() => onSelectHasConditions(true)}>
                <View style={styles.binaryIconWrapSelected}>
                  <Ionicons name="checkmark" size={22} color="#ffffff" />
                </View>
                <Text style={styles.binaryText}>Sim</Text>
              </Pressable>
            </View>

            <Text style={styles.sectionLabel}>SELECIONE TODAS QUE SE APLICAM</Text>

            <View style={[styles.listContainer, listDisabled ? styles.listDisabled : undefined]}>
              <ScrollView
                style={styles.listScroll}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}>
                {CONDITION_OPTIONS.map((option) => {
                  const selected = step3SelectedConditions.includes(option.id);
                  return (
                    <Pressable
                      key={option.id}
                      style={[styles.conditionCard, selected ? styles.conditionCardSelected : undefined]}
                      onPress={() => onToggleCondition(option.id)}>
                      <View style={styles.conditionLeft}>
                        <View style={styles.conditionIconWrap}>
                          <Ionicons name={option.icon} size={18} color="#6f8f85" />
                        </View>
                        <Text style={styles.conditionLabel}>{option.label}</Text>
                      </View>
                      {selected ? (
                        <Ionicons name="checkmark-circle" size={20} color="#5b8a79" />
                      ) : (
                        <Ionicons name="add-circle" size={20} color="#c2c8ce" />
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>
        </View>

        <OnboardingContinueButton
          label="Continuar"
          onPress={onContinue}
          bottomInset={insets.bottom}
        />
      </View>
    </SafeAreaView>
  );
}

const sharedCardStyle: ViewStyle = {
  borderRadius: 24,
  borderWidth: 1,
  borderColor: '#dce3de',
  backgroundColor: '#f6f7f6',
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#eef3ef',
  },
  container: {
    flex: 1,
  },
  body: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  content: {
    flex: 1,
    marginTop: 14,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCard: {
    width: 62,
    height: 62,
    borderRadius: 12,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  title: {
    flex: 1,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '800',
    color: '#1f2b38',
  },
  binaryRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 12,
  },
  binaryCard: {
    ...sharedCardStyle,
    flex: 1,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  binaryCardSelected: {
    borderColor: '#6f9b8b',
    borderWidth: 2,
    backgroundColor: '#e8f0ec',
  },
  binaryIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#e0e4e8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  binaryIconWrapSelected: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#7ea394',
    alignItems: 'center',
    justifyContent: 'center',
  },
  binaryText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2d3743',
  },
  sectionLabel: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#6f8f85',
  },
  listContainer: {
    ...sharedCardStyle,
    marginTop: 10,
    flex: 1,
    minHeight: 120,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  listDisabled: {
    opacity: 0.5,
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    gap: 10,
    paddingBottom: 4,
  },
  conditionCard: {
    ...sharedCardStyle,
    height: 64,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  conditionCardSelected: {
    borderColor: '#5b8a79',
    borderWidth: 2,
    backgroundColor: '#e6efeb',
  },
  conditionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  conditionIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#d9e5df',
    alignItems: 'center',
    justifyContent: 'center',
  },
  conditionLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2c3642',
  },
  errorText: {
    marginTop: 10,
    color: '#c53f3f',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
