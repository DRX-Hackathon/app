import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useMedications } from '@/src/features/medications/medications-context';
import { useMissions } from '@/src/features/missions/missions-context';
import { useOnboarding } from '@/src/features/onboarding/onboarding-context';
import { useWalk } from '@/src/features/walk/walk-context';

export default function DevToolsScreen() {
  const { resetOnboarding } = useOnboarding();
  const { resetMissionsState } = useMissions();
  const { resetMedications } = useMedications();
  const { resetWalk } = useWalk();

  const onResetAllStorage = () => {
    Alert.alert('Reset completo', 'Deseja limpar todo o AsyncStorage do app?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Resetar',
        style: 'destructive',
        onPress: async () => {
          try {
            await AsyncStorage.clear();
            resetOnboarding();
            resetMissionsState();
            resetMedications();
            resetWalk();
            Alert.alert('Concluído', 'Todo o storage assíncrono foi resetado.');
          } catch {
            Alert.alert('Erro', 'Não foi possível limpar o AsyncStorage.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Dev Tools</Text>
      <Text style={styles.subtitle}>Ferramentas de teste do app.</Text>

      {__DEV__ ? (
        <Pressable style={styles.resetButton} onPress={onResetAllStorage}>
          <Text style={styles.resetButtonText}>Reset AsyncStorage (DEV)</Text>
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
