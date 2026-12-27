import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo, useReducer } from 'react';
import { getEnforcementAvailability, getLicensingAvailability } from './selectionAvailability';
import {
  MAX_ENFORCEMENT_SELECTIONS,
  type UnifiedMatchesActionAvailability,
  type UnifiedMatchesOfferResult,
  type UnifiedMatchesSelectionItem,
} from './types';

interface SelectionState {
  selectionsById: ReadonlyMap<string, UnifiedMatchesSelectionItem>;
  licensingResults?: readonly UnifiedMatchesOfferResult[];
  isSelectionLimitFeedbackVisible: boolean;
}

type SelectionAction =
  | { type: 'toggle'; item: UnifiedMatchesSelectionItem }
  | { type: 'add-many'; items: readonly UnifiedMatchesSelectionItem[] }
  | { type: 'remove'; id: string }
  | { type: 'clear' }
  | { type: 'complete-enforcement'; accepted: boolean }
  | { type: 'replace-with-licensing-results'; results: readonly UnifiedMatchesOfferResult[] }
  | { type: 'merge-licensing-results'; results: readonly UnifiedMatchesOfferResult[] }
  | { type: 'dismiss-licensing-results' }
  | { type: 'dismiss-limit-feedback' };

const initialState: SelectionState = {
  selectionsById: new Map(),
  isSelectionLimitFeedbackVisible: false,
};

const addItems = (
  current: ReadonlyMap<string, UnifiedMatchesSelectionItem>,
  items: readonly UnifiedMatchesSelectionItem[],
): Pick<SelectionState, 'selectionsById' | 'isSelectionLimitFeedbackVisible'> => {
  const next = new Map(current);
  let didReachLimit = false;

  items.forEach((item) => {
    if (next.has(item.id)) {
      return;
    }
    if (next.size >= MAX_ENFORCEMENT_SELECTIONS) {
      didReachLimit = true;
      return;
    }
    next.set(item.id, item);
  });

  return {
    selectionsById: next,
    isSelectionLimitFeedbackVisible: didReachLimit,
  };
};

const selectionReducer = (state: SelectionState, action: SelectionAction): SelectionState => {
  switch (action.type) {
    case 'toggle': {
      if (state.licensingResults) {
        return state;
      }
      if (state.selectionsById.has(action.item.id)) {
        const next = new Map(state.selectionsById);
        next.delete(action.item.id);
        return {
          ...state,
          selectionsById: next,
          isSelectionLimitFeedbackVisible: false,
        };
      }
      return {
        ...state,
        ...addItems(state.selectionsById, [action.item]),
      };
    }
    case 'add-many':
      if (state.licensingResults) {
        return state;
      }
      return {
        ...state,
        ...addItems(state.selectionsById, action.items),
      };
    case 'remove': {
      const next = new Map(state.selectionsById);
      next.delete(action.id);
      return {
        ...state,
        selectionsById: next,
        isSelectionLimitFeedbackVisible: false,
      };
    }
    case 'clear':
      return initialState;
    case 'complete-enforcement':
      return action.accepted ? initialState : state;
    case 'replace-with-licensing-results':
      return {
        selectionsById: new Map(),
        licensingResults: [...action.results],
        isSelectionLimitFeedbackVisible: false,
      };
    case 'merge-licensing-results': {
      if (!state.licensingResults) {
        return state;
      }
      const resultsBySelectionId = new Map(
        action.results.map((result) => [result.selection.id, result]),
      );
      return {
        ...state,
        licensingResults: state.licensingResults.map(
          (result) => resultsBySelectionId.get(result.selection.id) ?? result,
        ),
      };
    }
    case 'dismiss-licensing-results':
      return initialState;
    case 'dismiss-limit-feedback':
      return {
        ...state,
        isSelectionLimitFeedbackVisible: false,
      };
    default:
      return state;
  }
};

