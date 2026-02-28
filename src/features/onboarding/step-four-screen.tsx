import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMissions } from '@/src/features/missions/missions-context';
import { useOnboarding } from '@/src/features/onboarding/onboarding-context';

export function OnboardingStepFourScreen() {
  const { step1Name, setStep1Name, markOnboardingCompleted } = useOnboarding();
  const { resetMissionsState } = useMissions();
  const [isPromptVisible, setIsPromptVisible] = useState(false);
  const [nameInput, setNameInput] = useState(step1Name);
  const [showError, setShowError] = useState(false);

  const openPrompt = () => {
    setNameInput(step1Name);
    setShowError(false);
    setIsPromptVisible(true);
  };

  const onConfirmName = () => {
    const safeName = nameInput.trim();

    if (!safeName) {
      setShowError(true);
      return;
    }

    setStep1Name(safeName);
    resetMissionsState();
    setIsPromptVisible(false);
    markOnboardingCompleted();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <Text style={styles.title}>Olá! 👋</Text>
        <Text style={styles.subtitle}>Seu novo companheiro está aqui para ajudar.</Text>

        <View style={styles.imageCard}>
          <Image
            source={require('../../../assets/images/imagevelho.png')}
            style={styles.companionImage}
            resizeMode="contain"
          />
        </View>

        <View style={styles.questionCard}>
          <Text style={styles.questionTitle}>Como devemos chamar seu companheiro?</Text>

          <Pressable style={styles.nameButton} onPress={openPrompt}>
            <Ionicons name="pencil" size={18} color="#ffffff" />
            <Text style={styles.nameButtonText}>DIGITE SEU NOME</Text>
          </Pressable>

          {step1Name ? <Text style={styles.savedNameText}>Nome salvo: {step1Name}</Text> : null}
        </View>
      </View>

      <Modal
        visible={isPromptVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsPromptVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Digite seu nome</Text>
            <TextInput
              value={nameInput}
              onChangeText={(value) => {
                setNameInput(value);
                if (showError) {
                  setShowError(false);
                }
              }}
              placeholder="Seu nome"
              placeholderTextColor="#8a959d"
              autoCapitalize="words"
              autoCorrect={false}
              style={styles.modalInput}
              maxLength={40}
              autoFocus
            />

            {showError ? <Text style={styles.modalError}>Informe seu nome para continuar.</Text> : null}

            <View style={styles.modalActions}>
              <Pressable style={styles.modalSecondaryButton} onPress={() => setIsPromptVisible(false)}>
                <Text style={styles.modalSecondaryText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.modalPrimaryButton} onPress={onConfirmName}>
                <Text style={styles.modalPrimaryText}>Salvar e continuar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#eef3ef',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 46,
    lineHeight: 50,
    fontWeight: '800',
    color: '#1f2b38',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 20,
    lineHeight: 26,
    color: '#54606a',
    textAlign: 'center',
    maxWidth: 330,
  },
  imageCard: {
    marginTop: 22,
    width: 148,
    height: 178,
    borderRadius: 2,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  companionImage: {
    width: '100%',
    height: '100%',
  },
  questionCard: {
    marginTop: 22,
    width: '100%',
    backgroundColor: '#f6f7f6',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#dce3de',
    paddingHorizontal: 16,
    paddingTop: 26,
    paddingBottom: 18,
    alignItems: 'center',
  },
  questionTitle: {
    fontSize: 38,
    lineHeight: 42,
    textAlign: 'center',
    fontWeight: '700',
    color: '#1f2b38',
    maxWidth: 300,
  },
  nameButton: {
    marginTop: 18,
    width: '100%',
    height: 56,
    borderRadius: 14,
    backgroundColor: '#6f9b8b',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  nameButtonText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  savedNameText: {
    marginTop: 12,
    fontSize: 15,
    color: '#5f6d75',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    padding: 16,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1f2b38',
  },
  modalInput: {
    marginTop: 10,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d5ddd8',
    backgroundColor: '#f6f7f6',
    paddingHorizontal: 12,
    fontSize: 17,
    color: '#1f2b38',
    fontWeight: '600',
  },
  modalError: {
    marginTop: 8,
    color: '#c53f3f',
    fontSize: 13,
    fontWeight: '600',
  },
  modalActions: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalSecondaryButton: {
    height: 40,
    minWidth: 96,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ced5db',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  modalSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#44515b',
  },
  modalPrimaryButton: {
    height: 40,
    minWidth: 150,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6f9b8b',
  },
  modalPrimaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
});
