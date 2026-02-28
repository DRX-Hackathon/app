import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

const WALK_STORAGE_KEY = 'drx:walk:v4';
const MAX_SESSIONS = 25;
const MIN_POINT_DISTANCE_METERS = 2;
const MAX_SEGMENT_METERS = 80;

export type WalkPoint = {
  latitude: number;
  longitude: number;
  timestamp: number;
};

export type WalkSession = {
  id: string;
  startedAt: number;
  endedAt: number;
  distanceMeters: number;
  creditMeters: number;
  pointsCount: number;
};

type PersistedWalkState = {
  totalDistanceMeters: number;
  creditMeters: number;
  sessions: WalkSession[];
};

type WalkState = PersistedWalkState & {
  isTracking: boolean;
  activePath: WalkPoint[];
  lastPosition: WalkPoint | null;
  currentSessionStartedAt: number | null;
  currentSessionDistanceMeters: number;
  permissionStatus: Location.PermissionStatus | null;
  errorMessage: string | null;
};

type WalkContextValue = {
  isHydrated: boolean;
  isTracking: boolean;
  activePath: WalkPoint[];
  lastPosition: WalkPoint | null;
  totalDistanceMeters: number;
  creditMeters: number;
  currentSessionStartedAt: number | null;
  currentSessionDistanceMeters: number;
  sessions: WalkSession[];
  permissionStatus: Location.PermissionStatus | null;
  errorMessage: string | null;
  startTracking: () => Promise<void>;
  stopTracking: () => void;
  resetWalk: () => void;
  addCredits: (amount: number) => void;
};

const initialPersistedState: PersistedWalkState = {
  totalDistanceMeters: 0,
  creditMeters: 0,
  sessions: [],
};

const initialState: WalkState = {
  ...initialPersistedState,
  isTracking: false,
  activePath: [],
  lastPosition: null,
  currentSessionStartedAt: null,
  currentSessionDistanceMeters: 0,
  permissionStatus: null,
  errorMessage: null,
};

const WalkContext = createContext<WalkContextValue | undefined>(undefined);

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function sanitizeSessions(value: unknown): WalkSession[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const session = item as Partial<WalkSession>;
      if (
        !isFiniteNumber(session.startedAt) ||
        !isFiniteNumber(session.endedAt) ||
        !isFiniteNumber(session.distanceMeters) ||
        !isFiniteNumber(session.creditMeters)
      ) {
        return null;
      }

      return {
        id: typeof session.id === 'string' ? session.id : `${session.startedAt}`,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
        distanceMeters: Math.max(0, session.distanceMeters),
        creditMeters: Math.max(0, session.creditMeters),
        pointsCount: isFiniteNumber(session.pointsCount) ? Math.max(0, Math.round(session.pointsCount)) : 0,
      } satisfies WalkSession;
    })
    .filter((item): item is WalkSession => item !== null)
    .slice(0, MAX_SESSIONS);
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function distanceInMeters(from: Pick<WalkPoint, 'latitude' | 'longitude'>, to: Pick<WalkPoint, 'latitude' | 'longitude'>) {
  const earthRadiusMeters = 6371000;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLng = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadiusMeters * c;
}

function toPointFromLocation(location: Location.LocationObject): WalkPoint {
  return {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    timestamp: location.timestamp ?? Date.now(),
  };
}

