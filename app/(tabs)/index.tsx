import { Ionicons } from "@expo/vector-icons";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Alert,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useMedications } from "@/src/features/medications/medications-context";
import {
  useMissions,
  type MissionSummary,
} from "@/src/features/missions/missions-context";
import { useOnboarding } from "@/src/features/onboarding/onboarding-context";

type IconName = keyof typeof Ionicons.glyphMap;

type MissionVisual = {
  icon: IconName;
  iconColor: string;
  iconBackground: string;
};

const MISSION_VISUALS: Record<string, MissionVisual> = {
  hydrate: {
    icon: "water-outline",
    iconColor: "#3f85d9",
    iconBackground: "#eaf3ff",
  },
  walk: {
    icon: "walk-outline",
    iconColor: "#5d8d6f",
    iconBackground: "#edf6ef",
  },
  stretch: {
    icon: "fitness-outline",
    iconColor: "#2f8f88",
    iconBackground: "#e8f6f4",
  },
  "blood-pressure-check": {
    icon: "medkit-outline",
    iconColor: "#d14f4f",
    iconBackground: "#fff0f0",
  },
  "glucose-check": {
    icon: "pulse-outline",
    iconColor: "#9766cc",
    iconBackground: "#f4efff",
  },
  breathing: {
    icon: "leaf-outline",
    iconColor: "#4e9d78",
    iconBackground: "#ecf8f1",
  },
  "rest-break": {
    icon: "moon-outline",
    iconColor: "#6b76cc",
    iconBackground: "#eff1ff",
  },
};

function getMissionVisual(missionId: string): MissionVisual {
  return (
    MISSION_VISUALS[missionId] ?? {
      icon: "checkmark-circle-outline",
      iconColor: "#5f6b75",
      iconBackground: "#edf1f3",
    }
  );
}

function pad2(value: number) {
  return value.toString().padStart(2, "0");
}

function getDateKey(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatRemainingTime(remainingMs: number) {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }

  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }

  return `${seconds}s`;
}

function isWithinThirtyMinutesWindow(
  scheduledMinutes: number,
  nowMinutes: number,
) {
  let delta = nowMinutes - scheduledMinutes;
  if (delta < -720) delta += 1440;
  if (delta > 720) delta -= 1440;
  return delta >= -30 && delta <= 30;
}

type MedicationSwipeCardProps = {
  onDelete: () => void;
  children: ReactNode;
};

