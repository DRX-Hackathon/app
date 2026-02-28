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

import missionsConfigJson from '@/src/features/missions/data/missions.json';
import { useMedications } from '@/src/features/medications/medications-context';
import {
  useOnboarding,
  type AgeGroupId,
  type ChronicConditionId,
} from '@/src/features/onboarding/onboarding-context';

const MISSIONS_STORAGE_KEY = 'drx:missions:v1';

type MissionConfig = {
  id: string;
  title: string;
  description: string;
  timerMinutes: number;
  decayPercentage: number;
  increasePercentage: number;
  calculate?: string;
  variants?: MissionVariant[];
  [key: string]: unknown;
} & MissionRuleFilter;

type MissionRuleFilter = {
  ageGroups?: AgeGroupId[];
  minWeightKg?: number;
  maxWeightKg?: number;
  conditionsAny?: ChronicConditionId[];
  conditionsNone?: boolean;
  hasConditions?: boolean;
  minVitality?: number;
};

type MissionVariant = MissionRuleFilter & {
  title?: string;
  description?: string;
  timerMinutes?: number;
  decayPercentage?: number;
  increasePercentage?: number;
  calculate?: string;
  [key: string]: unknown;
};

type EffectiveMission = {
  id: string;
  title: string;
  description: string;
  timerMinutes: number;
  decayPercentage: number;
  increasePercentage: number;
  minVitality?: number;
};

type MissionTimerState = {
  nextDecayAt: number;
  timesCompleted: number;
  timerMs?: number;
};

type MissionsState = {
  vitality: number;
  missionTimers: Record<string, MissionTimerState>;
  medicationPenaltyKeys: string[];
};

export type MissionSummary = {
  id: string;
  title: string;
  description: string;
  timerMinutes: number;
  decayPercentage: number;
  increasePercentage: number;
  remainingMs: number;
  timesCompleted: number;
};

type MissionsContextValue = {
  isHydrated: boolean;
  vitality: number;
  missions: MissionSummary[];
  completeMission: (missionId: string) => void;
  applyMedicationTakenBoost: () => void;
  resetMissionsState: () => void;
};

const MissionsContext = createContext<MissionsContextValue | undefined>(undefined);

const DEFAULT_VITALITY = 100;
const TICK_MS = 1000;
const MEDICATION_TAKEN_BOOST_PERCENT = 5;
const MEDICATION_MISSED_PENALTY_PERCENT = 6;
const TEMPLATE_TOKEN_PATTERN = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

const RESERVED_CONFIG_KEYS = new Set([
  'id',
  'title',
  'description',
  'timerMinutes',
  'decayPercentage',
  'increasePercentage',
  'variants',
  'calculate',
  'ageGroups',
  'minWeightKg',
  'maxWeightKg',
  'conditionsAny',
  'conditionsNone',
  'hasConditions',
  'minVitality',
]);

const clampVitality = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const getTimerMs = (mission: EffectiveMission) => Math.max(0.05, mission.timerMinutes) * 60 * 1000;

const missionsCatalog = missionsConfigJson as MissionConfig[];

const conditionAliasMap: Record<ChronicConditionId, string[]> = {
  hypertension: ['hypertension', 'hipertensao'],
  diabetes: ['diabetes'],
  'heart-disease': ['heart-disease', 'heart_disease', 'insuficiencia_cardiaca'],
  arthritis: ['arthritis', 'artrite'],
  asthma: ['asthma', 'asma'],
  cholesterol: ['cholesterol', 'colesterol'],
  osteoporosis: ['osteoporosis'],
  thyroid: ['thyroid', 'tireoide'],
};

function ageGroupToApproxAge(ageGroup: AgeGroupId | null) {
  if (ageGroup === '60-70') return 65;
  if (ageGroup === '70-80') return 75;
  if (ageGroup === '80+') return 85;
  return 70;
}

function isPrimitiveTemplateValue(value: unknown): value is string | number | boolean {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
}

function addTemplateValues(source: Record<string, unknown> | undefined, values: Record<string, string>) {
  if (!source) {
    return;
  }

  for (const [key, rawValue] of Object.entries(source)) {
    if (RESERVED_CONFIG_KEYS.has(key)) {
      continue;
    }

    if (!isPrimitiveTemplateValue(rawValue)) {
      continue;
    }

    values[key] = String(rawValue);
  }
}

