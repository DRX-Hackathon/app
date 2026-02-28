import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useOnboarding } from '@/src/features/onboarding/onboarding-context';

export default function DevToolsScreen() {
  const { resetOnboarding } = useOnboarding();

  const onResetOnboarding = () => {
    Alert.alert('Reset onboarding', 'Deseja limpar o fluxo inicial para testar do zero?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Resetar',
        style: 'destructive',
        onPress: resetOnboarding,
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Dev Tools</Text>
      <Text style={styles.subtitle}>Ferramentas de teste do app.</Text>

      {__DEV__ ? (
        <Pressable style={styles.resetButton} onPress={onResetOnboarding}>
          <Text style={styles.resetButtonText}>Reset onboarding (DEV)</Text>
        </Pressable>
      ) : (
        <Text style={styles.subtitle}>Disponível apenas em desenvolvimento.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#fff',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 16,
    color: '#555',
    textAlign: 'center',
  },
  resetButton: {
    marginTop: 14,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#b34747',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
});
