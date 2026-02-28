import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

import { useOnboarding } from "@/src/features/onboarding/onboarding-context";
import { useWalk } from "@/src/features/walk/walk-context";

const DEFAULT_REGION = {
  latitude: -23.55052,
  longitude: -46.633308,
  latitudeDelta: 0.015,
  longitudeDelta: 0.015,
};

type RankingEntry = {
  id: string;
  name: string;
  xp: number;
};

const BASE_RANKING: RankingEntry[] = [
  { id: "r1", name: "Ricardo Silva", xp: 620 },
  { id: "r2", name: "Dona Maria", xp: 540 },
  { id: "r3", name: "Seu Antônio", xp: 470 },
  { id: "r4", name: "Helena Costa", xp: 390 },
];

function formatDistance(meters: number) {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }

  return `${(meters / 1000).toFixed(2)} km`;
}

function formatXp(value: number) {
  return `${new Intl.NumberFormat("pt-BR").format(Math.max(0, Math.round(value)))} XP`;
}

export default function WalkScreen() {
  const {
    isHydrated,
    isTracking,
    activePath,
    lastPosition,
    creditMeters,
    currentSessionDistanceMeters,
    errorMessage,
    startTracking,
    stopTracking,
  } = useWalk();
  const { step1Name } = useOnboarding();

  const [isMapMode, setIsMapMode] = useState(false);
  const [shouldCenterOnStart, setShouldCenterOnStart] = useState(false);
  const mapRef = useRef<MapView | null>(null);

  const userName = step1Name?.trim() ? `${step1Name.trim()}` : "Você";
  const userXp = Math.round(creditMeters);

  const ranking = useMemo(() => {
    const mocked = [...BASE_RANKING]
      .sort((a, b) => b.xp - a.xp)
      .map((entry, index) => ({
        ...entry,
        rank: index + 1,
      }));
    const myRank = mocked.filter((entry) => entry.xp > userXp).length + 1;

    return {
      mocked,
      myRank,
    };
  }, [userXp]);

  const topThree = ranking.mocked.slice(0, 3);
  const me = {
    id: "me",
    name: userName,
    xp: userXp,
    rank: ranking.myRank,
  };

  const closestBelow = ranking.mocked.find((entry) => entry.rank === me.rank);

  const trailCoordinates = useMemo(
    () =>
      activePath.map((point) => ({
        latitude: point.latitude,
        longitude: point.longitude,
      })),
    [activePath],
  );

  const initialRegion = useMemo(
    () =>
      lastPosition
        ? {
            latitude: lastPosition.latitude,
            longitude: lastPosition.longitude,
            latitudeDelta: 0.012,
            longitudeDelta: 0.012,
          }
        : DEFAULT_REGION,
    [lastPosition],
  );

  const onStartWalk = async () => {
    setShouldCenterOnStart(true);
    setIsMapMode(true);
    if (!isTracking) {
      await startTracking();
    }
  };

  const onBackToRanking = () => {
    if (isTracking) {
      stopTracking();
    }
    setShouldCenterOnStart(false);
    setIsMapMode(false);
  };

  const onToggleTracking = async () => {
    if (isTracking) {
      stopTracking();
      return;
    }

    await startTracking();
  };

  useEffect(() => {
    if (!isMapMode || !shouldCenterOnStart || !lastPosition || !mapRef.current) {
      return;
    }

    mapRef.current.animateToRegion(
      {
        latitude: lastPosition.latitude,
        longitude: lastPosition.longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      },
      450,
    );
    setShouldCenterOnStart(false);
  }, [isMapMode, lastPosition, shouldCenterOnStart]);

  if (!isHydrated) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#0a7ea4" />
        </View>
      </SafeAreaView>
    );
  }

  if (isMapMode) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.container}>
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={initialRegion}
            provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
            showsUserLocation
            showsMyLocationButton
          >
            {trailCoordinates.length >= 2 ? (
              <Polyline
                coordinates={trailCoordinates}
                strokeColor="#33d122"
                strokeWidth={5}
              />
            ) : null}

            {lastPosition ? (
              <Marker
                coordinate={{
                  latitude: lastPosition.latitude,
                  longitude: lastPosition.longitude,
                }}
                title="Você"
              />
            ) : null}
          </MapView>

          <View pointerEvents="box-none" style={styles.overlay}>
            <View style={styles.mapTopBar}>
              <Pressable
                style={styles.iconCircleButton}
                onPress={onBackToRanking}
              >
                <Ionicons name="arrow-back" size={20} color="#1f2b38" />
              </Pressable>
              <Text style={styles.mapTitle}>Caminhada</Text>
              <View style={styles.iconCircleButton}>
                <Ionicons name="map" size={16} color="#1f2b38" />
              </View>
            </View>

            <View style={styles.mapBottomCard}>
              <Text style={styles.mapMetric}>
                Sessão: {formatDistance(currentSessionDistanceMeters)}
              </Text>
              <Text style={styles.mapMetric}>Saldo: {formatXp(userXp)}</Text>
              {errorMessage ? (
                <Text style={styles.errorText}>{errorMessage}</Text>
              ) : null}

              <Pressable
                style={[
                  styles.walkButton,
                  isTracking ? styles.stopButton : styles.startButton,
                ]}
                onPress={onToggleTracking}
              >
                <Text style={styles.walkButtonText}>
                  {isTracking ? "Pausar caminhada" : "Retomar caminhada"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.rankingContainer}>
        <View style={styles.rankingHeader}>
          <Text style={styles.rankingHeaderTitle}>Ranking</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.heroBlock}>
          <View style={styles.heroAvatarRing}>
            <View style={styles.heroAvatarInner}>
              <Ionicons name="walk" size={48} color="#2f8b59" />
            </View>
          </View>
          <Text style={styles.heroTitle}>Vamos juntos!</Text>
          <Text style={styles.heroSubtitle}>
            Você está quase lá, continue com caminhadas e minigames para subir!
          </Text>
        </View>

        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Sua Pontuação</Text>
          <Text style={styles.scoreValue}>{formatXp(userXp)}</Text>
          <View style={styles.scoreIconWrap}>
            <Ionicons name="star" size={16} color="#36b14a" />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Classificação da Semana</Text>

        <View style={styles.listBlock}>
          {topThree.map((entry, index) => (
            <View key={entry.id} style={styles.rankCard}>
              <Text style={styles.rankPosition}>{`${index + 1}º`}</Text>
              <View style={styles.rankAvatar}>
                <Ionicons name="person" size={20} color="#ca8a2b" />
              </View>
              <View style={styles.rankTextWrap}>
                <Text style={styles.rankName}>{entry.name}</Text>
                <Text style={styles.rankXp}>{formatXp(entry.xp)}</Text>
              </View>
            </View>
          ))}

          <View style={styles.myRankCard}>
            <Text style={styles.myRankPosition}>{`${me.rank}º`}</Text>
            <View style={styles.myRankAvatar}>
              <Ionicons name="person" size={22} color="#fff" />
            </View>
            <View style={styles.rankTextWrap}>
              <Text style={styles.myRankName}>{me.name}</Text>
              <Text style={styles.myRankXp}>{formatXp(me.xp)}</Text>
            </View>
          </View>

          {closestBelow ? (
            <View style={styles.rankCard}>
              <Text style={styles.rankPosition}>{`${closestBelow.rank}º`}</Text>
              <View style={styles.rankAvatar}>
                <Ionicons name="person" size={20} color="#888" />
              </View>
              <View style={styles.rankTextWrap}>
                <Text style={styles.rankName}>{closestBelow.name}</Text>
                <Text style={styles.rankXp}>{formatXp(closestBelow.xp)}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.startWalkFooter}>
        <Pressable style={styles.startWalkButton} onPress={onStartWalk}>
          <Text style={styles.startWalkButtonText}>Iniciar caminhada</Text>
        </Pressable>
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
  },
  rankingContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 86,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  overlay: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
  },
  mapTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mapTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1f2b38",
  },
  mapBottomCard: {
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderWidth: 1,
    borderColor: "#dbe3de",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  mapMetric: {
    fontSize: 15,
    color: "#2f3a45",
    fontWeight: "700",
  },
  errorText: {
    marginTop: 4,
    color: "#bd4d4d",
    fontSize: 13,
    fontWeight: "600",
  },
  walkButton: {
    marginTop: 4,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  startButton: {
    backgroundColor: "#2e8b68",
  },
  stopButton: {
    backgroundColor: "#c65d50",
  },
  walkButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
  rankingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
  },
  iconCircleButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f4f6f4",
  },
  headerSpacer: {
    width: 30,
    height: 30,
  },
  rankingHeaderTitle: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "800",
    color: "#27313d",
  },
  heroBlock: {
    marginTop: 12,
    alignItems: "center",
  },
  heroAvatarRing: {
    width: 118,
    height: 118,
    borderRadius: 59,
    borderWidth: 3,
    borderColor: "#36d829",
    alignItems: "center",
    justifyContent: "center",
  },
  heroAvatarInner: {
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: "#d8ebe0",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: {
    marginTop: 8,
    fontSize: 40,
    lineHeight: 42,
    fontWeight: "800",
    color: "#25313c",
  },
  heroSubtitle: {
    marginTop: 4,
    textAlign: "center",
    fontSize: 15,
    lineHeight: 20,
    color: "#4f5d67",
    fontWeight: "600",
    maxWidth: 320,
  },
  scoreCard: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#cdddcf",
    backgroundColor: "#dcf0dc",
    paddingHorizontal: 14,
    paddingVertical: 12,
    position: "relative",
  },
  scoreLabel: {
    fontSize: 15,
    color: "#3f545f",
    fontWeight: "700",
  },
  scoreValue: {
    marginTop: 4,
    fontSize: 42,
    lineHeight: 44,
    color: "#2dc322",
    fontWeight: "800",
  },
  scoreIconWrap: {
    position: "absolute",
    right: 14,
    top: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#8df09f",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    marginTop: 14,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: "800",
    color: "#27313d",
  },
  listBlock: {
    marginTop: 8,
    gap: 10,
  },
  rankCard: {
    borderRadius: 14,
    backgroundColor: "#f8f9f8",
    borderWidth: 1,
    borderColor: "#dce2df",
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  rankPosition: {
    width: 26,
    fontSize: 16,
    fontWeight: "800",
    color: "#ca8a2b",
  },
  rankAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f1e4cb",
    alignItems: "center",
    justifyContent: "center",
  },
  rankTextWrap: {
    flex: 1,
  },
  rankName: {
    fontSize: 17,
    lineHeight: 19,
    color: "#2d3943",
    fontWeight: "700",
  },
  rankXp: {
    marginTop: 2,
    fontSize: 14,
    color: "#5e6a73",
    fontWeight: "600",
  },
  myRankCard: {
    borderRadius: 14,
    backgroundColor: "#2bc720",
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  myRankPosition: {
    width: 26,
    fontSize: 16,
    fontWeight: "800",
    color: "#e2f7de",
  },
  myRankAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#73e66c",
    alignItems: "center",
    justifyContent: "center",
  },
  myRankName: {
    fontSize: 17,
    lineHeight: 19,
    color: "#fff",
    fontWeight: "800",
  },
  myRankXp: {
    marginTop: 2,
    fontSize: 14,
    color: "#edf7ea",
    fontWeight: "700",
  },
  startWalkFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: "rgba(238,241,239,0.98)",
  },
  startWalkButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: "#2bc720",
    alignItems: "center",
    justifyContent: "center",
  },
  startWalkButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },
});
