import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import {
  useOnboarding,
  type AgeGroupId,
} from "@/src/features/onboarding/onboarding-context";
import { OnboardingContinueButton } from "@/src/features/onboarding/components/onboarding-continue-button";
import { OnboardingProgressBar } from "@/src/features/onboarding/components/onboarding-progress-bar";

type AgeOption = {
  id: AgeGroupId;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const AGE_OPTIONS: AgeOption[] = [
  {
    id: "60-70",
    title: "60 - 70",
    subtitle: "Anos de Ouro",
    icon: "medal-outline",
  },
  {
    id: "70-80",
    title: "70 - 80",
    subtitle: "Sêniores ativos",
    icon: "leaf-outline",
  },
  {
    id: "80+",
    title: "80+",
    subtitle: "Mais experientes",
    icon: "sparkles-outline",
  },
];

const STEP_TWO_ROUTE = "/(onboarding)/step-2" as Href;

export function OnboardingStepOneScreen() {
  const { step1AgeGroup, selectStep1AgeGroup } = useOnboarding();
  const [showError, setShowError] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const onSelectAge = (id: AgeGroupId) => {
    selectStep1AgeGroup(id);
    if (showError) {
      setShowError(false);
    }
  };

  const onContinue = () => {
    if (!step1AgeGroup) {
      setShowError(true);
      return;
    }

    router.push(STEP_TWO_ROUTE);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.container}>
        <View style={styles.body}>
          <OnboardingProgressBar currentStep={1} totalSteps={4} />

          <View style={styles.content}>
            <View>
              <Text style={styles.title}>Fale um pouco sobre você</Text>
              <Text style={styles.subtitle}>
                Selecione sua idade de acordo com os grupos para nos ajudar na
                sua jornada de bem-estar
              </Text>

              <View style={styles.avatarCard}>
                <Image
                  source={require("../../../assets/images/imagevelho.png")}
                  style={styles.avatarImage}
                  resizeMode="contain"
                />
              </View>
            </View>

            <View style={styles.optionsSection}>
              {AGE_OPTIONS.map((option) => {
                const isSelected = step1AgeGroup === option.id;
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => onSelectAge(option.id)}
                    style={({ pressed }) => [
                      styles.optionCard,
                      isSelected ? styles.optionCardSelected : undefined,
                      pressed ? styles.optionCardPressed : undefined,
                    ]}
                  >
                    <View style={styles.optionIconContainer}>
                      <Ionicons name={option.icon} size={22} color="#7f9e93" />
                    </View>

                    <View style={styles.optionTextContainer}>
                      <Text style={styles.optionTitle}>{option.title}</Text>
                      <Text style={styles.optionSubtitle}>
                        {option.subtitle}
                      </Text>
                    </View>

                    <View style={styles.optionAction}>
                      {isSelected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color="#5b8a79"
                        />
                      ) : (
                        <Ionicons
                          name="chevron-forward"
                          size={20}
                          color="#b5b9be"
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {showError ? (
              <Text style={styles.errorText}>
                Selecione uma opção para continuar
              </Text>
            ) : null}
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
  borderColor: "#dce3de",
  backgroundColor: "#f6f7f6",
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#eef3ef",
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
    marginTop: 18,
    justifyContent: "space-between",
  },
  title: {
    fontSize: 40,
    fontWeight: "800",
    color: "#1f2b38",
    lineHeight: 44,
    maxWidth: 320,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 20,
    color: "#54606a",
    lineHeight: 26,
    maxWidth: 340,
  },
  avatarCard: {
    ...sharedCardStyle,
    marginTop: 16,
    alignSelf: "center",
    width: 136,
    height: 136,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: "#d9e2dd",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  optionsSection: {
    marginTop: 14,
    gap: 10,
  },
  optionCard: {
    ...sharedCardStyle,
    height: 76,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  optionCardSelected: {
    borderColor: "#5b8a79",
    shadowColor: "#5b8a79",
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  optionCardPressed: {
    opacity: 0.9,
  },
  optionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#e2ece7",
    alignItems: "center",
    justifyContent: "center",
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 30,
    fontWeight: "700",
    color: "#2c3642",
    lineHeight: 32,
  },
  optionSubtitle: {
    marginTop: 1,
    fontSize: 16,
    color: "#7a848d",
    lineHeight: 18,
  },
  optionAction: {
    width: 28,
    alignItems: "center",
  },
  errorText: {
    marginTop: 10,
    color: "#c53f3f",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
});
