import { useCallback, useMemo, useState } from 'react';
import {
  DefaultPresetsPerCategory,
  MaxCustomCategories,
  isCategoryEmpty,
} from '../constants/presetChatConstants';
import type { CategoryFormState, CategoryGroupResponse, Preset, PresetStatus } from '../types';

const createEmptyPresets = (count: number): Preset[] =>
  Array.from({ length: count }, () => ({
    id: crypto.randomUUID(),
    text: '',
    state: 'DRAFT' as const,
    isNew: true,
  }));

function mapCategoryGroupsToFormState(
  categoryGroups: CategoryGroupResponse[],
  overallStatus?: PresetStatus,
): CategoryFormState[] {
  return categoryGroups.flatMap((group) =>
    group.categories
      .filter((category) => !(overallStatus === 'ROBLOX_DEFAULT' && category.name === 'General'))
      .map((category) => ({
        id: category.id,
        name: category.name,
        state: category.state,
        isNew: false,
        presets: category.presets.map((preset) => ({
          id: preset.id,
          text: preset.value,
          state: preset.state,
          rejectionReason: preset.rejectionReason,
          isNew: false,
        })),
      })),
  );
}

function categoriesMatchServer(current: CategoryFormState[], server: CategoryFormState[]): boolean {
  if (current.length !== server.length) {
    return false;
  }
  return current.every((cat, i) => {
    const serverCat = server[i];
    if (cat.name !== serverCat.name || cat.state !== serverCat.state) {
      return false;
    }
    if (cat.presets.length !== serverCat.presets.length) {
      return false;
    }
    return cat.presets.every(
      (p, j) => p.text === serverCat.presets[j].text && p.state === serverCat.presets[j].state,
    );
  });
}

export type UseCategoryManagerReturn = {
  categories: CategoryFormState[];
  hasChanges: boolean;
  addCategory: () => void;
  removeCategory: (id: string) => void;
  removeEmptyCategories: () => void;
  markCategoriesSaved: () => void;
  updateCategoryName: (id: string, name: string) => void;
  addPreset: (categoryId: string) => void;
  removePreset: (categoryId: string, presetId: string) => void;
  updatePresetText: (categoryId: string, presetId: string, text: string) => void;
  reorderPresets: (categoryId: string, presetIds: string[]) => void;
  canAddCategory: boolean;
};

