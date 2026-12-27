import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import {
  ListItem,
  Avatar,
  CircularProgress,
  ListItemAvatar,
  Typography,
  ListItemSecondaryAction,
  ListItemText,
} from '@rbx/ui';
import { TranslatorType } from '@modules/clients/translationRoles';
import { useMetricsMonitoring } from '@modules/miscellaneous/metricsMonitoring';
import { LOCALIZATION_LOADER_SIZE } from '../../constants/LocalizationConstants';
import useLocalizationTranslatorsContainerStyles from '../../container/LocalizationTranslatorsContainer.styles';
import useTranslatorManagement from '../../hooks/useTranslatorManagement';
import type { TranslatorAssigneeData } from '../../types/TranslatorInfo';
import TranslatorItemDisplayName from './TranslatorItemDisplayName';
import TranslatorItemMenu from './TranslatorItemMenu';

export interface TranslatorItemProps {
  translatorData: TranslatorAssigneeData;
}

const TranslatorItem: FunctionComponent<React.PropsWithChildren<TranslatorItemProps>> = ({
  translatorData,
}) => {
  const { translate } = useTranslation();
  const { error } = useMetricsMonitoring();
  const {
    classes: { translatorListItem, translatorDeletingItem },

    cx,
  } = useLocalizationTranslatorsContainerStyles();
  const { translatorIdInDeletion, deleteTranslator } = useTranslatorManagement();

  const handelTranslatorDeletion = useCallback(async () => {
    try {
      await deleteTranslator(translatorData);
    } catch {
      error('Localization - Translator - Failed to delete translator');
    }
  }, [deleteTranslator, translatorData, error]);

  const formatedSecondaryInfo = useMemo(() => {
    switch (translatorData.type) {
      case TranslatorType.User:
        return `@${translatorData.name}`;
      case TranslatorType.Group:
        return translate('Label.EntireGroup');
      case TranslatorType.GroupRole:
      default:
        return translatorData.name;
    }
  }, [translatorData, translate]);

  if (translatorIdInDeletion === translatorData.id) {
    return (
      <div className={cx(translatorListItem, translatorDeletingItem)}>
        <CircularProgress size={LOCALIZATION_LOADER_SIZE} />
      </div>
    );
  }

  const isGroupRole = translatorData.type === TranslatorType.GroupRole;
  // oxlint-disable-next-line typescript/no-non-null-assertion -- groupId is optional in the shared type; a fallback would change the thumbnail target
  const thumbnailTargetId = isGroupRole ? translatorData.groupId! : translatorData.id;

  return (
    <ListItem className={translatorListItem}>
      <ListItemAvatar>
        <Avatar variant='circular' alt='avatar'>
          <Thumbnail2d
            targetId={thumbnailTargetId}
            type={
              translatorData.type === TranslatorType.User
                ? ThumbnailTypes.avatarHeadshot
                : ThumbnailTypes.groupIcon
            }
            alt={translatorData.name ?? 'avatar'}
          />
        </Avatar>
      </ListItemAvatar>
      <ListItemText>
        <TranslatorItemDisplayName translatorData={translatorData} />
      </ListItemText>
      <ListItemText>
        <Typography variant='body2' color='secondary'>
          {formatedSecondaryInfo}
        </Typography>
      </ListItemText>
      <ListItemSecondaryAction>
        <TranslatorItemMenu onDelete={handelTranslatorDeletion} />
      </ListItemSecondaryAction>
    </ListItem>
  );
};

export default TranslatorItem;
