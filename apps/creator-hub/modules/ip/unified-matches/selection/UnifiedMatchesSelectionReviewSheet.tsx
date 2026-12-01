import type { RefObject } from 'react';
import { useCallback, useId } from 'react';
import {
  Button,
  IconButton,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import {
  AssetThumbnailSize,
  BundleThumbnailSize,
  ReturnPolicy,
  Thumbnail2d,
  ThumbnailTypes,
} from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { type UnifiedMatchesSelectionItem, UnifiedMatchesSelectionThumbnailType } from './types';
import { useUnifiedMatchesSelection } from './UnifiedMatchesSelectionProvider';

export interface UnifiedMatchesSelectionReviewAction {
  label: string;
  onClick?: () => void;
  disabledReason?: string;
  isLoading?: boolean;
}

interface UnifiedMatchesSelectionReviewSheetProps {
  isOpen: boolean;
  licensingAction?: UnifiedMatchesSelectionReviewAction;
  enforcementAction?: UnifiedMatchesSelectionReviewAction;
  returnFocusRef?: RefObject<HTMLElement | null>;
  onOpenChange: (isOpen: boolean) => void;
}

const ReviewActionButton = ({
  action,
  variant,
}: {
  action: UnifiedMatchesSelectionReviewAction;
  variant: 'Emphasis' | 'Standard';
}) => {
  const disabledReasonId = useId();
  const isDisabled = action.onClick === undefined || action.disabledReason !== undefined;
  const button = (
    <Button
      type='button'
      variant={variant}
      size='Medium'
      isDisabled={isDisabled}
      isLoading={action.isLoading}
      aria-describedby={isDisabled && action.disabledReason ? disabledReasonId : undefined}
      onClick={action.onClick}>
      {action.label}
    </Button>
  );

  if (!isDisabled || !action.disabledReason) {
    return button;
  }

  return (
    <>
      <Tooltip title={action.disabledReason} position='top-center'>
        <TooltipTrigger asChild>
          <span>{button}</span>
        </TooltipTrigger>
      </Tooltip>
      <VisuallyHidden id={disabledReasonId}>{action.disabledReason}</VisuallyHidden>
    </>
  );
};

const getThumbnailProps = (selection: UnifiedMatchesSelectionItem) => {
  switch (selection.thumbnailType) {
    case UnifiedMatchesSelectionThumbnailType.Bundle:
      return {
        type: ThumbnailTypes.bundleThumbnail,
        size: BundleThumbnailSize._150x150,
      };
    case UnifiedMatchesSelectionThumbnailType.GameIcon:
      return {
        type: ThumbnailTypes.gameIcon,
        size: AssetThumbnailSize._50x50,
      };
    case UnifiedMatchesSelectionThumbnailType.Asset:
    case undefined:
    default:
      return {
        type: ThumbnailTypes.assetThumbnail,
        size: AssetThumbnailSize._150x150,
      };
  }
};

const SelectionReviewRow = ({
  selection,
  onRemove,
}: {
  selection: UnifiedMatchesSelectionItem;
  onRemove: (id: string) => void;
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const thumbnailProps = getThumbnailProps(selection);
  const handleRemove = useCallback(() => {
    onRemove(selection.id);
  }, [onRemove, selection.id]);
  const removeLabel = tPendingTranslation(
    'Remove {itemName}',
    'Accessible label for removing one item from the selected-items review. {itemName} is the item’s display name.',
    translationKey('Action.RemoveSelection', TranslationNamespace.AgreementsManager),
    { itemName: selection.displayName },
  );

  return (
    <li className='flex min-height-[66px] items-center gap-small padding-x-medium padding-y-small stroke-standard stroke-muted'>
      {selection.thumbnailTargetId !== undefined ? (
        <Thumbnail2d
          alt=''
          targetId={selection.thumbnailTargetId}
          size={thumbnailProps.size}
          type={thumbnailProps.type}
          skeletonVariant='square'
          returnPolicy={ReturnPolicy.PlaceHolder}
          containerClass='block size-[42px] shrink-0 padding-none'
        />
      ) : null}
      <div className='flex min-width-0 grow-1 flex-col gap-xsmall'>
        <span className='text-body-medium content-default text-no-wrap text-truncate-end'>
          {selection.displayName}
        </span>
        {selection.creatorDisplayName ? (
          <span className='text-body-small content-muted text-no-wrap text-truncate-end'>
            {tPendingTranslation(
              'By {creatorName}',
              'Creator attribution shown below a collectible item name.',
              translationKey('Description.ByCreator', TranslationNamespace.AgreementsManager),
              { creatorName: selection.creatorDisplayName },
            )}
          </span>
        ) : null}
      </div>
      <IconButton
        variant='Utility'
        size='Small'
        icon='icon-regular-x'
        ariaLabel={removeLabel}
        onClick={handleRemove}
      />
    </li>
  );
};

const UnifiedMatchesSelectionReviewSheet = ({
  isOpen,
  licensingAction,
  enforcementAction,
  returnFocusRef,
  onOpenChange,
}: UnifiedMatchesSelectionReviewSheetProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { selections, removeSelection, clearSelections } = useUnifiedMatchesSelection();

  const handleRemove = useCallback(
    (id: string) => {
      if (selections.length === 1) {
        onOpenChange(false);
      }
      removeSelection(id);
    },
    [onOpenChange, removeSelection, selections.length],
  );
  const handleClearAll = useCallback(() => {
    onOpenChange(false);
    clearSelections();
  }, [clearSelections, onOpenChange]);
  const handleCloseAutoFocus = useCallback(
    (event: Event) => {
      if (returnFocusRef?.current) {
        event.preventDefault();
        returnFocusRef.current.focus();
      }
    },
    [returnFocusRef],
  );

  const title = tPendingTranslation(
    'Selected items',
    'Heading for the side sheet where users review selected Avatar or Development items.',
    translationKey('Heading.SelectedItems', TranslationNamespace.AgreementsManager),
  );
  const description = tPendingTranslation(
    'Review and manage the items selected in this tab.',
    'Instructions shown in the side sheet for reviewing selected Avatar or Development items.',
    translationKey('Description.SelectedItemsReview', TranslationNamespace.AgreementsManager),
  );
  const closeLabel = tPendingTranslation(
    'Close selected items review',
    'Accessible label for closing the selected-items review side sheet.',
    translationKey('Action.CloseSelectedItemsReview', TranslationNamespace.AgreementsManager),
  );
  const selectedLabel = tPendingTranslation(
    '{count} selected',
    'Number of matches selected for a bulk action. {count} is the number selected.',
    translationKey('Label.UnifiedMatches.SelectedCount', TranslationNamespace.AgreementsManager),
    { count: String(selections.length) },
  );
  const clearAllLabel = translation.translateWithNamespace(
    TranslationNamespace.AgreementsManager,
    'Action.ClearSelection',
  );

  return (
    <SheetRoot open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        largeScreenVariant='side'
        largeScreenClassName='!width-[440px] !max-width-[440px]'
        closeLabel={closeLabel}
        onCloseAutoFocus={handleCloseAutoFocus}>
        <SheetTitle>{title}</SheetTitle>
        <SheetBody className='flex min-height-0 flex-col gap-medium'>
          <SheetDescription>
            <p className='margin-none text-body-medium content-default'>{description}</p>
          </SheetDescription>
          <div className='flex items-center justify-between gap-small'>
            <span className='text-label-large content-emphasis' aria-live='polite'>
              {selectedLabel}
            </span>
            <Button type='button' size='Small' variant='Utility' onClick={handleClearAll}>
              {clearAllLabel}
            </Button>
          </div>
          <ul className='margin-none flex min-height-0 flex-col [overflow-y:auto] padding-none stroke-standard stroke-default radius-medium'>
            {selections.map((selection) => (
              <SelectionReviewRow
                key={selection.id}
                selection={selection}
                onRemove={handleRemove}
              />
            ))}
          </ul>
        </SheetBody>
        {licensingAction || enforcementAction ? (
          <SheetActions className='flex flex-row gap-small'>
            {licensingAction ? (
              <ReviewActionButton action={licensingAction} variant='Emphasis' />
            ) : null}
            {enforcementAction ? (
              <ReviewActionButton
                action={enforcementAction}
                variant={licensingAction ? 'Standard' : 'Emphasis'}
              />
            ) : null}
          </SheetActions>
        ) : null}
      </SheetContent>
    </SheetRoot>
  );
};

export default withTranslation(UnifiedMatchesSelectionReviewSheet, [
  TranslationNamespace.AgreementsManager,
]);
