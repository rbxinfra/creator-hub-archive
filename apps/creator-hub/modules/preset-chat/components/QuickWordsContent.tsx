import { type FunctionComponent, useCallback } from 'react';
import { Button } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';
import {
  DefaultMaxPresetsPerCategory,
  DefaultMinPresetsPerCategory,
  MaxCustomCategories,
} from '../constants/presetChatConstants';
import type { UseCategoryManagerReturn } from '../hooks/useCategoryManager';
import type { CategoryFormState, PresetStatus } from '../types';
import CategoryGroup from './CategoryGroup';
import PresetTable from './PresetTable';

type QuickWordsContentProps = {
  categoryManager: UseCategoryManagerReturn;
  overallStatus?: PresetStatus;
  isPublishPending?: boolean;
  isSavePending?: boolean;
  isPresetChatFetching?: boolean;
};

type CategoryItemProps = {
  category: CategoryFormState;
  categoryIndex: number;
  minPresetsPerCategory: number;
  maxPresetsPerCategory: number;
  isDisabled?: boolean;
  overrideStatus?: PresetStatus;
  removeCategory: (id: string) => void;
  updateCategoryName: (id: string, name: string) => void;
  addPreset: (categoryId: string) => void;
  removePreset: (categoryId: string, presetId: string) => void;
  updatePresetText: (categoryId: string, presetId: string, text: string) => void;
  reorderPresets: (categoryId: string, presetIds: string[]) => void;
};

const CategoryItem: FunctionComponent<CategoryItemProps> = ({
  category,
  categoryIndex,
  minPresetsPerCategory,
  maxPresetsPerCategory,
  isDisabled,
  overrideStatus,
  removeCategory,
  updateCategoryName,
  addPreset,
  removePreset,
  updatePresetText,
  reorderPresets,
}) => {
  const handleDeleteCategory = useCallback(
    () => removeCategory(category.id),
    [removeCategory, category.id],
  );

  const handleAddPreset = useCallback(() => addPreset(category.id), [addPreset, category.id]);

  const handleDeletePreset = useCallback(
    (presetId: string) => removePreset(category.id, presetId),
    [removePreset, category.id],
  );

  const handleUpdatePresetText = useCallback(
    (presetId: string, text: string) => updatePresetText(category.id, presetId, text),
    [updatePresetText, category.id],
  );

  const handleReorderPresets = useCallback(
    (presetIds: string[]) => reorderPresets(category.id, presetIds),
    [reorderPresets, category.id],
  );

  return (
    <CategoryGroup
      categoryIndex={categoryIndex}
      category={category}
      onNameChange={updateCategoryName}
      isDisabled={isDisabled}
      overrideStatus={overrideStatus}>
      <PresetTable
        presets={category.presets}
        minPresetsPerCategory={minPresetsPerCategory}
        maxPresetsPerCategory={maxPresetsPerCategory}
        onAddPreset={handleAddPreset}
        onDeletePreset={handleDeletePreset}
        onUpdatePresetText={handleUpdatePresetText}
        onReorderPresets={handleReorderPresets}
        onDeleteCategory={handleDeleteCategory}
        canAddPreset={category.presets.length < maxPresetsPerCategory}
        isDisabled={isDisabled}
        overrideStatus={overrideStatus}
      />
    </CategoryGroup>
  );
};

const QuickWordsContent: FunctionComponent<QuickWordsContentProps> = ({
  categoryManager,
  overallStatus,
  isPublishPending,
  isSavePending,
  isPresetChatFetching,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);
  const { settings } = useSettings();
  const isPublishing = overallStatus === 'PUBLISHING' || (isPublishPending ?? false);
  const isBusy = isPublishing || (isSavePending ?? false) || (isPresetChatFetching ?? false);
  const statusOverride: PresetStatus | undefined = isPublishing ? 'PUBLISHING' : undefined;
  const {
    categories,
    addCategory,
    removeCategory,
    updateCategoryName,
    addPreset,
    removePreset,
    updatePresetText,
    reorderPresets,
    canAddCategory,
  } = categoryManager;

  const minPresetsPerCategory =
    settings.presetChatMinPresetsPerCategory > 0
      ? settings.presetChatMinPresetsPerCategory
      : DefaultMinPresetsPerCategory;
  const maxPresetsPerCategory =
    settings.presetChatMaxPresetsPerCategory > 0
      ? settings.presetChatMaxPresetsPerCategory
      : DefaultMaxPresetsPerCategory;

  if (categories.length === 0) {
    return (
      <div className='flex flex-col items-center justify-center gap-large [min-height:50vh]'>
        <div className='flex flex-col items-center text-align-x-center gap-small'>
          <h3 className='text-heading-medium margin-none'>{translate('EmptyState.Title')}</h3>
          <p className='text-body-large content-default margin-none'>
            {translate('EmptyState.Description')}
          </p>
        </div>
        <Button variant='Emphasis' size='Medium' isDisabled={isBusy} onClick={addCategory}>
          {translate('Action.AddCategory')}
        </Button>
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-xlarge'>
      {categories.map((category, index) => (
        <CategoryItem
          key={category.id}
          categoryIndex={index + 1}
          category={category}
          minPresetsPerCategory={minPresetsPerCategory}
          maxPresetsPerCategory={maxPresetsPerCategory}
          isDisabled={isBusy}
          overrideStatus={statusOverride}
          removeCategory={removeCategory}
          updateCategoryName={updateCategoryName}
          addPreset={addPreset}
          removePreset={removePreset}
          updatePresetText={updatePresetText}
          reorderPresets={reorderPresets}
        />
      ))}
      <div className='flex items-center gap-medium self-start'>
        <Button
          variant='Standard'
          size='Medium'
          isDisabled={!canAddCategory || isBusy}
          onClick={addCategory}>
          {translate('Action.AddCategory')}
        </Button>
        <span className='text-body-small content-emphasis'>
          {translate('Label.MaxCategoriesAllowed', {
            max: String(MaxCustomCategories),
          })}
        </span>
      </div>
    </div>
  );
};

export default QuickWordsContent;
