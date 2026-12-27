import { useCallback, useState } from 'react';
import {
  Button,
  Radio,
  RadioGroup,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getCategoryTLKey } from '../../rights/components/matches/SearchEnums';

interface UnifiedMatchesFilterGroup {
  groupName: string;
  enumOptions: readonly string[];
}

interface UnifiedMatchesFilterSheetProps {
  isOpen: boolean;
  groups: readonly UnifiedMatchesFilterGroup[];
  category: string;
  onOpenChange: (isOpen: boolean) => void;
  onCategoryChange: (category: string) => void;
}

const UnifiedMatchesFilterSheet = ({
  isOpen,
  groups,
  category,
  onOpenChange,
  onCategoryChange,
}: UnifiedMatchesFilterSheetProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [draftCategory, setDraftCategory] = useState(category);
  const [previousIsOpen, setPreviousIsOpen] = useState(isOpen);

  if (previousIsOpen !== isOpen) {
    setPreviousIsOpen(isOpen);
    if (isOpen) {
      setDraftCategory(category);
    }
  }

  const handleApply = useCallback(() => {
    onCategoryChange(draftCategory);
    onOpenChange(false);
  }, [draftCategory, onCategoryChange, onOpenChange]);

  const handleReset = useCallback(() => {
    setDraftCategory('');
  }, []);

  const title = translate('Headings.FilterByCategory');
  const description = tPendingTranslation(
    'Select a category to narrow your search results.',
    'Instructions for filtering match search results by category.',
    translationKey('Description.FilterByCategory', TranslationNamespace.AgreementsManager),
  );
  const applyLabel = tPendingTranslation(
    'Apply',
    'Label used for Action buttons',
    translationKey('Action.Apply', TranslationNamespace.AgreementsManager),
  );
  const resetAllLabel = tPendingTranslation(
    'Reset all',
    'Label shown on actions (like buttons) for a user to reset the form field they are currently interacting with',
    translationKey('Action.ResetAll', TranslationNamespace.AgreementsManager),
  );

  return (
    <SheetRoot open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        largeScreenVariant='side'
        largeScreenClassName='!width-[440px] !max-width-[440px]'
        closeLabel={translate('Action.Close')}>
        <SheetTitle>{title}</SheetTitle>
        <SheetBody className='flex flex-col gap-large'>
          <SheetDescription>
            <p className='margin-none text-body-medium content-default'>{description}</p>
          </SheetDescription>
          <RadioGroup
            aria-label={title}
            className='flex flex-col gap-large'
            size='Medium'
            value={draftCategory}
            onValueChange={setDraftCategory}>
            {groups.map(({ groupName, enumOptions }) => (
              <section key={groupName} className='flex flex-col gap-small'>
                <h2 className='margin-none text-label-large content-emphasis'>
                  {translate(getCategoryTLKey(groupName))}
                </h2>
                <div className='flex flex-col gap-small'>
                  {enumOptions.map((option) => (
                    <Radio
                      key={option}
                      value={option}
                      label={translate(getCategoryTLKey(option))}
                    />
                  ))}
                </div>
              </section>
            ))}
          </RadioGroup>
        </SheetBody>
        <SheetActions className='flex flex-row gap-small'>
          <Button variant='Emphasis' size='Medium' onClick={handleApply}>
            {applyLabel}
          </Button>
          <Button variant='Standard' size='Medium' onClick={handleReset}>
            {resetAllLabel}
          </Button>
        </SheetActions>
      </SheetContent>
    </SheetRoot>
  );
};

export default UnifiedMatchesFilterSheet;
