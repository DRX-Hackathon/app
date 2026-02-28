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

const ONBOARDING_STORAGE_KEY = 'drx:onboarding:v1';

export type AgeGroupId = '60-70' | '70-80' | '80+';
export type ChronicConditionId =
  | 'hypertension'
  | 'diabetes'
  | 'heart-disease'
  | 'arthritis'
  | 'asthma'
  | 'cholesterol'
  | 'osteoporosis'
  | 'thyroid';

type OnboardingState = {
  isCompleted: boolean;
  step1Name: string;
  step1AgeGroup: AgeGroupId | null;
  step2WeightKg: number;
  step3HasChronicConditions: boolean | null;
  step3SelectedConditions: ChronicConditionId[];
};

type OnboardingContextValue = {
  isHydrated: boolean;
  isCompleted: boolean;
  step1Name: string;
  step1AgeGroup: AgeGroupId | null;
  step2WeightKg: number;
  step3HasChronicConditions: boolean | null;
  step3SelectedConditions: ChronicConditionId[];
  setStep1Name: (name: string) => void;
  selectStep1AgeGroup: (ageGroup: AgeGroupId) => void;
  setStep2WeightKg: (weightKg: number) => void;
  setStep3HasChronicConditions: (hasConditions: boolean) => void;
  toggleStep3Condition: (conditionId: ChronicConditionId) => void;
  markOnboardingCompleted: () => void;
  resetOnboarding: () => void;
};

const initialState: OnboardingState = {
  isCompleted: false,
  step1Name: '',
  step1AgeGroup: null,
  step2WeightKg: 72,
  step3HasChronicConditions: null,
  step3SelectedConditions: [],
};

const chronicConditions = new Set<ChronicConditionId>([
  'hypertension',
  'diabetes',
  'heart-disease',
  'arthritis',
  'asthma',
  'cholesterol',
  'osteoporosis',
  'thyroid',
]);

const OnboardingContext = createContext<OnboardingContextValue | undefined>(undefined);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OnboardingState>(initialState);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadState = async () => {
      try {
        const raw = await AsyncStorage.getItem(ONBOARDING_STORAGE_KEY);
        if (!raw || !isMounted) {
          return;
        }

        const parsed = JSON.parse(raw) as Partial<OnboardingState>;

        const parsedWeight = typeof parsed.step2WeightKg === 'number' ? parsed.step2WeightKg : 72;
        const safeWeight = Number.isFinite(parsedWeight)
          ? Math.min(120, Math.max(40, Math.round(parsedWeight)))
          : 72;
        const parsedHasConditions =
          typeof parsed.step3HasChronicConditions === 'boolean'
            ? parsed.step3HasChronicConditions
            : null;
        const parsedSelectedConditions = Array.isArray(parsed.step3SelectedConditions)
          ? parsed.step3SelectedConditions.filter(
              (condition): condition is ChronicConditionId =>
                typeof condition === 'string' && chronicConditions.has(condition as ChronicConditionId)
            )
          : [];

        setState({
          isCompleted: Boolean(parsed.isCompleted),
          step1Name: typeof parsed.step1Name === 'string' ? parsed.step1Name.trim().slice(0, 40) : '',
          step1AgeGroup:
            parsed.step1AgeGroup === '60-70' ||
            parsed.step1AgeGroup === '70-80' ||
            parsed.step1AgeGroup === '80+'
              ? parsed.step1AgeGroup
              : null,
          step2WeightKg: safeWeight,
          step3HasChronicConditions: parsedHasConditions,
          step3SelectedConditions: parsedHasConditions === false ? [] : parsedSelectedConditions,
        });
      } catch {
        setState(initialState);
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    };

    loadState();

    return () => {
      isMounted = false;
    };
  }, []);

  const updateState = useCallback((updater: (prev: OnboardingState) => OnboardingState) => {
    setState((prev) => {
      const nextState = updater(prev);
      void AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(nextState)).catch(() => {
        // Ignore storage write failures and keep in-memory state.
      });
      return nextState;
    });
  }, []);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      isHydrated,
      isCompleted: state.isCompleted,
      step1Name: state.step1Name,
      step1AgeGroup: state.step1AgeGroup,
      step2WeightKg: state.step2WeightKg,
      step3HasChronicConditions: state.step3HasChronicConditions,
      step3SelectedConditions: state.step3SelectedConditions,
      setStep1Name: (name) => {
        const safeName = name.trim().slice(0, 40);
        updateState((prev) => ({
          ...prev,
          step1Name: safeName,
        }));
      },
      selectStep1AgeGroup: (ageGroup) => {
        updateState((prev) => ({
          ...prev,
          step1AgeGroup: ageGroup,
        }));
      },
      setStep2WeightKg: (weightKg) => {
        const safeWeight = Math.min(120, Math.max(40, Math.round(weightKg)));
        updateState((prev) => ({
          ...prev,
          step2WeightKg: safeWeight,
        }));
      },
      setStep3HasChronicConditions: (hasConditions) => {
        updateState((prev) => ({
          ...prev,
          step3HasChronicConditions: hasConditions,
          step3SelectedConditions: hasConditions ? prev.step3SelectedConditions : [],
        }));
      },
      toggleStep3Condition: (conditionId) => {
        if (!state.step3HasChronicConditions) {
          return;
        }

        updateState((prev) => {
          if (!prev.step3HasChronicConditions) {
            return prev;
          }

          const isSelected = prev.step3SelectedConditions.includes(conditionId);
          const nextConditions = isSelected
            ? prev.step3SelectedConditions.filter((item) => item !== conditionId)
            : [...prev.step3SelectedConditions, conditionId];

          return {
            ...prev,
            step3SelectedConditions: nextConditions,
          };
        });
      },
      markOnboardingCompleted: () => {
        updateState((prev) => ({
          ...prev,
          isCompleted: true,
        }));
      },
      resetOnboarding: () => {
        updateState(() => initialState);
      },
    }),
    [isHydrated, state, updateState]
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within OnboardingProvider.');
  }

  return context;
}
