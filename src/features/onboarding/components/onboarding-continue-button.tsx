import { Pressable, StyleSheet, Text, View } from 'react-native';

type OnboardingContinueButtonProps = {
  label: string;
  onPress: () => void;
  bottomInset: number;
};

export function OnboardingContinueButton({
  label,
  onPress,
  bottomInset,
}: OnboardingContinueButtonProps) {
  return (
    <View style={[styles.footer, { paddingBottom: Math.max(bottomInset, 12) }]}>
      <Pressable style={styles.button} onPress={onPress}>
        <Text style={styles.buttonText}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: '#eef3ef',
  },
  button: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#0a7ea4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