interface UnifiedMatchesSelectionContextValue {
  selections: readonly UnifiedMatchesSelectionItem[];
  licensingResults?: readonly UnifiedMatchesOfferResult[];
  licensingAvailability: UnifiedMatchesActionAvailability;
  enforcementAvailability: UnifiedMatchesActionAvailability;
  isSelectionLimitFeedbackVisible: boolean;
  isSelected: (id: string) => boolean;
  toggleSelection: (item: UnifiedMatchesSelectionItem) => void;
  addSelections: (items: readonly UnifiedMatchesSelectionItem[]) => void;
  removeSelection: (id: string) => void;
  clearSelections: () => void;
  completeEnforcementSubmission: (accepted: boolean) => void;
  replaceWithLicensingResults: (results: readonly UnifiedMatchesOfferResult[]) => void;
  mergeLicensingResults: (results: readonly UnifiedMatchesOfferResult[]) => void;
  dismissLicensingResults: () => void;
  dismissSelectionLimitFeedback: () => void;
}

const UnifiedMatchesSelectionContext = createContext<UnifiedMatchesSelectionContextValue | null>(
  null,
);

export const UnifiedMatchesSelectionProvider = ({ children }: { children: ReactNode }) => {
  const [state, dispatch] = useReducer(selectionReducer, initialState);
  const selections = useMemo(
    () => Array.from(state.selectionsById.values()),
    [state.selectionsById],
  );
  const licensingAvailability = useMemo(() => getLicensingAvailability(selections), [selections]);
  const enforcementAvailability = useMemo(
    () => getEnforcementAvailability(selections),
    [selections],
  );
  const isSelected = useCallback(
    (id: string) => state.selectionsById.has(id),
    [state.selectionsById],
  );
  const toggleSelection = useCallback((item: UnifiedMatchesSelectionItem) => {
    dispatch({ type: 'toggle', item });
  }, []);
  const addSelections = useCallback((items: readonly UnifiedMatchesSelectionItem[]) => {
    dispatch({ type: 'add-many', items });
  }, []);
  const removeSelection = useCallback((id: string) => {
    dispatch({ type: 'remove', id });
  }, []);
  const clearSelections = useCallback(() => {
    dispatch({ type: 'clear' });
  }, []);
  const completeEnforcementSubmission = useCallback((accepted: boolean) => {
    dispatch({ type: 'complete-enforcement', accepted });
  }, []);
  const replaceWithLicensingResults = useCallback(
    (results: readonly UnifiedMatchesOfferResult[]) => {
      dispatch({ type: 'replace-with-licensing-results', results });
    },
    [],
  );
  const mergeLicensingResults = useCallback((results: readonly UnifiedMatchesOfferResult[]) => {
    dispatch({ type: 'merge-licensing-results', results });
  }, []);
  const dismissLicensingResults = useCallback(() => {
    dispatch({ type: 'dismiss-licensing-results' });
  }, []);
  const dismissSelectionLimitFeedback = useCallback(() => {
    dispatch({ type: 'dismiss-limit-feedback' });
  }, []);
  const value = useMemo<UnifiedMatchesSelectionContextValue>(
    () => ({
      selections,
      licensingResults: state.licensingResults,
      licensingAvailability,
      enforcementAvailability,
      isSelectionLimitFeedbackVisible: state.isSelectionLimitFeedbackVisible,
      isSelected,
      toggleSelection,
      addSelections,
      removeSelection,
      clearSelections,
      completeEnforcementSubmission,
      replaceWithLicensingResults,
      mergeLicensingResults,
      dismissLicensingResults,
      dismissSelectionLimitFeedback,
    }),
    [
      addSelections,
      clearSelections,
      completeEnforcementSubmission,
      dismissLicensingResults,
      dismissSelectionLimitFeedback,
      enforcementAvailability,
      isSelected,
      licensingAvailability,
      mergeLicensingResults,
      removeSelection,
      replaceWithLicensingResults,
      selections,
      state.isSelectionLimitFeedbackVisible,
      state.licensingResults,
      toggleSelection,
    ],
  );

  return (
    <UnifiedMatchesSelectionContext.Provider value={value}>
      {children}
    </UnifiedMatchesSelectionContext.Provider>
  );
};

export const useUnifiedMatchesSelection = (): UnifiedMatchesSelectionContextValue => {
  const context = useContext(UnifiedMatchesSelectionContext);
  if (!context) {
    throw new Error(
      'useUnifiedMatchesSelection must be used within UnifiedMatchesSelectionProvider',
    );
  }
  return context;
};