function evaluateCalculateExpression(
  source: string | undefined,
  user: {
    age: number;
    ageGroup: AgeGroupId | null;
    weight: number;
    conditions: string[];
    hasConditions: boolean;
  }
) {
  if (!source) {
    return undefined;
  }

  try {
    const candidate = new Function(`return (${source});`)();
    if (typeof candidate !== 'function') {
      return undefined;
    }

    return candidate(user);
  } catch {
    return undefined;
  }
}

function renderTemplateString(
  template: string,
  values: Record<string, string>,
  fallbackValue?: string
) {
  return template.replace(TEMPLATE_TOKEN_PATTERN, (_match, key: string) => {
    if (typeof values[key] === 'string') {
      return values[key];
    }

    if (typeof fallbackValue === 'string') {
      return fallbackValue;
    }

    return '';
  });
}

function isRuleApplicable(
  rule: MissionRuleFilter,
  ageGroup: AgeGroupId | null,
  weightKg: number,
  hasConditions: boolean | null,
  selectedConditions: ChronicConditionId[],
  vitality?: number
) {
  if (rule.ageGroups?.length && (!ageGroup || !rule.ageGroups.includes(ageGroup))) {
    return false;
  }

  if (typeof rule.minWeightKg === 'number' && weightKg < rule.minWeightKg) {
    return false;
  }

  if (typeof rule.maxWeightKg === 'number' && weightKg > rule.maxWeightKg) {
    return false;
  }

  if (typeof rule.hasConditions === 'boolean' && hasConditions !== rule.hasConditions) {
    return false;
  }

  if (typeof rule.minVitality === 'number' && typeof vitality === 'number' && vitality < rule.minVitality) {
    return false;
  }

  if (rule.conditionsNone && hasConditions !== false) {
    return false;
  }

  if (rule.conditionsAny?.length) {
    if (hasConditions !== true) {
      return false;
    }

    const hasAnyCondition = rule.conditionsAny.some((condition) =>
      selectedConditions.includes(condition)
    );

    if (!hasAnyCondition) {
      return false;
    }
  }

  return true;
}

function toEffectiveMission(
  mission: MissionConfig,
  ageGroup: AgeGroupId | null,
  weightKg: number,
  hasConditions: boolean | null,
  selectedConditions: ChronicConditionId[],
  vitality?: number
): EffectiveMission {
  const matchingVariant = mission.variants?.find((variant) =>
    isRuleApplicable(variant, ageGroup, weightKg, hasConditions, selectedConditions, vitality)
  );

  const expandedConditions = new Set<string>();
  for (const condition of selectedConditions) {
    expandedConditions.add(condition);
    for (const alias of conditionAliasMap[condition]) {
      expandedConditions.add(alias);
    }
  }

  const calculationUser = {
    age: ageGroupToApproxAge(ageGroup),
    ageGroup,
    weight: weightKg,
    conditions: Array.from(expandedConditions),
    hasConditions: hasConditions === true,
  };

  const calculateSource =
    typeof matchingVariant?.calculate === 'string'
      ? matchingVariant.calculate
      : typeof mission.calculate === 'string'
        ? mission.calculate
        : undefined;

  const calculationResult = evaluateCalculateExpression(calculateSource, calculationUser);
  const fallbackTemplateValue = isPrimitiveTemplateValue(calculationResult)
    ? String(calculationResult)
    : undefined;

  const templateValues: Record<string, string> = {};
  addTemplateValues(mission, templateValues);
  addTemplateValues(matchingVariant, templateValues);

  if (calculationResult && typeof calculationResult === 'object' && !Array.isArray(calculationResult)) {
    for (const [key, rawValue] of Object.entries(calculationResult)) {
      if (isPrimitiveTemplateValue(rawValue)) {
        templateValues[key] = String(rawValue);
      }
    }
  }

  const title = renderTemplateString(matchingVariant?.title ?? mission.title, templateValues, fallbackTemplateValue);
  const description = renderTemplateString(
    matchingVariant?.description ?? mission.description,
    templateValues,
    fallbackTemplateValue
  );

  return {
    id: mission.id,
    title,
    description,
    timerMinutes: matchingVariant?.timerMinutes ?? mission.timerMinutes,
    decayPercentage: matchingVariant?.decayPercentage ?? mission.decayPercentage,
    increasePercentage: matchingVariant?.increasePercentage ?? mission.increasePercentage,
    minVitality: matchingVariant?.minVitality ?? mission.minVitality,
  };
}

