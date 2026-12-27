import type { FC } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button, List, ListItem, SearchInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ComputeFunctionListItem } from '../types/ComputeFunction';
import { isComputeFunctionEnabled } from '../utils/computeFunctionBundle';

type ComputeFunctionListProps = {
  computeFunctions: ComputeFunctionListItem[];
  selectedAssetId: number | undefined;
  onSelect: (assetId: number) => void;
};

type SectionProps = {
  /** Includes the count, e.g. "Enabled (3)". */
  title: string;
  hasDivider?: boolean;
  computeFunctions: ComputeFunctionListItem[];
  isOpen: boolean;
  onToggle: () => void;
  selectedAssetId: number | undefined;
  onSelect: (assetId: number) => void;
  /** Changes when the selected function should be scrolled to the middle of its section. */
  centerRequest: number;
};

const matchesSearch = ({ assetId, name }: ComputeFunctionListItem, search: string) => {
  const query = search.trim().toLocaleLowerCase();
  return (
    query === '' || name.toLocaleLowerCase().includes(query) || String(assetId).includes(query)
  );
};

const ComputeFunctionListSection: FC<SectionProps> = ({
  title,
  hasDivider = false,
  computeFunctions,
  isOpen,
  onToggle,
  selectedAssetId,
  onSelect,
  centerRequest,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const bodyRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLLIElement>(null);

  // Scroll only this section's body, not the page, so the selected row sits in its middle.
  useEffect(() => {
    const body = bodyRef.current;
    const selectedItem = selectedRef.current;
    if (!isOpen || !body || !selectedItem) {
      return;
    }
    body.scrollTop = selectedItem.offsetTop - (body.clientHeight - selectedItem.offsetHeight) / 2;
  }, [centerRequest, isOpen]);

  return (
    // Open sections split the pane's height and scroll on their own.
    <div
      className={`flex flex-col min-height-0 ${isOpen ? '[flex:1_1_0]' : 'shrink-0'} ${
        hasDivider
          ? 'padding-top-small [border-top:var(--stroke-thin)_solid_var(--color-stroke-default)]'
          : ''
      }`}>
      {/* shrink-0 keeps the header from collapsing under the rows when both sections are open. */}
      <div className='flex shrink-0'>
        <Button
          variant='Utility'
          size='Small'
          icon={isOpen ? 'icon-regular-chevron-small-down' : 'icon-regular-chevron-small-right'}
          aria-expanded={isOpen}
          onClick={onToggle}>
          {title}
        </Button>
      </div>
      {isOpen && (
        <div ref={bodyRef} className='relative min-height-0 [overflow-y:auto]'>
          <List>
            {computeFunctions.map(({ assetId, name, bundle }) => {
              const isSelected = assetId === selectedAssetId;
              return (
                <ListItem
                  key={assetId}
                  ref={isSelected ? selectedRef : undefined}
                  isContained={false}
                  divider='None'
                  size='Small'
                  title={name}
                  isTitleBold={isSelected}
                  // Names aren't unique, so the asset ID is what tells same-named functions apart.
                  metadata={tPendingTranslation(
                    'ID {assetId} · {queueName}',
                    'Second line of a compute function in the list: its asset ID and trigger queue name',
                    translationKey('Label.ListItemMetadata', TranslationNamespace.ComputeFunctions),
                    { assetId: String(assetId), queueName: bundle.config.trigger.queueName },
                  )}
                  onSelect={() => onSelect(assetId)}
                  // The accent bar marks the selection, so it doesn't read as a hovered row.
                  className={
                    isSelected
                      ? 'bg-shift-300 radius-small [box-shadow:inset_3px_0_0_var(--color-action-emphasis-background)]'
                      : 'radius-small'
                  }
                />
              );
            })}
          </List>
        </div>
      )}
    </div>
  );
};

/**
 * Enabled and disabled functions in collapsible sections. The pane takes the height of its row,
 * set by the code pane, so a long list scrolls instead of stretching the page.
 */
const ComputeFunctionList: FC<ComputeFunctionListProps> = ({
  computeFunctions,
  selectedAssetId,
  onSelect,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [search, setSearch] = useState('');
  const enabled = computeFunctions.filter(({ bundle }) => isComputeFunctionEnabled(bundle.config));
  const disabled = computeFunctions.filter(
    ({ bundle }) => !isComputeFunctionEnabled(bundle.config),
  );
  // Keep the selected function visible, including right after it is disabled or enabled.
  const selectedSection = disabled.some(({ assetId }) => assetId === selectedAssetId)
    ? 'disabled'
    : 'enabled';
  const [isEnabledOpen, setIsEnabledOpen] = useState(true);
  const [isDisabledOpen, setIsDisabledOpen] = useState(
    enabled.length === 0 || selectedSection === 'disabled',
  );
  const [lastSelectedSection, setLastSelectedSection] = useState(selectedSection);
  const [centerRequest, setCenterRequest] = useState(0);
  if (selectedSection !== lastSelectedSection) {
    setLastSelectedSection(selectedSection);
    setCenterRequest((request) => request + 1);
    if (selectedSection === 'disabled') {
      setIsDisabledOpen(true);
    } else {
      setIsEnabledOpen(true);
    }
  }

  const visibleEnabled = enabled.filter((item) => matchesSearch(item, search));
  const visibleDisabled = disabled.filter((item) => matchesSearch(item, search));

  const searchLabel = tPendingTranslation(
    'Search by name or ID',
    'Placeholder for the box that filters compute functions by name or asset ID',
    translationKey('Placeholder.SearchFunctions', TranslationNamespace.ComputeFunctions),
  );

  return (
    <nav
      aria-label={tPendingTranslation(
        'Compute functions',
        'Accessible label for the list of compute functions in this experience',
        translationKey('Label.ComputeFunctionList', TranslationNamespace.ComputeFunctions),
      )}
      className='relative [align-self:stretch] radius-large stroke-thin stroke-default min-width-0'>
      <div className='absolute [inset:0] flex flex-col gap-small padding-medium'>
        <SearchInput
          size='Small'
          leadingIconName='icon-regular-magnifying-glass'
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <ComputeFunctionListSection
          title={tPendingTranslation(
            'Enabled ({count})',
            'Heading of the collapsible list of enabled compute functions; {count} is how many are shown',
            translationKey('Heading.EnabledSection', TranslationNamespace.ComputeFunctions),
            { count: String(visibleEnabled.length) },
          )}
          computeFunctions={visibleEnabled}
          isOpen={isEnabledOpen}
          onToggle={() => setIsEnabledOpen((open) => !open)}
          selectedAssetId={selectedAssetId}
          onSelect={onSelect}
          centerRequest={centerRequest}
        />
        <ComputeFunctionListSection
          title={tPendingTranslation(
            'Disabled ({count})',
            'Heading of the collapsible list of disabled compute functions, which keep their code but do not run; {count} is how many are shown',
            translationKey('Heading.DisabledSection', TranslationNamespace.ComputeFunctions),
            { count: String(visibleDisabled.length) },
          )}
          computeFunctions={visibleDisabled}
          hasDivider
          isOpen={isDisabledOpen}
          onToggle={() => setIsDisabledOpen((open) => !open)}
          selectedAssetId={selectedAssetId}
          onSelect={onSelect}
          centerRequest={centerRequest}
        />
      </div>
    </nav>
  );
};

export default ComputeFunctionList;
