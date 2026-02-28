import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useMedications } from "@/src/features/medications/medications-context";
import { useMissions } from "@/src/features/missions/missions-context";

type NotificationTone = "success" | "pending" | "neutral";

type NotificationItem = {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: NotificationTone;
  sortWeight: number;
};

function pad2(value: number) {
  return value.toString().padStart(2, "0");
}

function getTodayKey(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function isWithinMedicationWindow(
  scheduledHour: number,
  scheduledMinute: number,
  nowHour: number,
  nowMinute: number,
) {
  const scheduledMinutes = scheduledHour * 60 + scheduledMinute;
  const nowMinutes = nowHour * 60 + nowMinute;

  let delta = nowMinutes - scheduledMinutes;
  if (delta < -720) delta += 1440;
  if (delta > 720) delta -= 1440;

  return delta >= -30 && delta <= 30;
}

function getToneStyles(tone: NotificationTone) {
  if (tone === "success") {
    return {
      card: styles.todayCardSuccess,
      iconWrap: styles.iconWrapSuccess,
      iconColor: "#24a148",
      actionIcon: "checkmark-circle" as const,
      actionColor: "#24c63a",
    };
  }

  if (tone === "pending") {
    return {
      card: styles.todayCardPending,
      iconWrap: styles.iconWrapPending,
      iconColor: "#3acb1b",
      actionIcon: "checkmark-circle-outline" as const,
      actionColor: "#30bf48",
    };
  }

  return {
    card: styles.todayCardPending,
    iconWrap: styles.iconWrapPrevious,
    iconColor: "#94a1ae",
    actionIcon: undefined,
    actionColor: "#94a1ae",
  };
}

export default function NotificationsScreen() {
  const { medications } = useMedications();
  const { missions } = useMissions();
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);

  const todayNotifications = useMemo(() => {
    const now = new Date();
    const todayKey = getTodayKey(now);
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    const todayItems: NotificationItem[] = [];

    for (const medication of medications) {
      const timeLabel = `${pad2(medication.hour)}:${pad2(medication.minute)}`;
      const takenToday = medication.lastTakenDateKey === todayKey;
      const inWindow = isWithinMedicationWindow(
        medication.hour,
        medication.minute,
        currentHour,
        currentMinute,
      );

      if (takenToday) {
        todayItems.push({
          id: `med-success-${medication.id}`,
          title: `Remédio das ${timeLabel}`,
          subtitle: "Tomado com sucesso. Muito bem!",
          icon: "medical",
          tone: "success",
          sortWeight: medication.hour * 60 + medication.minute,
        });
        continue;
      }

      if (inWindow) {
        todayItems.push({
          id: `med-pending-${medication.id}`,
          title: `Hora do remédio: ${medication.name}`,
          subtitle: `Janela ativa para ${timeLabel}.`,
          icon: "medical",
          tone: "pending",
          sortWeight: medication.hour * 60 + medication.minute,
        });
      }
    }

    for (const mission of missions) {
      if (mission.remainingMs <= 0 || mission.remainingMs > 45 * 60 * 1000) {
        continue;
      }

      todayItems.push({
        id: `mission-${mission.id}`,
        title: `Hora de ${mission.title.toLowerCase()}`,
        subtitle: "Momento de realizar sua atividade.",
        icon: "water",
        tone: "pending",
        sortWeight: 9999 - mission.remainingMs,
      });
    }

    const orderedToday = todayItems
      .sort((a, b) => b.sortWeight - a.sortWeight)
      .slice(0, 8);
    return orderedToday;
  }, [medications, missions]);

  useEffect(() => {
    setDismissedNotificationIds((prev) => {
      const validIds = new Set(todayNotifications.map((item) => item.id));
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [todayNotifications]);

  const visibleNotifications = useMemo(
    () =>
      todayNotifications.filter(
        (item) => !dismissedNotificationIds.includes(item.id),
      ),
    [dismissedNotificationIds, todayNotifications],
  );

  const dismissNotification = (notificationId: string) => {
    setDismissedNotificationIds((prev) =>
      prev.includes(notificationId) ? prev : [...prev, notificationId],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Centro de Notificações</Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionToday}>Hoje</Text>

          {visibleNotifications.length === 0 ? (
            <View style={styles.emptyTodayCard}>
              <Text style={styles.emptyTodayTitle}>
                Sem notificações urgentes agora
              </Text>
              <Text style={styles.emptyTodaySubtitle}>
                Quando der o horário de remédio ou atividade, aparece aqui.
              </Text>
            </View>
          ) : null}

          {visibleNotifications.map((item) => {
            const tone = getToneStyles(item.tone);

            return (
              <Pressable
                key={item.id}
                style={[styles.todayCardBase, tone.card]}
                onPress={() => dismissNotification(item.id)}
              >
                <View style={styles.todayRow}>
                  <View style={[styles.iconWrapBase, tone.iconWrap]}>
                    <Ionicons
                      name={item.icon}
                      size={24}
                      color={tone.iconColor}
                    />
                  </View>

                  <View style={styles.textWrap}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
                  </View>

                  {tone.actionIcon ? (
                    <Ionicons
                      name={tone.actionIcon}
                      size={30}
                      color={tone.actionColor}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#eef1ef",
  },
  container: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#d8e2db",
    paddingBottom: 10,
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#eef3ef",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 22,
    lineHeight: 26,
    color: "#1f2b38",
    fontWeight: "800",
  },
  headerBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e1f3de",
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 20,
    gap: 10,
  },
  sectionToday: {
    fontSize: 20,
    lineHeight: 24,
    color: "#3acb1b",
    fontWeight: "800",
    marginBottom: 4,
  },
  emptyTodayCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#d8e8d8",
    backgroundColor: "#f8fbf8",
    padding: 14,
    marginBottom: 4,
  },
  emptyTodayTitle: {
    fontSize: 16,
    color: "#2d3b47",
    fontWeight: "700",
  },
  emptyTodaySubtitle: {
    marginTop: 3,
    fontSize: 13,
    color: "#647186",
    fontWeight: "600",
  },
  todayCardBase: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  todayCardPending: {
    borderColor: "#cfe8c6",
    backgroundColor: "#f7fbf5",
  },
  todayCardSuccess: {
    borderColor: "#30bf48",
    backgroundColor: "#e8f7e6",
  },
  todayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconWrapBase: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapPending: {
    backgroundColor: "#d7f2d1",
  },
  iconWrapSuccess: {
    backgroundColor: "#c9efc6",
  },
  iconWrapPrevious: {
    backgroundColor: "#e8edf2",
  },
  textWrap: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 21,
    lineHeight: 24,
    color: "#1f2b38",
    fontWeight: "800",
  },
  cardSubtitle: {
    marginTop: 3,
    fontSize: 16,
    lineHeight: 20,
    color: "#506073",
    fontWeight: "600",
  },
});
