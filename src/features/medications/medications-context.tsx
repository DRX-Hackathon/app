import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

const MEDICATIONS_STORAGE_KEY = 'drx:medications:v1';

export type Medication = {
  id: string;
  name: string;
  hour: number;
  minute: number;
  quantity: number;
  lastTakenDateKey: string | null;
};

type MedicationsState = {
  medications: Medication[];
};

type MedicationsContextValue = {
  isHydrated: boolean;
  medications: Medication[];
  addMedication: (input: { name: string; hour: number; minute?: number; quantity: number }) => void;
  takeMedicationNow: (medicationId: string) => { ok: boolean; message: string };
  deleteMedication: (medicationId: string) => void;
  resetMedications: () => void;
};

const initialState: MedicationsState = {
  medications: [],
};

const MedicationsContext = createContext<MedicationsContextValue | undefined>(undefined);

function pad2(value: number) {
  return value.toString().padStart(2, '0');
}

function getDateKey(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatTimeFromMinutes(totalMinutes: number) {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hour = Math.floor(normalized / 60);
  const minute = normalized % 60;
  return `${pad2(hour)}:${pad2(minute)}`;
}

function isWithinThirtyMinutesWindow(scheduledMinutes: number, nowMinutes: number) {
  let delta = nowMinutes - scheduledMinutes;
  if (delta < -720) delta += 1440;
  if (delta > 720) delta -= 1440;
  return delta >= -30 && delta <= 30;
}

function clampHour(value: number) {
  return ((Math.round(value) % 24) + 24) % 24;
}

function clampMinute(value: number) {
  const normalized = Math.min(59, Math.max(0, Math.round(value)));
  return normalized < 30 ? 0 : 30;
}

function clampQuantity(value: number) {
  return Math.min(20, Math.max(1, Math.round(value)));
}

function isMedicationWindowOpen(medication: Medication, now: Date) {
  const scheduledMinutes = medication.hour * 60 + medication.minute;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return isWithinThirtyMinutesWindow(scheduledMinutes, nowMinutes);
}

function parseMedication(item: unknown): Medication | null {
  if (!item || typeof item !== 'object') {
    return null;
  }

  const candidate = item as Partial<Medication>;
  if (typeof candidate.id !== 'string' || typeof candidate.name !== 'string') {
    return null;
  }

  if (
    typeof candidate.hour !== 'number' ||
    typeof candidate.minute !== 'number' ||
    typeof candidate.quantity !== 'number'
  ) {
    return null;
  }

  return {
    id: candidate.id,
    name: candidate.name,
    hour: clampHour(candidate.hour),
    minute: clampMinute(candidate.minute),
    quantity: clampQuantity(candidate.quantity),
    lastTakenDateKey:
      typeof candidate.lastTakenDateKey === 'string' ? candidate.lastTakenDateKey : null,
  };
}

export function MedicationsProvider({ children }: { children: ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [state, setState] = useState<MedicationsState>(initialState);

  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      try {
        const raw = await AsyncStorage.getItem(MEDICATIONS_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as Partial<MedicationsState>) : undefined;
        const parsedList = Array.isArray(parsed?.medications)
          ? parsed.medications
              .map((item) => parseMedication(item))
              .filter((item): item is Medication => item !== null)
          : [];

        if (!isMounted) {
          return;
        }

        setState({
          medications: parsedList,
        });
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

    void AsyncStorage.setItem(MEDICATIONS_STORAGE_KEY, JSON.stringify(state)).catch(() => {
      // Ignore storage write failures in runtime.
    });
  }, [isHydrated, state]);

  const addMedication = useCallback(
    (input: { name: string; hour: number; minute?: number; quantity: number }) => {
      const cleanName = input.name.trim();
      if (!cleanName) {
        return;
      }

      const newMedication: Medication = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: cleanName,
        hour: clampHour(input.hour),
        minute: clampMinute(input.minute ?? 0),
        quantity: clampQuantity(input.quantity),
        lastTakenDateKey: null,
      };

      setState((prev) => ({
        medications: [newMedication, ...prev.medications],
      }));
    },
    []
  );

  const takeMedicationNow = useCallback((medicationId: string) => {
    const now = new Date();
    const todayKey = getDateKey(now);

    let response: { ok: boolean; message: string } = {
      ok: false,
      message: 'Remédio não encontrado.',
    };

    setState((prev) => {
      const medication = prev.medications.find((item) => item.id === medicationId);
      if (!medication) {
        response = { ok: false, message: 'Remédio não encontrado.' };
        return prev;
      }

      if (!isMedicationWindowOpen(medication, now)) {
        response = {
          ok: false,
          message: `Este remédio só pode ser tomado entre ${formatTimeFromMinutes(
            medication.hour * 60 + medication.minute - 30
          )} e ${formatTimeFromMinutes(medication.hour * 60 + medication.minute + 30)}.`,
        };
        return prev;
      }

      if (medication.lastTakenDateKey === todayKey) {
        response = { ok: false, message: 'Dose de hoje já registrada.' };
        return prev;
      }

      response = { ok: true, message: 'Dose registrada com sucesso.' };
      return {
        medications: prev.medications.map((item) =>
          item.id === medicationId ? { ...item, lastTakenDateKey: todayKey } : item
        ),
      };
    });

    return response;
  }, []);

  const resetMedications = useCallback(() => {
    setState(initialState);
  }, []);

  const deleteMedication = useCallback((medicationId: string) => {
    setState((prev) => ({
      medications: prev.medications.filter((item) => item.id !== medicationId),
    }));
  }, []);

  const value = useMemo<MedicationsContextValue>(
    () => ({
      isHydrated,
      medications: state.medications,
      addMedication,
      takeMedicationNow,
      deleteMedication,
      resetMedications,
    }),
    [
      addMedication,
      deleteMedication,
      isHydrated,
      resetMedications,
      state.medications,
      takeMedicationNow,
    ]
  );

  return <MedicationsContext.Provider value={value}>{children}</MedicationsContext.Provider>;
}

export function useMedications() {
  const context = useContext(MedicationsContext);

  if (!context) {
    throw new Error('useMedications must be used within MedicationsProvider.');
  }

  return context;
}