export function MissionsProvider({ children }: { children: ReactNode }) {
  const {
    step1AgeGroup,
    step2WeightKg,
    step3HasChronicConditions,
    step3SelectedConditions,
  } = useOnboarding();
  const { medications, isHydrated: medicationsHydrated } = useMedications();

  const applicableMissions = useMemo<EffectiveMission[]>(
    () =>
      missionsCatalog
        .map((mission) =>
          toEffectiveMission(
            mission,
            step1AgeGroup,
            step2WeightKg,
            step3HasChronicConditions,
            step3SelectedConditions,
            DEFAULT_VITALITY
          )
        ),
    [step1AgeGroup, step2WeightKg, step3HasChronicConditions, step3SelectedConditions]
  );

  const [isHydrated, setIsHydrated] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [state, setState] = useState<MissionsState>({
    vitality: DEFAULT_VITALITY,
    missionTimers: {},
    medicationPenaltyKeys: [],
  });

  const getDateKey = useCallback((date: Date) => {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      try {
        const raw = await AsyncStorage.getItem(MISSIONS_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as Partial<MissionsState>) : undefined;

        const now = Date.now();
        const parsedTimers = parsed?.missionTimers ?? {};
        const nextTimers: Record<string, MissionTimerState> = {};

        for (const mission of applicableMissions) {
          const saved = parsedTimers[mission.id];
          const timerMs = getTimerMs(mission);
          const savedNextDecayAt =
            saved && Number.isFinite(saved.nextDecayAt) ? saved.nextDecayAt : null;
          const savedTimerMs =
            saved && typeof saved.timerMs === 'number' && Number.isFinite(saved.timerMs)
              ? saved.timerMs
              : null;
          const hasLegacyCompatibleTimer =
            savedNextDecayAt !== null &&
            savedTimerMs === null &&
            savedNextDecayAt <= now + timerMs * 2 &&
            savedNextDecayAt >= now - timerMs * 4;

          const shouldReuseSavedTimer =
            savedNextDecayAt !== null &&
            ((savedTimerMs !== null && Math.abs(savedTimerMs - timerMs) <= 1000) ||
              hasLegacyCompatibleTimer);

          nextTimers[mission.id] = {
            nextDecayAt: shouldReuseSavedTimer ? savedNextDecayAt : now + timerMs,
            timesCompleted:
              saved && Number.isFinite(saved.timesCompleted) ? Math.max(0, saved.timesCompleted) : 0,
            timerMs,
          };
        }

        if (!isMounted) {
          return;
        }

        setState({
          vitality: clampVitality(
            typeof parsed?.vitality === 'number' ? parsed.vitality : DEFAULT_VITALITY
          ),
          missionTimers: nextTimers,
          medicationPenaltyKeys: Array.isArray(parsed?.medicationPenaltyKeys)
            ? parsed.medicationPenaltyKeys.filter((item): item is string => typeof item === 'string')
            : [],
        });
      } catch {
        if (!isMounted) {
          return;
        }

        const now = Date.now();
        const nextTimers = Object.fromEntries(
          applicableMissions.map((mission) => [
            mission.id,
            { nextDecayAt: now + getTimerMs(mission), timesCompleted: 0, timerMs: getTimerMs(mission) },
          ])
        );

        setState({
          vitality: DEFAULT_VITALITY,
          missionTimers: nextTimers,
          medicationPenaltyKeys: [],
        });
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    };

    setIsHydrated(false);
    void hydrate();

    return () => {
      isMounted = false;
    };
  }, [applicableMissions]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    void AsyncStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(state)).catch(() => {
      // Ignore storage failures in runtime.
    });
  }, [isHydrated, state]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      setState((prev) => {
        let nextVitality = prev.vitality;
        let changed = false;
        const nextTimers = { ...prev.missionTimers };
        let nextMedicationPenaltyKeys = prev.medicationPenaltyKeys;

        for (const mission of applicableMissions) {
          const timerMs = getTimerMs(mission);
          const savedTimer = nextTimers[mission.id];
          const currentTimer = savedTimer ?? {
            nextDecayAt: now + timerMs,
            timesCompleted: 0,
            timerMs,
          };

          let nextDecayAt = currentTimer.nextDecayAt;
          let totalDecay = 0;
          const timerChanged =
            !Number.isFinite(currentTimer.timerMs) ||
            Math.abs((currentTimer.timerMs ?? timerMs) - timerMs) > 1000;

          if (timerChanged) {
            nextDecayAt = now + timerMs;
          }

          while (now >= nextDecayAt) {
            totalDecay += mission.decayPercentage;
            nextDecayAt += timerMs;
          }

          if (
            !savedTimer ||
            nextDecayAt !== currentTimer.nextDecayAt ||
            timerChanged ||
            currentTimer.timerMs !== timerMs
          ) {
            nextTimers[mission.id] = {
              ...currentTimer,
              nextDecayAt,
              timerMs,
            };
            changed = true;
          }

          if (totalDecay > 0) {
            nextVitality -= totalDecay;
            changed = true;
          }
        }

        if (medicationsHydrated && medications.length > 0) {
          const nowDate = new Date(now);
          const todayKey = getDateKey(nowDate);
          const currentMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

          for (const medication of medications) {
            const windowStart = medication.hour * 60 + medication.minute;
            const windowEnd = windowStart + 29;
            const shouldPenalize =
              currentMinutes > windowEnd && medication.lastTakenDateKey !== todayKey;

            if (!shouldPenalize) {
              continue;
            }

            const penaltyKey = `${medication.id}:${todayKey}`;
            if (nextMedicationPenaltyKeys.includes(penaltyKey)) {
              continue;
            }

            nextVitality -= MEDICATION_MISSED_PENALTY_PERCENT;
            nextMedicationPenaltyKeys = [...nextMedicationPenaltyKeys, penaltyKey];
            changed = true;
          }
        }

        const clampedVitality = clampVitality(nextVitality);
        if (clampedVitality !== prev.vitality) {
          changed = true;
        }

        if (!changed) {
          return prev;
        }

        return {
          vitality: clampedVitality,
          missionTimers: nextTimers,
          medicationPenaltyKeys: nextMedicationPenaltyKeys,
        };
      });
    }, TICK_MS);

    return () => clearInterval(interval);
  }, [applicableMissions, getDateKey, isHydrated, medications, medicationsHydrated]);

  const completeMission = useCallback(
    (missionId: string) => {
      const mission = applicableMissions.find((item) => item.id === missionId);
      if (!mission) {
        return;
      }

      const now = Date.now();
      const timerMs = getTimerMs(mission);

      setState((prev) => {
        const currentTimer = prev.missionTimers[missionId] ?? {
          nextDecayAt: now + timerMs,
          timesCompleted: 0,
          timerMs,
        };

        return {
          ...prev,
          vitality: clampVitality(prev.vitality + mission.increasePercentage),
          missionTimers: {
            ...prev.missionTimers,
            [missionId]: {
              nextDecayAt: now + timerMs,
              timesCompleted: currentTimer.timesCompleted + 1,
              timerMs,
            },
          },
        };
      });
      setNowMs(now);
    },
    [applicableMissions]
  );

  const resetMissionsState = useCallback(() => {
    const now = Date.now();
    const resetTimers = Object.fromEntries(
      applicableMissions.map((mission) => [
        mission.id,
        { nextDecayAt: now + getTimerMs(mission), timesCompleted: 0, timerMs: getTimerMs(mission) },
      ])
    );

    setState({
      vitality: DEFAULT_VITALITY,
      missionTimers: resetTimers,
      medicationPenaltyKeys: [],
    });
    setNowMs(now);
  }, [applicableMissions]);

  const applyMedicationTakenBoost = useCallback(() => {
    setState((prev) => ({
      ...prev,
      vitality: clampVitality(prev.vitality + MEDICATION_TAKEN_BOOST_PERCENT),
    }));
  }, []);

  const missions = useMemo<MissionSummary[]>(
    () =>
      applicableMissions.map((mission) => {
        const timer = state.missionTimers[mission.id];
        const fallbackNext = nowMs + getTimerMs(mission);
        const nextDecayAt = timer?.nextDecayAt ?? fallbackNext;

        return {
          id: mission.id,
          title: mission.title,
          description: mission.description,
          timerMinutes: mission.timerMinutes,
          decayPercentage: mission.decayPercentage,
          increasePercentage: mission.increasePercentage,
          remainingMs: Math.max(0, nextDecayAt - nowMs),
          timesCompleted: timer?.timesCompleted ?? 0,
        };
      }),
    [applicableMissions, nowMs, state.missionTimers]
  );

  const value = useMemo<MissionsContextValue>(
    () => ({
      isHydrated,
      vitality: state.vitality,
      missions,
      completeMission,
      applyMedicationTakenBoost,
      resetMissionsState,
    }),
    [applyMedicationTakenBoost, completeMission, isHydrated, missions, resetMissionsState, state.vitality]
  );

  return <MissionsContext.Provider value={value}>{children}</MissionsContext.Provider>;
}

export function useMissions() {
  const context = useContext(MissionsContext);

  if (!context) {
    throw new Error('useMissions must be used within MissionsProvider.');
  }

  return context;
}
