import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/router';
import {
  PlacementRewardStatusEnum,
  UpdatePlacementRequestStatusEnum,
} from '@rbx/client-developer-ads-stats-api/v1';
import { useFlag } from '@rbx/flags';
import {
  Button as FoundationButton,
  EducationalTooltip,
  EducationalTooltipBody,
  EducationalTooltipContent,
  EducationalTooltipDescription,
  EducationalTooltipTitle,
  EducationalTooltipTrigger,
  Icon,
  IconButton as FoundationIconButton,
  Menu as FoundationMenu,
  MenuItem as FoundationMenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Tooltip as FoundationTooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import {
  Button,
  Table,
  TableHead,
  TableBody,
  TableContainer,
  Typography,
  TableRow,
  TableCell,
  LockIcon,
  EditOutlinedIcon,
  IconButton,
  CircularProgress,
  Alert,
  Tooltip,
} from '@rbx/ui';
import { isInGameTemplatePlacementEnabled } from '@generated/flags/immersiveAds';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import developerAdsStatsClient from '@modules/clients/developerAdsStats';
import { useSnackbarAlert } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import ExperienceDetailsPageDocsLink from '../components/ExperienceDetailsPageDocsLink';
import PlacementModal from '../components/PlacementModal';
import { DisablePlayWithRewardPlacementDialog } from '../components/PlayWithRewardConfirmationDialog';
import RewardItemsDrawer from '../components/RewardItemsDrawer';
import RewardTable, { type RewardTableRow } from '../components/RewardTable';
import StatusBadge from '../components/StatusBadge';
import useModal from '../hooks/useModal';
import {
  CREATE_PLACEMENT_TYPE_QUERY_PARAM,
  hasDeveloperProductRewards,
  IN_GAME_TEMPLATE_QUERY_VALUE,
  PlacementType,
  PlacementStatus,
  SHOW_MANAGE_TOOLTIP_QUERY_PARAM,
  type Placement,
  type PlacementReward,
} from '../types/placementTypes';
import useImmersiveAdsPageStyles from './ImmersiveAdsPage.styles';

interface ImmersiveAdsPlacementTabContentProps {
  universeId: number;
  placements: Placement[];
  isLoading: boolean;
  error: Error | null;
  onRefreshPlacements: () => void;
  createPlacementUrl: string;
  showPlayWithRewardSettings?: boolean;
  showPwRRobuxRewards?: boolean;
  onRefreshPlayWithRewardServingStatus: () => void;
}

const MAX_PLACEMENTS = 10;

const EMPTY_CELL_PLACEHOLDER = '—';

const formatLastUpdate = (timestampMs: number): string => {
  if (!timestampMs) {
    return EMPTY_CELL_PLACEHOLDER;
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestampMs));
};

type RewardRowMenuItem = {
  key: string;
  label: string;
  onSelect: () => void;
};

// Disabled menu items never fire hover events, so the tooltip has to listen on a wrapper element.
const CreateMenuItem = ({
  disabledReason,
  children,
}: {
  disabledReason: string;
  children: ReactNode;
}) => {
  if (!disabledReason) {
    return <>{children}</>;
  }

  return (
    <FoundationTooltip
      position='left-center'
      title={disabledReason}
      contentClassName='max-width-[200px]'
      hasBeak>
      <TooltipTrigger asChild>
        <span className='width-full'>{children}</span>
      </TooltipTrigger>
    </FoundationTooltip>
  );
};

const RewardTableRowMenu = ({
  ariaLabel,
  className,
  items,
}: {
  ariaLabel: string;
  className?: string;
  items: RewardRowMenuItem[];
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <FoundationIconButton
          as='button'
          variant='Utility'
          size='Medium'
          icon='icon-regular-three-dots-vertical'
          ariaLabel={ariaLabel}
          className={className}
        />
      </PopoverTrigger>
      <PopoverContent side='bottom' align='end' ariaLabel={ariaLabel}>
        <FoundationMenu size='Medium'>
          {items.map((item) => (
            <FoundationMenuItem
              key={item.key}
              value={item.key}
              title={item.label}
              onSelect={() => {
                item.onSelect();
                setIsOpen(false);
              }}
            />
          ))}
        </FoundationMenu>
      </PopoverContent>
    </Popover>
  );
};

