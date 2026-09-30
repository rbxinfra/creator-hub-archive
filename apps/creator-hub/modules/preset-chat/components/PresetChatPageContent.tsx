import type { FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import {
  Alert,
  Button,
  IconButton,
  Link,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Snackbar,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import { presetChatEnabled } from '@generated/flags/presetChat';
import { PresetChatApiError } from '@modules/clients/presetChatApi';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components/EmptyGrid';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import {
  ALERT_CENTER_CLASS,
  DEFAULT_MIN_PRESETS_PER_CATEGORY,
  collapseWhitespace,
  isCategoryEmpty,
} from '../constants/presetChatConstants';
import ChatTabOptions from '../enums/ChatTabOptions';
import useCategoryManager from '../hooks/useCategoryManager';
import { useGetPresetChatState } from '../queries/useGetPresetChatState';
import { usePublish } from '../queries/usePublish';
import { useRevertToDefaults } from '../queries/useRevertToDefaults';
import { useUpsertDraft } from '../queries/useUpsertDraft';
import { areCategoriesValid } from '../utils/validateCategories';
import ChatNavigation from './ChatNavigation';
import { PublishStatusBanner } from './PublishStatusBanner';
import QuickWordsContent from './QuickWordsContent';
import QuickWordsStatusBadge from './QuickWordsStatusBadge';
import RevertToDefaultDialog from './RevertToDefaultDialog';

const PresetChatPage: FunctionComponent = () => {
  const { gameDetails } = useCurrentGame();
  const { ready: flagReady, value: isPresetChatEnabled } = useFlag(presetChatEnabled, {
    universeId: gameDetails?.id ?? uninitializedUniverseId,
  });
  const { ready, translateWithNamespace, translateWithNamespaceHTML } = useTranslation();
  const [currentTab, setCurrentTab] = useState<ChatTabOptions>(ChatTabOptions.QuickWords);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const {
    data: presetChatState,
    isLoading: isPresetChatLoading,
    isFetching: isPresetChatFetching,
    error: presetChatError,
  } = useGetPresetChatState(gameDetails?.id, isPresetChatEnabled ?? false);

  const categoryManager = useCategoryManager(
    presetChatState?.categoryGroups,
    presetChatState?.overallStatus,
  );
  const { removeEmptyCategories, markCategoriesSaved } = categoryManager;

  const hasValidCategories = areCategoriesValid(
    categoryManager.categories,
    DEFAULT_MIN_PRESETS_PER_CATEGORY,
  );

  const {
    mutate: publish,
    isPending: isPublishPending,
    isError: isPublishError,
    error: publishError,
  } = usePublish(gameDetails?.id);
  const {
    mutate: saveDraft,
    isPending: isSavePending,
    isError: isSaveError,
  } = useUpsertDraft(gameDetails?.id);
  const { mutate: revert, isPending: isRevertPending } = useRevertToDefaults(gameDetails?.id);
  const [showSaveSnackbar, setShowSaveSnackbar] = useState(false);
  const [isSaveErrorDismissed, setIsSaveErrorDismissed] = useState(false);
  const [isPublishSuccessDismissed, setIsPublishSuccessDismissed] = useState(false);
  const [isPublishErrorDismissed, setIsPublishErrorDismissed] = useState(false);
  const [isRevertDialogOpen, setIsRevertDialogOpen] = useState(false);
  const isPublishRateLimited =
    publishError instanceof PresetChatApiError && publishError.status === 429;

  const getSaveCategories = useCallback(() => {
    return categoryManager.categories
      .filter((category) => !isCategoryEmpty(category))
      .map((category) => ({
        name: collapseWhitespace(category.name),
        state: category.state,
        presets: category.presets.map((preset) => ({
          content: collapseWhitespace(preset.text),
          state: preset.state,
        })),
      }));
  }, [categoryManager.categories]);

  const handlePublish = useCallback(() => {
    setIsPublishSuccessDismissed(false);
    setIsPublishErrorDismissed(false);
    setIsSaveErrorDismissed(false);
    removeEmptyCategories();
    saveDraft(getSaveCategories(), {
      onSuccess: () => {
        markCategoriesSaved();
        publish();
      },
    });
  }, [publish, saveDraft, getSaveCategories, removeEmptyCategories, markCategoriesSaved]);

  const handleDismissPublishSuccess = useCallback(() => {
    setIsPublishSuccessDismissed(true);
  }, []);

  const handleDismissPublishError = useCallback(() => {
    setIsPublishErrorDismissed(true);
  }, []);

  const handleSave = useCallback(() => {
    setShowSaveSnackbar(false);
    setIsSaveErrorDismissed(false);
    removeEmptyCategories();
    saveDraft(getSaveCategories(), {
      onSuccess: () => {
        markCategoriesSaved();
        setShowSaveSnackbar(true);
      },
    });
  }, [getSaveCategories, saveDraft, removeEmptyCategories, markCategoriesSaved]);

  const handleDismissSaveError = useCallback(() => {
    setIsSaveErrorDismissed(true);
  }, []);

  const handleOpenRevertDialog = useCallback(() => {
    setMoreMenuOpen(false);
    setIsRevertDialogOpen(true);
  }, []);

  const handleCloseRevertDialog = useCallback(() => {
    setIsRevertDialogOpen(false);
  }, []);

  const handleRevert = useCallback(() => {
    setIsRevertDialogOpen(false);
    setIsSaveErrorDismissed(false);
    saveDraft(getSaveCategories(), { onSuccess: () => revert() });
  }, [revert, saveDraft, getSaveCategories]);

  const handleSelectTab = useCallback((value: ChatTabOptions) => {
    setCurrentTab(value);
  }, []);

  if (!flagReady) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='preset-chat-loading' />
      </EmptyGrid>
    );
  }

  if (!isPresetChatEnabled) {
    return <ErrorPage errorCode={StatusCodes.NOT_FOUND} />;
  }

  if (!ready || isPresetChatLoading) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='preset-chat-loading' />
      </EmptyGrid>
    );
  }

  if (presetChatError && !presetChatState) {
    const status =
      'status' in presetChatError && typeof presetChatError.status === 'number'
        ? presetChatError.status
        : undefined;
    const errorCode =
      status === StatusCodes.FORBIDDEN
        ? StatusCodes.FORBIDDEN
        : status === StatusCodes.NOT_FOUND
          ? StatusCodes.NOT_FOUND
          : StatusCodes.BAD_REQUEST;
    return <ErrorPage errorCode={errorCode} />;
  }

  return (
    <>
      <section className='flex flex-col gap-xlarge'>
        <div className='flex flex-col gap-medium'>
          <h1 className='text-heading-large margin-none'>
            {translateWithNamespace(TranslationNamespace.Navigation, 'Heading.Chat')}
          </h1>
          <ChatNavigation onSelectTab={handleSelectTab} currentTab={currentTab} />
        </div>
        {currentTab === ChatTabOptions.QuickWords && (
          <div className='flex flex-col'>
            <div className='flex items-center gap-xlarge width-full justify-between'>
              <div className='flex flex-col gap-xsmall'>
                <h2 className='text-heading-medium margin-none'>
                  {translateWithNamespace(TranslationNamespace.PresetChat, 'Label.QuickWords')}
                </h2>
                <span className='text-body-large content-default'>
                  {translateWithNamespaceHTML(
                    TranslationNamespace.PresetChat,
                    'Description.QuickWordsV2',
                    [
                      {
                        opening: 'linkStart',
                        closing: 'linkEnd',
                        content(chunks) {
                          return (
                            <Link
                              href='https://create.roblox.com/docs/chat/preset-system-guidelines'
                              target='_blank'
                              underline='hover'
                              isExternal={false}>
                              {chunks}
                            </Link>
                          );
                        },
                      },
                    ],
                  )}
                </span>
                <div className='flex items-center gap-small padding-y-small'>
                  <span className='text-caption-large content-emphasis'>
                    {translateWithNamespace(TranslationNamespace.PresetChat, 'Label.SystemStatus')}
                  </span>
                  <QuickWordsStatusBadge
                    status={
                      isPublishPending ? 'PUBLISHING' : (presetChatState?.overallStatus ?? 'DRAFT')
                    }
                    isSystemStatus
                  />
                </div>
              </div>
              <div className='flex items-center gap-small'>
                <Button
                  variant='Emphasis'
                  size='Medium'
                  onClick={handlePublish}
                  isDisabled={
                    !hasValidCategories ||
                    presetChatState?.overallStatus === 'PUBLISHING' ||
                    isPublishPending ||
                    isSavePending ||
                    isRevertPending
                  }>
                  {translateWithNamespace(TranslationNamespace.PresetChat, 'Action.Publish')}
                </Button>
                <Button
                  variant='Standard'
                  size='Medium'
                  onClick={handleSave}
                  isDisabled={
                    !categoryManager.hasChanges ||
                    isPresetChatFetching ||
                    presetChatState?.overallStatus === 'PUBLISHING' ||
                    isPublishPending ||
                    isSavePending ||
                    isRevertPending
                  }>
                  {translateWithNamespace(TranslationNamespace.PresetChat, 'Action.SaveDraft')}
                </Button>
                <Popover open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
                  <PopoverTrigger asChild>
                    <IconButton
                      variant='Standard'
                      size='Medium'
                      icon='icon-regular-three-dots-horizontal'
                      isDisabled={
                        presetChatState?.overallStatus === 'PUBLISHING' ||
                        isPublishPending ||
                        isSavePending ||
                        isRevertPending
                      }
                      ariaLabel={translateWithNamespace(
                        TranslationNamespace.PresetChat,
                        'Action.MoreOptions',
                      )}
                    />
                  </PopoverTrigger>
                  <PopoverContent
                    ariaLabel={translateWithNamespace(
                      TranslationNamespace.PresetChat,
                      'Action.MoreOptions',
                    )}
                    align='end'>
                    <Menu size='Medium'>
                      <MenuSection>
                        <MenuItem
                          value='revert'
                          title={translateWithNamespace(
                            TranslationNamespace.PresetChat,
                            'Action.RevertToDefault',
                          )}
                          onSelect={handleOpenRevertDialog}
                        />
                      </MenuSection>
                    </Menu>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            {!(
              (isPublishError || presetChatState?.overallStatus === 'FAILED_PIPELINE') &&
              !isPublishErrorDismissed &&
              !isPublishPending &&
              presetChatState?.overallStatus !== 'PUBLISHING'
            ) && (
              <PublishStatusBanner
                overallStatus={
                  isPublishPending ? 'PUBLISHING' : (presetChatState?.overallStatus ?? 'DRAFT')
                }
              />
            )}
            {presetChatState?.overallStatus === 'APPROVED' &&
              !isPublishPending &&
              !isPublishSuccessDismissed && (
                <Alert
                  severity='Success'
                  variant='Feedback'
                  hasCloseAffordance
                  className={ALERT_CENTER_CLASS}
                  onDismiss={handleDismissPublishSuccess}>
                  {translateWithNamespace(TranslationNamespace.PresetChat, 'Success.Published')}
                </Alert>
              )}
            {isPublishError && isPublishRateLimited && (
              <Alert
                severity='Warning'
                variant='Feedback'
                hasCloseAffordance={false}
                className={ALERT_CENTER_CLASS}
                primaryActionLabel={translateWithNamespace(
                  TranslationNamespace.PresetChat,
                  'Action.LearnMore',
                )}
                primaryActionHref='https://create.roblox.com/docs/chat/preset-system-guidelines'>
                {translateWithNamespace(
                  TranslationNamespace.PresetChat,
                  'Warning.PublishRateLimited',
                )}
              </Alert>
            )}
            {(isPublishError || presetChatState?.overallStatus === 'FAILED_PIPELINE') &&
              !isPublishRateLimited &&
              !isPublishErrorDismissed &&
              !isPublishPending &&
              presetChatState?.overallStatus !== 'PUBLISHING' && (
                <Alert
                  severity='Warning'
                  variant='Feedback'
                  hasCloseAffordance
                  className={ALERT_CENTER_CLASS}
                  onDismiss={handleDismissPublishError}>
                  {translateWithNamespace(TranslationNamespace.PresetChat, 'Warning.PublishFailed')}
                </Alert>
              )}
            {isSaveError && !isSaveErrorDismissed && (
              <Alert
                severity='Warning'
                variant='Feedback'
                hasCloseAffordance
                className={ALERT_CENTER_CLASS}
                onDismiss={handleDismissSaveError}>
                {translateWithNamespace(TranslationNamespace.PresetChat, 'Warning.SaveFailed')}
              </Alert>
            )}
            <QuickWordsContent
              categoryManager={categoryManager}
              overallStatus={presetChatState?.overallStatus}
              isPublishPending={isPublishPending}
              isSavePending={isSavePending}
              isPresetChatFetching={isPresetChatFetching}
            />
          </div>
        )}
      </section>
      {showSaveSnackbar && (
        <Snackbar
          className='min-width-fit width-fit gap-x-xxsmall'
          title={translateWithNamespace(TranslationNamespace.PresetChat, 'Success.Saved')}
          shouldAutoDismiss
          onClose={() => setShowSaveSnackbar(false)}
        />
      )}
      <RevertToDefaultDialog
        open={isRevertDialogOpen}
        onConfirm={handleRevert}
        onClose={handleCloseRevertDialog}
      />
    </>
  );
};

const PresetChatPageContent: FunctionComponent = () => {
  const { gameDetails } = useCurrentGame();

  if (!gameDetails?.id) {
    return (
      <EmptyGrid>
        <CircularProgress data-testid='preset-chat-loading' />
      </EmptyGrid>
    );
  }

  return <PresetChatPage key={gameDetails.id} />;
};

export default withTranslation(PresetChatPageContent, [
  TranslationNamespace.Navigation,
  TranslationNamespace.PresetChat,
  TranslationNamespace.Controls,
]);
