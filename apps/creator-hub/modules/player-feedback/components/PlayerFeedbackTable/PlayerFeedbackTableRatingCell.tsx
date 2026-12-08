import type { FunctionComponent } from 'react';
import type { ExperienceReview } from '@rbx/client-player-generated-reviews-service/v1';
import { useTranslation } from '@rbx/intl';
import { List, ListItem, ListItemSecondaryAction, ListItemText, Skeleton } from '@rbx/ui';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { CategoryType, CategoryTypeLabelKey } from './constants/PlayerFeedbackTableConfigs';
import PlayerFeedbackContextMenu from './PlayerFeedbackContextMenu';
import type { TranslationState } from './types/types';

type PlayerFeedbackTableRatingCellProps = {
  review: ExperienceReview;
  renderConextMenu: boolean;
  translationState?: TranslationState;
};

const PlayerFeedbackTableRatingCell: FunctionComponent<PlayerFeedbackTableRatingCellProps> = ({
  review,
  renderConextMenu,
  translationState,
}) => {
  const { translate } = useTranslation();

  // Use translation state from props or provide defaults
  const {
    showTranslation = false,
    isTranslating = false,
    translationData,
    onClickTranslateComment = () => {},
  } = translationState ?? {};

  const { categoryType } = review;
  const labelKey = isValidEnumValue(CategoryType, categoryType)
    ? CategoryTypeLabelKey[categoryType]
    : undefined;
  const translated = labelKey === undefined ? undefined : translate(labelKey);
  const isLabelLoading = translated === labelKey || !translated;

  return (
    <List disablePadding dense data-category-type={categoryType}>
      <ListItem disableGutters>
        <ListItemText
          primary={
            isLabelLoading ? (
              <Skeleton animate variant='text' height={12} width='40%' />
            ) : (
              translated
            )
          }
        />
        {renderConextMenu && (
          <ListItemSecondaryAction>
            <PlayerFeedbackContextMenu
              review={review}
              onTranslationToggle={onClickTranslateComment}
              isTranslating={isTranslating}
              showTranslation={showTranslation}
              isTranslated={Boolean(translationData && translationData.translatedComment)}
              setShowMenuIcon={() => {}}
            />
          </ListItemSecondaryAction>
        )}
      </ListItem>
    </List>
  );
};
export default PlayerFeedbackTableRatingCell;
