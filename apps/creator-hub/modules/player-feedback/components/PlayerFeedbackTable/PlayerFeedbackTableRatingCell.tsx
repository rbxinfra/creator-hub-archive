import type { FunctionComponent } from 'react';
import type { ExperienceReview } from '@rbx/client-player-generated-reviews-service/v1';
import { useTranslation } from '@rbx/intl';
import { List, ListItem, ListItemSecondaryAction, ListItemText, Skeleton } from '@rbx/ui';
import type { CategoryType } from './constants/PlayerFeedbackTableConfigs';
import { CategoryTypeLabelKey } from './constants/PlayerFeedbackTableConfigs';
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

  // eslint-disable-next-line typescript/no-unsafe-type-assertion -- API returns string that maps to CategoryType enum
  const categoryType = review.categoryType as CategoryType;
  const labelKey = CategoryTypeLabelKey[categoryType];
  const translated = translate(labelKey);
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
