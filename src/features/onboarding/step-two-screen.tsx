import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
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

import { OnboardingContinueButton } from "@/src/features/onboarding/components/onboarding-continue-button";
import { OnboardingProgressBar } from "@/src/features/onboarding/components/onboarding-progress-bar";
import { useOnboarding } from "@/src/features/onboarding/onboarding-context";

const STEP_THREE_ROUTE = "/(onboarding)/step-3" as Href;

export function OnboardingStepTwoScreen() {
  const { step2WeightKg, setStep2WeightKg } = useOnboarding();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const onContinue = () => {
    router.push(STEP_THREE_ROUTE);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.container}>
        <View style={styles.body}>
          <OnboardingProgressBar currentStep={2} totalSteps={4} />

          <View style={styles.content}>
            <View>
              <Text style={styles.title}>Qual é seu peso?</Text>
              <Text style={styles.subtitle}>
                Isso nos ajuda a acompanhar sua saúde com mais precisão.
              </Text>

              <View style={styles.avatarCard}>
                <Image
                  source={require("../../../assets/images/imagevelho.png")}
                  style={styles.avatarImage}
                  resizeMode="contain"
                />
              </View>
            </View>

            <View style={styles.centerBlock}>
              <View style={styles.weightCard}>
                <Text style={styles.weightLabel}>DEFINA SEU PESO (KG)</Text>
                <View style={styles.weightRow}>
                  <Pressable
                    style={styles.weightButton}
                    onPress={() => setStep2WeightKg(step2WeightKg - 1)}
                  >
                    <Ionicons name="remove" size={24} color="#6c8f84" />
                  </Pressable>

                  <View style={styles.weightValueWrap}>
                    <Text style={styles.weightValue}>{step2WeightKg}</Text>
                    <Text style={styles.weightUnit}>kg</Text>
                  </View>

                  <Pressable
                    style={styles.weightButtonActive}
                    onPress={() => setStep2WeightKg(step2WeightKg + 1)}
                  >
                    <Ionicons name="add" size={24} color="#ffffff" />
                  </Pressable>
                </View>
              </View>
            </View>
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
    marginTop: 14,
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
  centerBlock: {
    marginTop: 10,
    gap: 12,
    flex: 2,
    display: "flex",
    justifyContent: "center",
  },
  weightCard: {
    ...sharedCardStyle,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    display: "flex",
    justifyContent: "center",
  },
  weightLabel: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    color: "#7e9a90",
  },
  weightRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  weightButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#c6ddd5",
    alignItems: "center",
    justifyContent: "center",
  },
  weightButtonActive: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#6d9485",
    alignItems: "center",
    justifyContent: "center",
  },
  weightValueWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
  },
  weightValue: {
    fontSize: 54,
    lineHeight: 56,
    fontWeight: "700",
    color: "#2a3442",
  },
  weightUnit: {
    marginBottom: 8,
    fontSize: 22,
    color: "#818a92",
    fontWeight: "600",
  },
});
