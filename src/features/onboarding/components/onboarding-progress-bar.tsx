import { StyleSheet, Text, View } from 'react-native';

type OnboardingProgressBarProps = {
  currentStep: number;
  totalSteps: number;
};

export function OnboardingProgressBar({
  currentStep,
  totalSteps,
}: OnboardingProgressBarProps) {
  const safeTotal = totalSteps > 0 ? totalSteps : 1;
  const safeStep = Math.min(Math.max(currentStep, 1), safeTotal);
  const progressPercent = Math.round((safeStep / safeTotal) * 100);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.stepText}>{`ETAPA ${safeStep} DE ${safeTotal}`}</Text>
        <Text style={styles.progressText}>{`Progresso: ${progressPercent}%`}</Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(safeStep / safeTotal) * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#62776d',
  },
  progressText: {
    fontSize: 12,
    color: '#8ea197',
    fontWeight: '600',
  },
  track: {
    height: 10,
    borderRadius: 10,
    backgroundColor: '#dde7e1',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 10,
    backgroundColor: '#76a08e',
  },
});