export function WalkProvider({ children }: { children: ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [state, setState] = useState<WalkState>(initialState);
  const watchRef = useRef<Location.LocationSubscription | null>(null);
  const startingRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      try {
        const raw = await AsyncStorage.getItem(WALK_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as Partial<PersistedWalkState>) : undefined;

        if (!isMounted) {
          return;
        }

        setState((prev) => ({
          ...prev,
          totalDistanceMeters: isFiniteNumber(parsed?.totalDistanceMeters)
            ? Math.max(0, parsed.totalDistanceMeters)
            : 0,
          creditMeters: isFiniteNumber(parsed?.creditMeters) ? Math.max(0, parsed.creditMeters) : 0,
          sessions: sanitizeSessions(parsed?.sessions),
          isTracking: false,
          activePath: [],
          lastPosition: null,
          currentSessionStartedAt: null,
          currentSessionDistanceMeters: 0,
          errorMessage: null,
        }));
      } catch {
        if (!isMounted) {
          return;
        }

        setState(initialState);
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    };

    void hydrate();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const toPersist: PersistedWalkState = {
      totalDistanceMeters: state.totalDistanceMeters,
      creditMeters: state.creditMeters,
      sessions: state.sessions,
    };

    void AsyncStorage.setItem(WALK_STORAGE_KEY, JSON.stringify(toPersist)).catch(() => {
      // Ignore persistence failures in runtime.
    });
  }, [isHydrated, state.creditMeters, state.sessions, state.totalDistanceMeters]);

  const stopTrackingInternal = useCallback((persistSession: boolean) => {
    if (watchRef.current) {
      watchRef.current.remove();
      watchRef.current = null;
    }

    const endedAt = Date.now();

    setState((prev) => {
      let sessions = prev.sessions;

      if (
        persistSession &&
        prev.isTracking &&
        prev.currentSessionStartedAt &&
        prev.currentSessionDistanceMeters > 0
      ) {
        const session: WalkSession = {
          id: `${prev.currentSessionStartedAt}-${endedAt}`,
          startedAt: prev.currentSessionStartedAt,
          endedAt,
          distanceMeters: prev.currentSessionDistanceMeters,
          creditMeters: prev.currentSessionDistanceMeters,
          pointsCount: prev.activePath.length,
        };

        sessions = [session, ...prev.sessions].slice(0, MAX_SESSIONS);
      }

      return {
        ...prev,
        isTracking: false,
        currentSessionStartedAt: null,
        currentSessionDistanceMeters: 0,
        activePath: [],
        sessions,
      };
    });
  }, []);

  const stopTracking = useCallback(() => {
    stopTrackingInternal(true);
  }, [stopTrackingInternal]);

  useEffect(() => () => stopTrackingInternal(false), [stopTrackingInternal]);

  const appendLocationPoint = useCallback((point: WalkPoint) => {
    setState((prev) => {
      const previousPoint = prev.activePath[prev.activePath.length - 1] ?? prev.lastPosition;

      if (!previousPoint) {
        return {
          ...prev,
          activePath: [point],
          lastPosition: point,
        };
      }

      const pointDistanceMeters = distanceInMeters(previousPoint, point);

      if (pointDistanceMeters < MIN_POINT_DISTANCE_METERS) {
        return {
          ...prev,
          lastPosition: point,
        };
      }

      if (pointDistanceMeters > MAX_SEGMENT_METERS) {
        return {
          ...prev,
          lastPosition: point,
          errorMessage: 'Sinal de GPS instável detectado. Ignorando salto de posição.',
        };
      }

      return {
        ...prev,
        totalDistanceMeters: prev.totalDistanceMeters + pointDistanceMeters,
        creditMeters: prev.creditMeters + pointDistanceMeters,
        currentSessionDistanceMeters: prev.currentSessionDistanceMeters + pointDistanceMeters,
        activePath: [...prev.activePath, point],
        lastPosition: point,
        errorMessage: null,
      };
    });
  }, []);

  const startTracking = useCallback(async () => {
    if (watchRef.current || startingRef.current) {
      return;
    }

    startingRef.current = true;

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setState((prev) => ({
          ...prev,
          permissionStatus: permission.status,
          isTracking: false,
          errorMessage: 'Permissão de localização negada.',
        }));
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const firstPoint = toPointFromLocation(currentLocation);

      setState((prev) => ({
        ...prev,
        permissionStatus: permission.status,
        isTracking: true,
        activePath: [firstPoint],
        lastPosition: firstPoint,
        currentSessionStartedAt: Date.now(),
        currentSessionDistanceMeters: 0,
        errorMessage: null,
      }));

      watchRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1200,
          distanceInterval: 1,
          mayShowUserSettingsDialog: true,
        },
        (location) => {
          appendLocationPoint(toPointFromLocation(location));
        }
      );
    } catch {
      setState((prev) => ({
        ...prev,
        isTracking: false,
        errorMessage: 'Não foi possível iniciar a caminhada no mapa.',
      }));
    } finally {
      startingRef.current = false;
    }
  }, [appendLocationPoint]);

  const resetWalk = useCallback(() => {
    stopTrackingInternal(false);
    setState((prev) => ({
      ...prev,
      ...initialPersistedState,
      isTracking: false,
      activePath: [],
      lastPosition: null,
      currentSessionStartedAt: null,
      currentSessionDistanceMeters: 0,
      errorMessage: null,
    }));
  }, [stopTrackingInternal]);

  const addCredits = useCallback((amount: number) => {
    const safeAmount = Math.max(0, Math.round(amount));
    if (safeAmount <= 0) {
      return;
    }

    setState((prev) => ({
      ...prev,
      creditMeters: prev.creditMeters + safeAmount,
    }));
  }, []);

  const value = useMemo<WalkContextValue>(
    () => ({
      isHydrated,
      isTracking: state.isTracking,
      activePath: state.activePath,
      lastPosition: state.lastPosition,
      totalDistanceMeters: state.totalDistanceMeters,
      creditMeters: state.creditMeters,
      currentSessionStartedAt: state.currentSessionStartedAt,
      currentSessionDistanceMeters: state.currentSessionDistanceMeters,
      sessions: state.sessions,
      permissionStatus: state.permissionStatus,
      errorMessage: state.errorMessage,
      startTracking,
      stopTracking,
      resetWalk,
      addCredits,
    }),
    [
      isHydrated,
      resetWalk,
      startTracking,
      addCredits,
      state.activePath,
      state.creditMeters,
      state.currentSessionDistanceMeters,
      state.currentSessionStartedAt,
      state.errorMessage,
      state.isTracking,
      state.lastPosition,
      state.permissionStatus,
      state.sessions,
      state.totalDistanceMeters,
      stopTracking,
    ]
  );

  return <WalkContext.Provider value={value}>{children}</WalkContext.Provider>;
}

export function useWalk() {
  const context = useContext(WalkContext);

  if (!context) {
    throw new Error('useWalk must be used within WalkProvider.');
  }

  return context;
}
