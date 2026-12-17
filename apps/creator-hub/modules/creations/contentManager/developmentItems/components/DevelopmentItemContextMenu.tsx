import type { FunctionComponent, SyntheticEvent } from 'react';
import { useCallback, useEffect, useRef } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { logDevelopmentItemsMenuOpen } from '../developmentItemsAnalytics';
import DevelopmentItemActionsMenuContent from './DevelopmentItemActionsMenuContent';
import type { DevelopmentItemActionsProps } from './DevelopmentItemActionsMenuContent';

export type DevelopmentItemContextMenuPosition = {
  x: number;
  y: number;
};

export type DevelopmentItemContextMenuProps = DevelopmentItemActionsProps & {
  onClose: () => void;
  position?: DevelopmentItemContextMenuPosition;
};

const DevelopmentItemContextMenu: FunctionComponent<DevelopmentItemContextMenuProps> = ({
  analyticsSurface,
  canConfigureItem,
  getAssetDetailsUrl,
  getConfigureAssetUrl,
  isArchivable,
  item,
  onArchiveStateChange,
  onClose,
  position,
  toolboxIds,
}) => {
  const intl = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const assetActionsLabel = tPendingTranslation(
    'Asset actions',
    'Accessible label for a Development Item actions menu.',
    translationKey('Label.DevelopmentItems.AssetActions', TranslationNamespace.Creations),
  );
  const isOpenRef = useRef(false);
  const stopPropagation = useCallback((event: SyntheticEvent) => {
    event.stopPropagation();
  }, []);
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        onClose();
      }
    },
    [onClose],
  );
  useEffect(() => {
    const isOpen = position != null;
    if (isOpen && !isOpenRef.current) {
      logDevelopmentItemsMenuOpen(item, 'context_menu', analyticsSurface);
    }
    isOpenRef.current = isOpen;
  }, [analyticsSurface, item, position]);

  return (
    <div onClick={stopPropagation} onKeyDown={stopPropagation} role='presentation'>
      <Popover open={position != null} onOpenChange={handleOpenChange}>
        {position != null && (
          <PopoverAnchor asChild>
            <span
              aria-hidden
              className='fixed pointer-events-none size-[1px]'
              style={{
                left: position.x,
                top: position.y,
              }}
            />
          </PopoverAnchor>
        )}
        <PopoverContent align='start' ariaLabel={assetActionsLabel} side='bottom' sideOffset={0}>
          <DevelopmentItemActionsMenuContent
            analyticsSurface={analyticsSurface}
            canConfigureItem={canConfigureItem}
            getAssetDetailsUrl={getAssetDetailsUrl}
            getConfigureAssetUrl={getConfigureAssetUrl}
            isArchivable={isArchivable}
            item={item}
            menuSource='context_menu'
            onArchiveStateChange={onArchiveStateChange}
            onClose={onClose}
            toolboxIds={toolboxIds}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default DevelopmentItemContextMenu;
