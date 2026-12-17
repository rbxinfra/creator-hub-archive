import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import type { UnifiedSearchContent } from '@rbx/client-rights/v1';
import { UnifiedSearchContentContentTypeEnum } from '@rbx/client-rights/v1';
import { IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import MatchesSidePanel from '../../license-manager/agreements/components/MatchesSidePanel';
import MatchPanelLayout from '../../license-manager/agreements/components/MatchPanelLayout';
import type { MatchDetailsPanelNavigation } from '../../license-manager/agreements/components/matchPanelTypes';
import useMatchNavigationFocus from '../../license-manager/agreements/hooks/useMatchNavigationFocus';
import { CollectibleItemTile } from '../../license-manager/components/CollectibleItemTile';
import { KeyValuePair, KeyValuePairContainer } from '../../license-manager/components/KeyValuePair';
import type { SearchSource } from '../../rights/components/matches/SearchEnums';
import getUnifiedSearchItemSubtypeLabel from '../utils/getUnifiedSearchItemSubtypeLabel';
import { getSearchResultContentHref, getSearchResultCreatorHref } from '../utils/searchResultLinks';

interface MatchItemDetailsPanelProps {
  result?: UnifiedSearchContent;
  source: SearchSource.Avatar | SearchSource.Development;
  ipFamilyName: string;
  navigation: MatchDetailsPanelNavigation;
  actions?: ReactNode;
  onClose: () => void;
}

const MatchItemDetailsPanel = ({
  result,
  source,
  ipFamilyName,
  navigation,
  actions,
  onClose,
}: MatchItemDetailsPanelProps) => {
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [displayedResult, setDisplayedResult] = useState(result);
  if (result && displayedResult !== result) {
    setDisplayedResult(result);
  }
  const { previousButtonRef, nextButtonRef, onPrevious, onNext } =
    useMatchNavigationFocus(navigation);
  const handleDismiss = useCallback(() => onClose(), [onClose]);

  if (!displayedResult) {
    return null;
  }

  const isBundle = displayedResult.contentType === UnifiedSearchContentContentTypeEnum.Bundle;
  const contentName = displayedResult.contentName ?? translate('Label.Unknown');
  const creatorName = displayedResult.creator?.displayName;
  const itemSubtypeLabel = getUnifiedSearchItemSubtypeLabel(
    displayedResult,
    source,
    translate,
    translateWithNamespace,
    tPendingTranslation,
  );
  const title = translate('Heading.ViewMatch');
  const headerControls = (
    <>
      <IconButton
        type='button'
        variant='Utility'
        size='Medium'
        icon='icon-filled-chevron-large-left'
        ariaLabel={translate('Label.Previous')}
        isCircular
        ref={previousButtonRef}
        onClick={onPrevious}
        isDisabled={!navigation.canGoPrevious}
      />
      <IconButton
        type='button'
        variant='Utility'
        size='Medium'
        icon='icon-filled-chevron-large-right'
        ariaLabel={translate('Label.Next')}
        isCircular
        ref={nextButtonRef}
        onClick={onNext}
        isDisabled={!navigation.canGoNext}
      />
    </>
  );

  return (
    <MatchesSidePanel
      open={Boolean(result)}
      onDismiss={handleDismiss}
      testId='unified-match-item-details-panel'
      ariaLabel={title}
      dismissMode='match'>
      <MatchPanelLayout
        title={title}
        onClose={onClose}
        headerControls={headerControls}
        buttons={actions}>
        <CollectibleItemTile
          thumbnailTargetId={Number(displayedResult.contentId) || 0}
          itemType={isBundle ? 'bundle' : 'asset'}
          name={contentName}
          nameHref={getSearchResultContentHref(displayedResult, source)}
          creatorDisplayName={creatorName ? `@${creatorName}` : undefined}
          creatorHref={getSearchResultCreatorHref(displayedResult)}
          showPrice={false}
          metadataTextSize='large'
        />
        <KeyValuePairContainer itemSpacing='large'>
          <KeyValuePair label={translate('Label.Type')} value={itemSubtypeLabel} />
          <KeyValuePair
            label={translate('Label.IpFamily')}
            value={ipFamilyName || translate('Label.Unknown')}
          />
        </KeyValuePairContainer>
      </MatchPanelLayout>
    </MatchesSidePanel>
  );
};

export default MatchItemDetailsPanel;