const ImmersiveAdsPlacementTabContent: React.FC<ImmersiveAdsPlacementTabContentProps> = ({
  universeId,
  placements,
  isLoading,
  error,
  onRefreshPlacements,
  createPlacementUrl,
  showPlayWithRewardSettings = false,
  showPwRRobuxRewards = false,
  onRefreshPlayWithRewardServingStatus,
}) => {
  const {
    classes: {
      placementTabContainer,
      placementNameTableCell,
      placementNameContainer,
      placementIdContainer,
      editIconButton,
      tableRow,
      placementIdTableCell,
      lockIcon,
      loadingContainer,
      errorContainer,
      placementTableTextContainer,
      placementTableHeaderContainer,
      placementTableTitleTextContainer,
      descriptionStyle,
      createPlacementButtonRowContainer,
    },
    cx,
  } = useImmersiveAdsPageStyles();
  const translation = useTranslation();
  const { translate } = translation;
  const {
    translate: translateKey,
    translateHTML,
    tPendingTranslation,
  } = useTranslationWrapper(translation);
  const { value: inGameTemplateFlagValue } = useFlag(isInGameTemplatePlacementEnabled);
  const isInGameTemplateOn = inGameTemplateFlagValue ?? false;
  const inGameTemplateLabel = tPendingTranslation(
    'In-game template',
    'Product type for a rewarded placement built from pre-made ad objects in Studio',
    translationKey('Label.InGameTemplate', TranslationNamespace.ImmersiveAdsAnalytics),
  );
  const inGameCustomLabel = translateKey(
    translationKey('Label.InGameCustom', TranslationNamespace.ImmersiveAdsAnalytics),
  );
  const joinWithRewardLabel = translateKey(
    translationKey('Heading.JoinWithReward', TranslationNamespace.ImmersiveAdsAnalytics),
  );
  const showSnackbarMessage = useSnackbarAlert();
  const router = useRouter();
  const [isDisablePlacementModalOpen, setIsDisablePlacementModalOpen] = useState(false);
  const [isUpdatingPlayWithRewardEnabled, setIsUpdatingPlayWithRewardEnabled] = useState(false);
  const [isRewardItemsDrawerOpen, setIsRewardItemsDrawerOpen] = useState(false);
  // Kept after the drawer closes so it can animate out with the same placement's rewards.
  const [rewardItemsDrawerPlacementId, setRewardItemsDrawerPlacementId] = useState<number | null>(
    null,
  );
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [showManageTooltip, setShowManageTooltip] = useState(false);
  const [immersiveAdsMetadata, setImmersiveAdsMetadata] = useState<{
    maxProductIds?: number;
    maxInGamePlacements?: number;
    maxPlayWithRewardPlacements?: number;
    maxTemplatePlacements?: number;
  }>({});

  useEffect(() => {
    if (!router.isReady || router.query[SHOW_MANAGE_TOOLTIP_QUERY_PARAM] !== 'true') {
      return;
    }
    // oxlint-disable-next-line react/set-state-in-effect -- consume the one-time navigation signal after router hydration.
    setShowManageTooltip(true);
    const nextQuery = { ...router.query };
    delete nextQuery[SHOW_MANAGE_TOOLTIP_QUERY_PARAM];
    void router.replace({ pathname: router.pathname, query: nextQuery }, undefined, {
      shallow: true,
    });
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    const fetchMetadata = async () => {
      try {
        const response = await developerAdsStatsClient.getImmersiveAdsMetadata();
        if (cancelled) {
          return;
        }
        const playWithRewardDefaults =
          response.placementTypeDefaults?.[String(PlacementType.PlayWithReward)];
        const inGameDefaults =
          response.placementTypeDefaults?.[String(PlacementType.RewardedVideo)];
        const templateDefaults =
          response.placementTypeDefaults?.[String(PlacementType.AdPlacement)];
        setImmersiveAdsMetadata({
          maxProductIds: playWithRewardDefaults?.maxProductIds,
          maxPlayWithRewardPlacements: playWithRewardDefaults?.maxAllowedPlacements,
          maxInGamePlacements: inGameDefaults?.maxAllowedPlacements,
          maxTemplatePlacements: templateDefaults?.maxAllowedPlacements,
        });
      } catch {
        // metadata is non-critical, fall through
      }
    };
    void fetchMetadata();
    return () => {
      cancelled = true;
    };
  }, []);

  const { isModalOpen, openModal, closeModal, modalContent } = useModal();

  const rewardedVideoPlacements = placements.filter(
    (placement) =>
      placement.type !== PlacementType.PlayWithReward &&
      placement.type !== PlacementType.AdPlacement,
  );
  const templatePlacements = placements.filter(
    (placement) => placement.type === PlacementType.AdPlacement,
  );
  const pwrPlacement = placements.find(
    (placement) => placement.type === PlacementType.PlayWithReward,
  );

  const handlePlacementUpdate = useCallback(
    async (placementIdValue: number, newName: string) => {
      try {
        const response = await developerAdsStatsClient.updatePlacement({
          adPlacementId: placementIdValue,
          updatePlacementRequest: {
            name: newName.trim(),
            universeId,
          },
        });
        if (response.isUpdated) {
          onRefreshPlacements();
          showSnackbarMessage('success', 'Placement updated successfully!');
        } else {
          showSnackbarMessage('error', translate('Label.PlacementUpdateError'));
        }
      } catch {
        showSnackbarMessage('error', translate('Label.PlacementUpdateError'));
      }
      closeModal();
    },
    [closeModal, onRefreshPlacements, showSnackbarMessage, translate, universeId],
  );

  const handlePlacementCreate = useCallback(
    async (name: string) => {
      try {
        await developerAdsStatsClient.createPlacement({
          createPlacementRequest: {
            name: name.trim(),
            universeId,
          },
        });
        onRefreshPlacements();
        showSnackbarMessage('success', translate('Label.PlacementCreatedSuccess'));
      } catch {
        showSnackbarMessage('error', translate('Label.PlacementCreateError'));
      }
      closeModal();
    },
    [closeModal, universeId, onRefreshPlacements, showSnackbarMessage, translate],
  );

  const handleCreateClick = useCallback(() => {
    openModal(
      <PlacementModal
        isOpen
        onClose={closeModal}
        onSubmit={handlePlacementCreate}
        title={translate('Heading.CreatePlacement')}
        description={translate('Description.CreatePlacement')}
      />,
    );
  }, [openModal, closeModal, handlePlacementCreate, translate]);

  const handleEditClick = useCallback(
    (placementId: number, currentName: string) => {
      openModal(
        <PlacementModal
          isOpen
          onClose={closeModal}
          onSubmit={(newName: string) => handlePlacementUpdate(placementId, newName)}
          title={translate('Title.EditPlacement')}
          description={translate('Description.EditPlacement')}
          initialValue={currentName}
          isEdit
        />,
      );
    },
    [openModal, closeModal, handlePlacementUpdate, translate],
  );

  const handlePlayWithRewardEdit = useCallback(() => {
    void router.push(createPlacementUrl);
  }, [createPlacementUrl, router]);

  const handleCreateJoinWithReward = useCallback(() => {
    handlePlayWithRewardEdit();
    setIsCreateMenuOpen(false);
  }, [handlePlayWithRewardEdit]);

  const handleCreateInGameTemplate = useCallback(() => {
    void router.push(
      `${createPlacementUrl}?${CREATE_PLACEMENT_TYPE_QUERY_PARAM}=${IN_GAME_TEMPLATE_QUERY_VALUE}`,
    );
    setIsCreateMenuOpen(false);
  }, [createPlacementUrl, router]);

  const handleEditTemplatePlacement = useCallback(
    (placementId: number) => {
      void router.push(
        creatorHub.dashboard.getMonetizationImmersiveAdsEditPlacementUrl(universeId, placementId),
      );
    },
    [router, universeId],
  );

  const handleCreateInGameCustom = useCallback(() => {
    handleCreateClick();
    setIsCreateMenuOpen(false);
  }, [handleCreateClick]);

  const handleCloseDisablePlacementModal = useCallback(() => {
    setIsDisablePlacementModalOpen(false);
  }, []);

  const handleOpenDisablePlacementModal = useCallback(() => {
    setIsDisablePlacementModalOpen(true);
  }, []);

  const handleDisablePlacement = useCallback(async () => {
    if (!pwrPlacement) {
      return;
    }
    setIsUpdatingPlayWithRewardEnabled(true);
    try {
      await developerAdsStatsClient.updatePlacement({
        adPlacementId: pwrPlacement.id,
        updatePlacementRequest: {
          status: UpdatePlacementRequestStatusEnum.PLACEMENT_STATUS_INACTIVE,
          universeId,
        },
      });
      handleCloseDisablePlacementModal();
      onRefreshPlacements();
      showSnackbarMessage('success', translate('Description.PlacementDeactivated'));
    } catch {
      showSnackbarMessage('error', translate('Label.PlacementUpdateError'));
    } finally {
      setIsUpdatingPlayWithRewardEnabled(false);
    }
  }, [
    handleCloseDisablePlacementModal,
    onRefreshPlacements,
    pwrPlacement,
    showSnackbarMessage,
    translate,
    universeId,
  ]);

  const handleEnablePlacement = useCallback(async () => {
    if (!pwrPlacement) {
      return;
    }
    setIsUpdatingPlayWithRewardEnabled(true);
    try {
      await developerAdsStatsClient.updatePlacement({
        adPlacementId: pwrPlacement.id,
        updatePlacementRequest: {
          status: UpdatePlacementRequestStatusEnum.PLACEMENT_STATUS_ACTIVE,
          universeId,
        },
      });
      onRefreshPlacements();
      showSnackbarMessage('success', translate('Label.PlacementCreatedSuccess'));
    } catch {
      showSnackbarMessage('error', translate('Label.PlacementUpdateError'));
    } finally {
      setIsUpdatingPlayWithRewardEnabled(false);
    }
  }, [onRefreshPlacements, pwrPlacement, showSnackbarMessage, translate, universeId]);

  const handleCloseRewardItemsDrawer = useCallback(() => {
    setIsRewardItemsDrawerOpen(false);
  }, []);

  const handleOpenRewardItemsDrawer = useCallback((placementId: number) => {
    setRewardItemsDrawerPlacementId(placementId);
    setIsRewardItemsDrawerOpen(true);
  }, []);

  const pwrPlacementId = pwrPlacement?.id;
  const handleOpenPwrRewardItemsDrawer = useCallback(() => {
    if (pwrPlacementId != null) {
      handleOpenRewardItemsDrawer(pwrPlacementId);
    }
  }, [handleOpenRewardItemsDrawer, pwrPlacementId]);

  // Only the close affordance dismisses the one-time Manage tip; ignore trigger-click opens so
  // clicking Manage (which opens the drawer) can't re-surface it. It's shown via the nav signal.
  const handleManageTooltipOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen) {
      setShowManageTooltip(false);
    }
  }, []);

  const handleRewardUpdated = useCallback(() => {
    onRefreshPlacements();
    onRefreshPlayWithRewardServingStatus();
  }, [onRefreshPlacements, onRefreshPlayWithRewardServingStatus]);

  if (isLoading && !isRewardItemsDrawerOpen) {
    return (
      <div className={`${placementTabContainer} ${loadingContainer}`}>
        <CircularProgress />
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${placementTabContainer} ${errorContainer}`}>
        <Alert severity='error'>
          <Typography>{translate('Label.PlacementUpdateError')}</Typography>
        </Alert>
      </div>
    );
  }

  const { maxProductIds } = immersiveAdsMetadata;
  const maxInGamePlacements = immersiveAdsMetadata.maxInGamePlacements ?? MAX_PLACEMENTS;
  const maxPlayWithRewardPlacements = immersiveAdsMetadata.maxPlayWithRewardPlacements ?? 1;
  const playWithRewardCount = pwrPlacement ? 1 : 0;
  const isMaxPlacementsReached = rewardedVideoPlacements.length >= maxInGamePlacements;
  const isMaxPlayWithRewardPlacementsReached = playWithRewardCount >= maxPlayWithRewardPlacements;
  const { maxTemplatePlacements } = immersiveAdsMetadata;
  const isMaxTemplatePlacementsReached =
    maxTemplatePlacements != null &&
    maxTemplatePlacements > 0 &&
    templatePlacements.length >= maxTemplatePlacements;
  const isDisabled = isMaxPlacementsReached || rewardedVideoPlacements.length === 0;
  const numberFormatter = new Intl.NumberFormat();
  const withCountLabel = (label: string, count: number, max: number) =>
    translateKey(translationKey('Label.WithCount', TranslationNamespace.ImmersiveAdsAnalytics), {
      label,
      count: numberFormatter.format(count),
      max: numberFormatter.format(max),
    });

  const getInExperienceTooltipTitle = () => {
    if (rewardedVideoPlacements.length === 0) {
      return translate('Tooltip.NoDefaultPlacement');
    }
    if (isMaxPlacementsReached) {
      return translate('Tooltip.MaxPlacementReached');
    }
    return '';
  };

  const pwrRewards: PlacementReward[] = pwrPlacement?.rewards ?? [];
  const hasTestModeReward = pwrRewards.some(
    (r) =>
      r.status === PlacementRewardStatusEnum.REWARD_STATUS_TEST ||
      r.status === PlacementRewardStatusEnum.REWARD_STATUS_TEST_INVALID_IMAGE,
  );
  const hasActiveReward = pwrRewards.some(
    (r) => r.status === PlacementRewardStatusEnum.REWARD_STATUS_ACTIVE,
  );
  const hasDraftOrTestReward = pwrRewards.some(
    (r) =>
      r.status === PlacementRewardStatusEnum.REWARD_STATUS_DRAFT ||
      r.status === PlacementRewardStatusEnum.REWARD_STATUS_TEST ||
      r.status === PlacementRewardStatusEnum.REWARD_STATUS_TEST_INVALID_IMAGE,
  );
  const activeRewardCount = pwrRewards.filter(
    (r) => r.status === PlacementRewardStatusEnum.REWARD_STATUS_ACTIVE,
  ).length;

  const isPwrPlacementActive = pwrPlacement?.status === PlacementStatus.PLACEMENT_STATUS_ACTIVE;
  // Active only because of Robux, which earns far less than developer products.
  const isRobuxOnly =
    isPwrPlacementActive && showPwRRobuxRewards && !hasDeveloperProductRewards(pwrRewards);
  const derivedPlacementRewardStatus = (() => {
    if (!isPwrPlacementActive) {
      return PlacementRewardStatusEnum.REWARD_STATUS_INACTIVE;
    }
    if (hasTestModeReward) {
      return PlacementRewardStatusEnum.REWARD_STATUS_TEST;
    }
    if (hasActiveReward) {
      return PlacementRewardStatusEnum.REWARD_STATUS_ACTIVE;
    }
    // With no active or test-mode products, Robux rewards are all that serve.
    return isRobuxOnly
      ? PlacementRewardStatusEnum.REWARD_STATUS_ACTIVE
      : PlacementRewardStatusEnum.REWARD_STATUS_INACTIVE;
  })();

  const editPlacementMenuItem: RewardRowMenuItem = {
    key: 'edit-placement',
    label: translateKey(
      translationKey('Action.EditPlacement', TranslationNamespace.ImmersiveAdsAnalytics),
    ),
    onSelect: handlePlayWithRewardEdit,
  };
  const disablePlacementMenuItem: RewardRowMenuItem = {
    key: 'disable-placement',
    label: translateKey(
      translationKey('Action.DisablePlacement', TranslationNamespace.ImmersiveAdsAnalytics),
    ),
    onSelect: handleOpenDisablePlacementModal,
  };
  const enablePlacementMenuItem: RewardRowMenuItem = {
    key: 'enable-placement',
    label: translateKey(
      translationKey('Action.EnablePlacement', TranslationNamespace.ImmersiveAdsAnalytics),
    ),
    onSelect: handleEnablePlacement,
  };
  const playWithRewardMenuItems: RewardRowMenuItem[] = isPwrPlacementActive
    ? [editPlacementMenuItem, disablePlacementMenuItem]
    : [editPlacementMenuItem, enablePlacementMenuItem];

  const playWithRewardRows: RewardTableRow[] = pwrPlacement
    ? [
        {
          key: 'play-with-reward',
          name: <span className='text-body-medium'>{translate('Label.OnExperienceJoin')}</span>,
          placementId: pwrPlacement.id,
          status: isRobuxOnly ? (
            <FoundationTooltip
              position='top-center'
              title={translateKey(
                translationKey(
                  'Tooltip.RobuxRewardsOnly',
                  TranslationNamespace.ImmersiveAdsAnalytics,
                ),
              )}
              description={translateKey(
                translationKey(
                  'Tooltip.RobuxRewardsOnlyLowEarnings',
                  TranslationNamespace.ImmersiveAdsAnalytics,
                ),
              )}
              hasBeak>
              <TooltipTrigger asChild>
                <span className='gap-small flex items-center'>
                  <StatusBadge type='reward' status={derivedPlacementRewardStatus} />
                  <Icon
                    name='icon-regular-triangle-exclamation'
                    size='Small'
                    className='content-default'
                  />
                </span>
              </TooltipTrigger>
            </FoundationTooltip>
          ) : (
            <StatusBadge type='reward' status={derivedPlacementRewardStatus} />
          ),
          productType: (
            <span className='text-body-medium'>
              {translateKey(
                translationKey('Label.RobloxOwned', TranslationNamespace.ImmersiveAdsAnalytics),
              )}
            </span>
          ),
          rewardItem: hasDraftOrTestReward ? (
            <FoundationTooltip
              position='top-center'
              title={translateKey(
                translationKey(
                  'Tooltip.RewardItemsInTestMode',
                  TranslationNamespace.ImmersiveAdsAnalytics,
                ),
              )}
              description={translateKey(
                translationKey(
                  'Tooltip.TestAndActivateRemaining',
                  TranslationNamespace.ImmersiveAdsAnalytics,
                ),
              )}
              hasBeak>
              <TooltipTrigger asChild>
                <span className='gap-small flex items-center'>
                  <Icon
                    name='icon-regular-triangle-exclamation'
                    size='Small'
                    className='content-default'
                  />
                  <span className='text-body-medium'>
                    {translateKey(
                      translationKey(
                        'Label.RewardItemCount',
                        TranslationNamespace.ImmersiveAdsAnalytics,
                      ),
                      {
                        active: String(activeRewardCount),
                        total: String(maxProductIds ?? pwrRewards.length),
                      },
                    )}
                  </span>
                </span>
              </TooltipTrigger>
            </FoundationTooltip>
          ) : (
            <span className='text-body-medium'>
              {translateKey(
                translationKey('Label.RewardItemCount', TranslationNamespace.ImmersiveAdsAnalytics),
                {
                  active: String(activeRewardCount),
                  total: String(maxProductIds ?? pwrRewards.length),
                },
              )}
            </span>
          ),
          lastUpdate: formatLastUpdate(pwrPlacement.updatedTimestampMs),
          actions: (
            <div className='flex width-full items-center justify-end gap-xsmall'>
              {isPwrPlacementActive && (
                <EducationalTooltip
                  open={showManageTooltip}
                  onOpenChange={handleManageTooltipOpenChange}>
                  <EducationalTooltipTrigger asChild>
                    <FoundationButton
                      variant='Standard'
                      size='Medium'
                      onClick={handleOpenPwrRewardItemsDrawer}>
                      {translateKey(
                        translationKey('Action.Manage', TranslationNamespace.ImmersiveAdsAnalytics),
                      )}
                    </FoundationButton>
                  </EducationalTooltipTrigger>
                  <EducationalTooltipContent
                    position='top-center'
                    hasCloseAffordance
                    closeLabel={translate('Action.Close')}
                    hasBeak>
                    <EducationalTooltipBody>
                      <EducationalTooltipTitle>
                        {translateKey(
                          translationKey(
                            'Title.TestPublishRewardItems',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                        )}
                      </EducationalTooltipTitle>
                      <EducationalTooltipDescription>
                        {translateHTML(
                          translationKey(
                            'Description.TestPublishRewardItems',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                          [
                            {
                              opening: 'linkStart',
                              closing: 'linkEnd',
                              content: ExperienceDetailsPageDocsLink,
                            },
                          ],
                        )}
                      </EducationalTooltipDescription>
                    </EducationalTooltipBody>
                  </EducationalTooltipContent>
                </EducationalTooltip>
              )}
              <RewardTableRowMenu
                ariaLabel={translateKey(
                  translationKey(
                    'Label.PlacementActions',
                    TranslationNamespace.ImmersiveAdsAnalytics,
                  ),
                )}
                className='invisible group-hover:visible'
                items={playWithRewardMenuItems}
              />
            </div>
          ),
        },
      ]
    : [];

  const inExperienceRows: RewardTableRow[] = rewardedVideoPlacements.map((placement) => ({
    key: placement.id,
    name: (
      <div className={placementNameContainer}>
        <span>{placement.name}</span>
        {placement.defaultPlacement && (
          <Tooltip placement='right' title={translate('Tooltip.DefaultPlacement')}>
            <LockIcon color='disabled' className={lockIcon} />
          </Tooltip>
        )}
      </div>
    ),
    placementId: placement.id,
    status: <StatusBadge type='placement' status={placement.status} />,
    productType: <span className='text-body-medium'>{inGameCustomLabel}</span>,
    rewardItem: (
      <FoundationTooltip
        position='top-center'
        title={translateKey(
          translationKey('Label.CustomIntegration', TranslationNamespace.ImmersiveAdsAnalytics),
        )}
        description={translateKey(
          translationKey('Tooltip.CustomIntegration', TranslationNamespace.ImmersiveAdsAnalytics),
        )}
        hasBeak>
        <TooltipTrigger asChild>
          <span className='inline-flex text-body-medium'>
            {translateKey(
              translationKey('Label.CustomIntegration', TranslationNamespace.ImmersiveAdsAnalytics),
            )}
          </span>
        </TooltipTrigger>
      </FoundationTooltip>
    ),
    lastUpdate: formatLastUpdate(placement.updatedTimestampMs),
    actions: placement.defaultPlacement ? undefined : (
      <RewardTableRowMenu
        ariaLabel={translateKey(
          translationKey('Label.PlacementActions', TranslationNamespace.ImmersiveAdsAnalytics),
        )}
        className='invisible group-hover:visible'
        items={[
          {
            key: 'edit',
            label: translateKey(
              translationKey('Action.EditPlacement', TranslationNamespace.ImmersiveAdsAnalytics),
            ),
            onSelect: () => handleEditClick(placement.id, placement.name),
          },
        ]}
      />
    ),
  }));

  const templateRows: RewardTableRow[] = templatePlacements.map((placement) => ({
    key: placement.id,
    name: <span className='text-body-medium'>{placement.name}</span>,
    placementId: placement.id,
    status: <StatusBadge type='placement' status={placement.status} />,
    productType: <span className='text-body-medium'>{inGameTemplateLabel}</span>,
    rewardItem: (
      <span className='text-body-medium'>
        {translateKey(
          translationKey('Label.RewardItemCount', TranslationNamespace.ImmersiveAdsAnalytics),
          {
            active: String(
              placement.rewards.filter(
                (r) => r.status === PlacementRewardStatusEnum.REWARD_STATUS_ACTIVE,
              ).length,
            ),
            total: String(placement.rewards.length),
          },
        )}
      </span>
    ),
    lastUpdate: formatLastUpdate(placement.updatedTimestampMs),
    actions: isInGameTemplateOn ? (
      <RewardTableRowMenu
        ariaLabel={translateKey(
          translationKey('Label.PlacementActions', TranslationNamespace.ImmersiveAdsAnalytics),
        )}
        className='invisible group-hover:visible group-focus-within:visible'
        items={[
          {
            key: 'edit',
            label: translateKey(
              translationKey('Action.EditPlacement', TranslationNamespace.ImmersiveAdsAnalytics),
            ),
            onSelect: () => handleEditTemplatePlacement(placement.id),
          },
        ]}
      />
    ) : undefined,
  }));

  const rewardItemsDrawerPlacement =
    placements.find((placement) => placement.id === rewardItemsDrawerPlacementId) ?? pwrPlacement;
  const isPwrDrawerPlacement = rewardItemsDrawerPlacement?.id === pwrPlacement?.id;

  const rewardedPlacementRows = [...playWithRewardRows, ...templateRows, ...inExperienceRows];

  return (
    <div className={placementTabContainer}>
      {showPlayWithRewardSettings ? (
        <div
          className={cx(
            'margin-bottom-large radius-medium stroke-standard stroke-default',
            rewardedPlacementRows.length === 0 && 'padding-bottom-large',
          )}>
          <div className={placementTableHeaderContainer}>
            <div className={placementTableTextContainer}>
              <div className={placementTableTitleTextContainer}>
                <Typography variant='h5'>
                  {translateKey(
                    translationKey(
                      'Title.RewardedPlacements',
                      TranslationNamespace.ImmersiveAdsAnalytics,
                    ),
                  )}
                </Typography>
              </div>
            </div>
            <Popover open={isCreateMenuOpen} onOpenChange={setIsCreateMenuOpen}>
              <PopoverTrigger asChild>
                <FoundationButton variant='Emphasis' size='Medium'>
                  {translate('Label.Create')}
                </FoundationButton>
              </PopoverTrigger>
              <PopoverContent side='bottom' align='end' ariaLabel={translate('Label.Create')}>
                <FoundationMenu size='Medium'>
                  <FoundationMenuItem
                    value='join-with-reward'
                    title={withCountLabel(
                      joinWithRewardLabel,
                      playWithRewardCount,
                      maxPlayWithRewardPlacements,
                    )}
                    description={translateKey(
                      translationKey(
                        'Description.RobloxOwned',
                        TranslationNamespace.ImmersiveAdsAnalytics,
                      ),
                    )}
                    disabled={isMaxPlayWithRewardPlacementsReached}
                    onSelect={handleCreateJoinWithReward}
                  />
                  {isInGameTemplateOn && (
                    <CreateMenuItem
                      disabledReason={
                        isMaxTemplatePlacementsReached
                          ? translate('Tooltip.MaxPlacementReached')
                          : ''
                      }>
                      <FoundationMenuItem
                        value='in-game-template'
                        title={inGameTemplateLabel}
                        description={tPendingTranslation(
                          'Pre-made ad objects in Studio',
                          'Create menu description for the In-game template product type',
                          translationKey(
                            'Description.InGameTemplate',
                            TranslationNamespace.ImmersiveAdsAnalytics,
                          ),
                        )}
                        disabled={isMaxTemplatePlacementsReached}
                        onSelect={handleCreateInGameTemplate}
                      />
                    </CreateMenuItem>
                  )}
                  <CreateMenuItem disabledReason={getInExperienceTooltipTitle()}>
                    <FoundationMenuItem
                      value='in-game-custom'
                      title={withCountLabel(
                        inGameCustomLabel,
                        rewardedVideoPlacements.length,
                        maxInGamePlacements,
                      )}
                      description={translateKey(
                        translationKey(
                          'Description.InGameCustom',
                          TranslationNamespace.ImmersiveAdsAnalytics,
                        ),
                      )}
                      disabled={isDisabled}
                      onSelect={handleCreateInGameCustom}
                    />
                  </CreateMenuItem>
                </FoundationMenu>
              </PopoverContent>
            </Popover>
          </div>
          {rewardedPlacementRows.length > 0 && <RewardTable rows={rewardedPlacementRows} />}
        </div>
      ) : (
        <>
          <div className={descriptionStyle}>
            <Typography>
              {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing */}
              Create and manage ad placements to start serving video ads within your experience.
            </Typography>
          </div>
          <div className={createPlacementButtonRowContainer}>
            <Tooltip placement='right' title={getInExperienceTooltipTitle()}>
              <span>
                <Button
                  color='primaryBrand'
                  size='medium'
                  variant='contained'
                  disabled={isDisabled}
                  onClick={handleCreateClick}>
                  {translate('Heading.CreatePlacement')}
                </Button>
              </span>
            </Tooltip>
            <Typography variant='body2' color='secondary'>
              {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing */}
              {rewardedVideoPlacements.length}/{MAX_PLACEMENTS} Placement Created
            </Typography>
          </div>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing */}
                  <TableCell>Placement</TableCell>
                  {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing */}
                  <TableCell>Placement ID</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rewardedVideoPlacements.map((placement) => (
                  <TableRow key={placement.id} className={tableRow} hover>
                    <TableCell className={placementNameTableCell}>
                      <div className={placementNameContainer}>
                        <span>{placement.name}</span>
                        {placement.defaultPlacement && (
                          <Tooltip placement='right' title={translate('Tooltip.DefaultPlacement')}>
                            <LockIcon color='disabled' className={lockIcon} />
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className={placementIdTableCell}>
                      <div className={placementIdContainer}>
                        <span>{placement.id}</span>
                        {!placement.defaultPlacement && (
                          <IconButton
                            aria-label='Edit placement'
                            size='small'
                            onClick={() => handleEditClick(placement.id, placement.name)}
                            // oxlint-disable-next-line better-tailwindcss/no-unknown-classes -- pre-existing
                            className={cx(editIconButton, 'editIconButtonClass')}>
                            <EditOutlinedIcon fontSize='medium' color='secondary' />
                          </IconButton>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- openModal only receives PlacementModal elements, never text */}
      {isModalOpen && modalContent}
      {isDisablePlacementModalOpen && (
        <DisablePlayWithRewardPlacementDialog
          isPending={isUpdatingPlayWithRewardEnabled}
          onConfirm={handleDisablePlacement}
          onClose={handleCloseDisablePlacementModal}
        />
      )}
      {rewardItemsDrawerPlacement && (
        <RewardItemsDrawer
          open={isRewardItemsDrawerOpen}
          onClose={handleCloseRewardItemsDrawer}
          title={
            isPwrDrawerPlacement
              ? joinWithRewardLabel
              : rewardItemsDrawerPlacement.name === ''
                ? inGameTemplateLabel
                : rewardItemsDrawerPlacement.name
          }
          placementId={rewardItemsDrawerPlacement.id}
          universeId={universeId}
          rewards={rewardItemsDrawerPlacement.rewards}
          onRewardUpdated={handleRewardUpdated}
          onEditSettings={isPwrDrawerPlacement ? handlePlayWithRewardEdit : undefined}
          showRobuxRewardsAlert={isPwrDrawerPlacement && showPwRRobuxRewards}
        />
      )}
    </div>
  );
};

export default withTranslation(ImmersiveAdsPlacementTabContent, [
  TranslationNamespace.ImmersiveAdsAnalytics,
]);