function MedicationSwipeCard({ onDelete, children }: MedicationSwipeCardProps) {
  const translateX = useRef(new Animated.Value(0)).current;
  const deletedRef = useRef(false);

  const resetPosition = useCallback(() => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  }, [translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dx) > 8 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
        onPanResponderMove: (_, gestureState) => {
          const next = Math.min(0, Math.max(-110, gestureState.dx));
          translateX.setValue(next);
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dx <= -75) {
            Animated.timing(translateX, {
              toValue: -420,
              duration: 180,
              useNativeDriver: true,
            }).start(({ finished }) => {
              if (finished && !deletedRef.current) {
                deletedRef.current = true;
                onDelete();
              }
            });
            return;
          }

          resetPosition();
        },
        onPanResponderTerminate: resetPosition,
      }),
    [onDelete, resetPosition, translateX],
  );

  return (
    <View style={styles.swipeCardContainer}>
      <View style={styles.swipeDeleteAction}>
        <Ionicons name="trash" size={22} color="#ffffff" />
        <Text style={styles.swipeDeleteText}>Excluir</Text>
      </View>

      <Animated.View
        style={[styles.swipeCardAnimated, { transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}

export default function HomeScreen() {
  const {
    isHydrated,
    vitality,
    missions,
    completeMission,
    applyMedicationTakenBoost,
  } = useMissions();
  const { step1Name } = useOnboarding();
  const {
    isHydrated: medicationsHydrated,
    medications,
    addMedication,
    deleteMedication,
    takeMedicationNow,
  } = useMedications();

  const [selectedMission, setSelectedMission] = useState<MissionSummary | null>(
    null,
  );
  const [isAddMedModalVisible, setIsAddMedModalVisible] = useState(false);
  const [medNameInput, setMedNameInput] = useState("");
  const [medTimeInMinutes, setMedTimeInMinutes] = useState(8 * 60);
  const [medQuantity, setMedQuantity] = useState(1);
  const [clockNow, setClockNow] = useState(() => new Date());

  const displayName = step1Name || "Você";

  useEffect(() => {
    const interval = setInterval(() => {
      setClockNow(new Date());
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const vitalityColor = useMemo(() => {
    if (vitality >= 70) return "#6b9580";
    if (vitality >= 40) return "#de8f35";
    return "#c05252";
  }, [vitality]);

  const onConfirmCompleted = () => {
    if (!selectedMission) {
      return;
    }

    completeMission(selectedMission.id);
    setSelectedMission(null);
  };

  const onSaveMedication = () => {
    const safeName = medNameInput.trim();

    if (!safeName) {
      Alert.alert("Nome obrigatório", "Informe o nome do remédio para salvar.");
      return;
    }

    addMedication({
      name: safeName,
      hour: Math.floor(medTimeInMinutes / 60),
      minute: medTimeInMinutes % 60,
      quantity: medQuantity,
    });

    setIsAddMedModalVisible(false);
    setMedNameInput("");
    setMedTimeInMinutes(8 * 60);
    setMedQuantity(1);
  };

  const onTakeMedication = (medicationId: string) => {
    const result = takeMedicationNow(medicationId);
    if (result.ok) {
      applyMedicationTakenBoost();
    }
    Alert.alert(result.ok ? "Remédio" : "Atenção", result.message);
  };

  const onDeleteMedication = (medicationId: string) => {
    deleteMedication(medicationId);
  };

  if (!isHydrated || !medicationsHydrated) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6f9b8b" />
        </View>
      </SafeAreaView>
    );
  }

  const todayKey = getDateKey(clockNow);
  const nowTotalMinutes = clockNow.getHours() * 60 + clockNow.getMinutes();

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.dashboardHeader}>
          <View>
            <Text style={styles.dashboardTitle}>Balanço diário</Text>
          </View>
        </View>

        <View style={styles.balanceCard}>
          <Text style={styles.avatarName}>{displayName}</Text>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${vitality}%`, backgroundColor: vitalityColor },
              ]}
            />
          </View>
          <Text style={[styles.vitalityValue, { color: vitalityColor }]}>
            {vitality}% SAUDÁVEL
          </Text>

          <View style={styles.avatarPlaceholder}>
            <Image
              source={
                vitality <= 0
                  ? require("../../assets/images/caixao.png")
                  : require("../../assets/images/imagevelho.png")
              }
              style={styles.avatarImage}
              resizeMode="contain"
            />
          </View>
        </View>

        <View style={styles.missionSectionHeader}>
          <Ionicons name="sparkles" size={16} color="#e4882f" />
          <Text style={styles.missionSectionTitle}>Missões</Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.missionsList}
          showsVerticalScrollIndicator={false}
        >
          {medications.map((medication) => {
            const scheduledMinutes = medication.hour * 60 + medication.minute;
            const canTakeNow = isWithinThirtyMinutesWindow(
              scheduledMinutes,
              nowTotalMinutes,
            );
            const alreadyTakenToday = medication.lastTakenDateKey === todayKey;

            return (
              <MedicationSwipeCard
                key={medication.id}
                onDelete={() => onDeleteMedication(medication.id)}
              >
                <Pressable
                  style={styles.medicationCard}
                  onPress={() => onTakeMedication(medication.id)}
                >
                  <View style={styles.medicationTopRow}>
                    <View style={styles.medicationIconWrap}>
                      <Ionicons name="medical" size={24} color="#3f8f5f" />
                    </View>
                    <View style={styles.medicationTitleWrap}>
                      <Text style={styles.medicationTitle}>
                        {medication.name}
                      </Text>
                      <Text style={styles.medicationStatus}>
                        {alreadyTakenToday
                          ? "Dose de hoje registrada"
                          : canTakeNow
                            ? "Disponível para tomar agora"
                            : `Tomar às ${pad2(medication.hour)}:${pad2(medication.minute)}`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.medicationInfoRow}>
                    <View style={styles.medicationInfoBox}>
                      <Text style={styles.medicationInfoLabel}>HORÁRIO</Text>
                      <Text style={styles.medicationInfoValue}>
                        {pad2(medication.hour)}:{pad2(medication.minute)}
                      </Text>
                    </View>

                    <View style={styles.medicationInfoBox}>
                      <Text style={styles.medicationInfoLabel}>DOSE</Text>
                      <Text style={styles.medicationInfoValue}>
                        {medication.quantity}
                      </Text>
                      <Text style={styles.medicationInfoSuffix}>
                        {medication.quantity > 1 ? "comprimidos" : "comprimido"}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              </MedicationSwipeCard>
            );
          })}

          {missions.map((mission) => {
            const visual = getMissionVisual(mission.id);

            return (
              <Pressable
                key={mission.id}
                style={styles.missionCard}
                onPress={() => setSelectedMission(mission)}
              >
                <View
                  style={[
                    styles.missionIconWrap,
                    { backgroundColor: visual.iconBackground },
                  ]}
                >
                  <Ionicons
                    name={visual.icon}
                    size={20}
                    color={visual.iconColor}
                  />
                </View>

                <View style={styles.missionContent}>
                  <Text style={styles.missionTitle}>{mission.title}</Text>
                  <Text style={styles.missionDescription}>
                    {mission.description}
                  </Text>
                  <Text style={styles.missionMeta}>
                    {formatRemainingTime(mission.remainingMs)} para próxima
                    queda
                  </Text>
                </View>

                <View style={styles.missionRight}>
                  <Text style={styles.missionGain}>
                    +{mission.increasePercentage}%
                  </Text>
                  <View style={styles.missionAction}>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color="#ffffff"
                    />
                  </View>
                </View>
              </Pressable>
            );
          })}

          {missions.length === 0 && medications.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                Sem missões para o perfil atual
              </Text>
              <Text style={styles.emptySubtitle}>
                Ajuste os dados do onboarding para carregar missões compatíveis.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      </View>

      <Pressable
        style={styles.fabButton}
        onPress={() => setIsAddMedModalVisible(true)}
      >
        <Ionicons name="briefcase" size={22} color="#fff" />
      </Pressable>

      <Modal
        visible={Boolean(selectedMission)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMission(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Confirmar missão</Text>
            <Text style={styles.modalText}>
              {selectedMission
                ? `Marcar "${selectedMission.title}" como concluída agora?`
                : "Marcar missão como concluída?"}
            </Text>

            <View style={styles.modalButtons}>
              <Pressable
                style={styles.modalSecondaryButton}
                onPress={() => setSelectedMission(null)}
              >
                <Text style={styles.modalSecondaryText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={styles.modalPrimaryButton}
                onPress={onConfirmCompleted}
              >
                <Text style={styles.modalPrimaryText}>Concluir</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isAddMedModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsAddMedModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.addMedModalCard}>
            <View style={styles.addMedHeaderRow}>
              <Pressable
                style={styles.addMedBackButton}
                onPress={() => setIsAddMedModalVisible(false)}
              >
                <Ionicons name="arrow-back" size={18} color="#2e3a45" />
              </Pressable>
              <Text style={styles.addMedTitle}>Adicionar Novo Remédio</Text>
              <View style={styles.addMedHeaderSpacer} />
            </View>

            <Text style={styles.addMedFieldLabel}>Nome do Remédio</Text>
            <TextInput
              value={medNameInput}
              onChangeText={setMedNameInput}
              style={styles.addMedInput}
              placeholder="Ex: Paracetamol"
              placeholderTextColor="#9bc5aa"
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={40}
            />

            <View style={styles.addMedSectionCard}>
              <View style={styles.addMedSectionHeader}>
                <View style={styles.addMedSectionIconWrap}>
                  <Ionicons name="time" size={18} color="#2c7c4e" />
                </View>
                <Text style={styles.addMedSectionTitle}>Horário</Text>
              </View>

              <View style={styles.stepperRow}>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() =>
                    setMedTimeInMinutes(
                      (prev) => (prev + 24 * 60 - 30) % (24 * 60),
                    )
                  }
                >
                  <Ionicons name="remove" size={18} color="#3f8f5f" />
                </Pressable>
                <Text style={styles.stepperValue}>
                  {pad2(Math.floor(medTimeInMinutes / 60))}:
                  {pad2(medTimeInMinutes % 60)}
                </Text>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() =>
                    setMedTimeInMinutes((prev) => (prev + 30) % (24 * 60))
                  }
                >
                  <Ionicons name="add" size={18} color="#3f8f5f" />
                </Pressable>
              </View>
            </View>

            <View style={styles.addMedSectionCard}>
              <View style={styles.addMedSectionHeader}>
                <View style={styles.addMedSectionIconWrap}>
                  <Ionicons name="medical" size={18} color="#2c7c4e" />
                </View>
                <Text style={styles.addMedSectionTitle}>Quantidade</Text>
              </View>

              <View style={styles.stepperRow}>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() =>
                    setMedQuantity((prev) => Math.max(1, prev - 1))
                  }
                >
                  <Ionicons name="remove" size={18} color="#3f8f5f" />
                </Pressable>
                <View style={styles.quantityValueWrap}>
                  <Text style={styles.stepperValue}>{medQuantity}</Text>
                  <Text style={styles.quantityCaption}>
                    COMPRIMIDO{medQuantity > 1 ? "S" : ""}
                  </Text>
                </View>
                <Pressable
                  style={styles.stepperButton}
                  onPress={() =>
                    setMedQuantity((prev) => Math.min(20, prev + 1))
                  }
                >
                  <Ionicons name="add" size={18} color="#3f8f5f" />
                </Pressable>
              </View>
            </View>

            <View style={styles.addMedFooterRow}>
              <Pressable
                style={styles.modalSecondaryButton}
                onPress={() => setIsAddMedModalVisible(false)}
              >
                <Text style={styles.modalSecondaryText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={styles.modalPrimaryButton}
                onPress={onSaveMedication}
              >
                <Text style={styles.modalPrimaryText}>Salvar</Text>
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
    backgroundColor: "#eef3ef",
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dashboardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  dashboardTitle: {
    marginTop: 8,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "800",
    color: "#1f2b38",
  },
  balanceCard: {
    marginTop: 14,
    backgroundColor: "#f9f8f6",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#eadfd2",
    paddingHorizontal: 18,
    paddingVertical: 16,
    alignItems: "center",
  },
  avatarName: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: "800",
    color: "#27313d",
  },
  progressTrack: {
    marginTop: 10,
    height: 10,
    width: "76%",
    borderRadius: 999,
    backgroundColor: "#e6eaec",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  vitalityValue: {
    marginTop: 8,
    fontSize: 12,
    letterSpacing: 0.8,
    fontWeight: "700",
  },
  avatarPlaceholder: {
    marginTop: 14,
    width: 166,
    height: 166,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#cfd6dc",
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  missionSectionHeader: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  missionSectionTitle: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: "800",
    color: "#3f4d59",
  },
  missionsList: {
    paddingTop: 10,
    paddingBottom: 100,
    gap: 10,
  },
  swipeCardContainer: {
    position: "relative",
    borderRadius: 20,
    overflow: "hidden",
  },
  swipeCardAnimated: {
    borderRadius: 20,
  },
  swipeDeleteAction: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: 96,
    backgroundColor: "#d9534f",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  swipeDeleteText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  medicationCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#c8e0d1",
    backgroundColor: "#dcefe3",
    padding: 14,
    gap: 10,
  },
  medicationTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  medicationIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#b9e5c8",
    alignItems: "center",
    justifyContent: "center",
  },
  medicationTitleWrap: {
    flex: 1,
  },
  medicationTitle: {
    fontSize: 32,
    lineHeight: 34,
    fontWeight: "800",
    color: "#22313f",
  },
  medicationStatus: {
    marginTop: 2,
    fontSize: 17,
    color: "#449a58",
    fontWeight: "700",
  },
  medicationInfoRow: {
    flexDirection: "row",
    gap: 10,
  },
  medicationInfoBox: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: "#f3f7f4",
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 88,
  },
  medicationInfoLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: "#3e4e5a",
    letterSpacing: 0.5,
  },
  medicationInfoValue: {
    marginTop: 5,
    fontSize: 34,
    lineHeight: 36,
    color: "#1f2b38",
    fontWeight: "800",
  },
  medicationInfoSuffix: {
    marginTop: 2,
    fontSize: 17,
    color: "#2f3d48",
    fontWeight: "700",
  },
  missionCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#ecd8c2",
    backgroundColor: "#fbfaf8",
    paddingVertical: 14,
    paddingHorizontal: 14,
    minHeight: 94,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  missionIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  missionContent: {
    flex: 1,
  },
  missionTitle: {
    fontSize: 20,
    lineHeight: 22,
    fontWeight: "800",
    color: "#2e3c48",
  },
  missionDescription: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 17,
    color: "#7f8a92",
    fontWeight: "500",
  },
  missionMeta: {
    marginTop: 6,
    fontSize: 12,
    color: "#6f7d87",
    fontWeight: "600",
  },
  missionRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 4,
  },
  missionGain: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: "800",
    color: "#e58a32",
  },
  missionAction: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#e58a32",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#d7e0da",
    backgroundColor: "#f6f7f6",
    padding: 16,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#22313f",
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: "#5a6771",
  },
  fabButton: {
    position: "absolute",
    right: 18,
    bottom: 30,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#3f8f5f",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    padding: 16,
    gap: 10,
  },
  modalTitle: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: "800",
    color: "#1f2b38",
  },
  modalText: {
    fontSize: 16,
    lineHeight: 22,
    color: "#495660",
  },
  modalButtons: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  modalSecondaryButton: {
    height: 40,
    minWidth: 98,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ced5db",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  modalSecondaryText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#44515b",
  },
  modalPrimaryButton: {
    height: 40,
    minWidth: 98,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6f9b8b",
  },
  modalPrimaryText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },
  addMedModalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#c9ded1",
    backgroundColor: "#ecf4ef",
    padding: 14,
    gap: 12,
  },
  addMedHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  addMedBackButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#d8e7dd",
    alignItems: "center",
    justifyContent: "center",
  },
  addMedTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: "#27313d",
  },
  addMedHeaderSpacer: {
    width: 34,
    height: 34,
  },
  addMedFieldLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2d3943",
  },
  addMedInput: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#d5e5da",
    backgroundColor: "#f9fcfa",
    paddingHorizontal: 14,
    fontSize: 18,
    color: "#2f3b45",
    fontWeight: "600",
  },
  addMedSectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#d5e4da",
    backgroundColor: "#f3f7f4",
    padding: 12,
    gap: 10,
  },
  addMedSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  addMedSectionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#b9e5c8",
    alignItems: "center",
    justifyContent: "center",
  },
  addMedSectionTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#2c3742",
    lineHeight: 30,
  },
  stepperRow: {
    height: 62,
    borderRadius: 16,
    backgroundColor: "#d9e8df",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
  },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f3f7f4",
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: {
    fontSize: 42,
    lineHeight: 44,
    fontWeight: "800",
    color: "#1f2b38",
  },
  quantityValueWrap: {
    alignItems: "center",
  },
  quantityCaption: {
    marginTop: 2,
    fontSize: 11,
    letterSpacing: 0.5,
    fontWeight: "800",
    color: "#4c9a69",
  },
  addMedFooterRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
});