const useCategoryManager = (
  initialCategoryGroups?: CategoryGroupResponse[],
  overallStatus?: PresetStatus,
): UseCategoryManagerReturn => {
  const [prevData, setPrevData] = useState(initialCategoryGroups);
  const [categories, setCategories] = useState<CategoryFormState[]>(() =>
    initialCategoryGroups ? mapCategoryGroupsToFormState(initialCategoryGroups, overallStatus) : [],
  );

  const [serverCategories, setServerCategories] = useState<CategoryFormState[]>(() =>
    initialCategoryGroups ? mapCategoryGroupsToFormState(initialCategoryGroups, overallStatus) : [],
  );

  if (initialCategoryGroups !== prevData) {
    setPrevData(initialCategoryGroups);
    if (initialCategoryGroups) {
      const mapped = mapCategoryGroupsToFormState(initialCategoryGroups, overallStatus);
      setCategories(mapped);
      setServerCategories(mapped);
    }
  }

  const addCategory = useCallback(() => {
    setCategories((prev) => {
      if (prev.length >= MaxCustomCategories) {
        return prev;
      }
      const newCategory: CategoryFormState = {
        id: crypto.randomUUID(),
        name: '',
        presets: createEmptyPresets(DefaultPresetsPerCategory),
        state: 'DRAFT',
        isNew: true,
      };
      return [...prev, newCategory];
    });
  }, []);

  const removeCategory = useCallback((id: string) => {
    setCategories((prev) => prev.filter((category) => category.id !== id));
  }, []);

  const updateCategoryName = useCallback(
    (id: string, name: string) => {
      setCategories((prev) =>
        prev.map((category) => {
          if (category.id !== id) {
            return category;
          }
          const serverCat = serverCategories.find((c) => c.id === id);
          const state = serverCat && name === serverCat.name ? serverCat.state : 'DRAFT';
          return { ...category, name, state };
        }),
      );
    },
    [serverCategories],
  );

  const addPreset = useCallback((categoryId: string) => {
    setCategories((prev) =>
      prev.map((category) => {
        if (category.id !== categoryId) {
          return category;
        }
        const newPreset: Preset = {
          id: crypto.randomUUID(),
          text: '',
          state: 'DRAFT',
          isNew: true,
        };
        return { ...category, presets: [...category.presets, newPreset] };
      }),
    );
  }, []);

  const removePreset = useCallback((categoryId: string, presetId: string) => {
    setCategories((prev) =>
      prev.map((category) => {
        if (category.id !== categoryId) {
          return category;
        }
        return { ...category, presets: category.presets.filter((p) => p.id !== presetId) };
      }),
    );
  }, []);

  const updatePresetText = useCallback(
    (categoryId: string, presetId: string, text: string) => {
      setCategories((prev) =>
        prev.map((category) => {
          if (category.id !== categoryId) {
            return category;
          }
          const serverCat = serverCategories.find((c) => c.id === categoryId);
          return {
            ...category,
            presets: category.presets.map((p) => {
              if (p.id !== presetId) {
                return p;
              }
              const serverPreset = serverCat?.presets.find((sp) => sp.id === presetId);
              const state =
                serverPreset && text === serverPreset.text ? serverPreset.state : 'DRAFT';
              return { ...p, text, state };
            }),
          };
        }),
      );
    },
    [serverCategories],
  );

  const reorderPresets = useCallback(
    (categoryId: string, presetIds: string[]) => {
      const serverPresets = new Map<
        string,
        Map<string, { index: number; text: string; state: PresetStatus }>
      >();
      for (const group of prevData ?? []) {
        for (const cat of group.categories) {
          serverPresets.set(
            cat.id,
            new Map(cat.presets.map((p, i) => [p.id, { index: i, text: p.value, state: p.state }])),
          );
        }
      }

      setCategories((prev) =>
        prev.map((category) => {
          if (category.id !== categoryId) {
            return category;
          }
          const presetMap = new Map(category.presets.map((p) => [p.id, p]));
          const serverCat = serverPresets.get(category.id);
          const reordered = presetIds
            .map((id) => presetMap.get(id))
            .filter((p): p is Preset => p !== undefined);
          return {
            ...category,
            presets: reordered.map((p, i) => {
              const server = serverCat?.get(p.id);
              // An edited row stays a draft: its new text has not been reviewed, so the server
              // state (and any rejection reason) does not apply to it.
              if (server != null && server.index === i && server.text === p.text) {
                return { ...p, state: server.state };
              }
              return { ...p, state: 'DRAFT' as const };
            }),
          };
        }),
      );
    },
    [prevData],
  );

  const removeEmptyCategories = useCallback(() => {
    setCategories((prev) => prev.filter((category) => !isCategoryEmpty(category)));
  }, []);

  // Marks every current row as saved so blank rows kept through a save surface validation errors
  // immediately, independent of what the refetch returns (structural sharing can otherwise leave
  // just-added rows flagged as new). Call this only after a save/publish succeeds.
  const markCategoriesSaved = useCallback(() => {
    setCategories((prev) =>
      prev.map((category) => ({
        ...category,
        isNew: false,
        presets: category.presets.map((preset) => ({ ...preset, isNew: false })),
      })),
    );
  }, []);

  const canAddCategory = categories.length < MaxCustomCategories;
  const hasChanges = useMemo(
    () => !categoriesMatchServer(categories, serverCategories),
    [categories, serverCategories],
  );

  return {
    categories,
    hasChanges,
    addCategory,
    removeCategory,
    removeEmptyCategories,
    markCategoriesSaved,
    updateCategoryName,
    addPreset,
    removePreset,
    updatePresetText,
    reorderPresets,
    canAddCategory,
  };
};

export default useCategoryManager;
