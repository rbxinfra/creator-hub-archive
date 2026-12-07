import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import {
  PlacementRewardStatusEnum,
  type PlacementTypeDefaults,
} from '@rbx/client-developer-ads-stats-api/v1';
import { useFlag } from '@rbx/flags';
import type { TStepperStep } from '@rbx/foundation-ui';
import { Button, Divider, Stepper } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Alert, CircularProgress, Typography } from '@rbx/ui';
import { isInGameTemplatePlacementEnabled } from '@generated/flags/immersiveAds';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import developerAdsStatsClient from '@modules/clients/developerAdsStats';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { PageNotFound } from '@modules/miscellaneous/error';
import { useSnackbarAlert } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import CreatePlacementProcessReceiptStep from '../components/CreatePlacementProcessReceiptStep';
import CreatePlacementSetupStep from '../components/CreatePlacementSetupStep';
import FinishInStudioDialog, {
  type CreatedTemplatePlacement,
} from '../components/FinishInStudioDialog';
import {
  PlayWithRewardTestModeInfoDialog,
  RobuxOnlyPlacementConfirmationDialog,
} from '../components/PlayWithRewardConfirmationDialog';
import RobuxRewardsBetaAlert from '../components/RobuxRewardsBetaAlert';
import { EligibilityProvider, useEligibility } from '../contexts/EligibilityContext';
import {
  UniverseAdsSettingsProvider,
  useUniverseAdsSettings,
  type UniverseAdsSettingsState,
} from '../contexts/UniverseAdsSettingsContext';
import {
  CREATE_PLACEMENT_TYPE_QUERY_PARAM,
  getEditPlacementId,
  getStudioReferrer,
  hasDeveloperProductRewards,
  isTestModeRewardStatus,
  IN_GAME_TEMPLATE_QUERY_VALUE,
  PlacementType,
  SHOW_MANAGE_TOOLTIP_QUERY_PARAM,
  hasPlacementNameSpecialCharacters,
  normalizePlacements,
  type Placement,
} from '../types/placementTypes';
import { PlacementRewardStatus, RewardAccessMode, type RewardItem } from '../types/rewardTypes';

const PLACEMENT_SETUP_STEP = 0;
const PROCESS_RECEIPT_STEP = 1;
const DEFAULT_IMPRESSIONS = '3';
const FREQUENCY_CAP_WINDOW_MINUTES = 1440;

const isValidFrequencyCap = (value: string) => {
  const frequencyCap = Number(value);
  return Number.isInteger(frequencyCap) && frequencyCap > 0;
};

/**
 * Saves edits to an existing placement's reward items: replaces the list when it changed, then
 * moves test mode to the item the form designated, returning the previous test item to draft.
 */
const savePlacementRewardEdits = async ({
  placementId,
  universeId,
  originalRewards,
  rewardItems,
}: {
  placementId: number;
  universeId: number;
  originalRewards: RewardItem[];
  rewardItems: RewardItem[];
}) => {
  const currentProductIds = rewardItems.map((r) => r.productId);
  const originalProductIds = originalRewards.map((r) => r.productId);
  const haveRewardItemsChanged =
    currentProductIds.length !== originalProductIds.length ||
    currentProductIds.some((id) => !originalProductIds.includes(id));
  if (haveRewardItemsChanged) {
    await developerAdsStatsClient.setPlacementRewards({
      adPlacementId: placementId,
      setPlacementRewardsRequest: {
        universeId,
        productIds: currentProductIds,
      },
    });
  }

  // Find the item we designated as test mode in the UI
  const designatedTestItem = rewardItems.find((r) => isTestModeRewardStatus(r.status));
  if (designatedTestItem) {
    // Only promote if it wasn't already TEST on the server
    const originalStatus = originalRewards.find(
      (o) => o.productId === designatedTestItem.productId,
    )?.status;
    if (!isTestModeRewardStatus(originalStatus)) {
      await developerAdsStatsClient.updatePlacementReward({
        adPlacementId: placementId,
        productId: designatedTestItem.productId,
        updatePlacementRewardRequest: {
          universeId,
          status: PlacementRewardStatus.PLACEMENT_REWARD_STATUS_ACTIVE,
          accessMode: RewardAccessMode.PLACEMENT_REWARD_ACCESS_MODE_TEST,
        },
      });
    }
  }

  // If the original test item is still in the list but no longer designated as test, demote it
  const originalTestItem = originalRewards.find((o) => isTestModeRewardStatus(o.status));
  if (
    originalTestItem &&
    rewardItems.some((r) => r.productId === originalTestItem.productId) &&
    designatedTestItem?.productId !== originalTestItem.productId
  ) {
    await developerAdsStatsClient.updatePlacementReward({
      adPlacementId: placementId,
      productId: originalTestItem.productId,
      updatePlacementRewardRequest: {
        universeId,
        // Leave the TEST access mode intact so the displaced reward returns to draft rather
        // than published; re-enabling it then goes through the test -> publish flow again.
        status: PlacementRewardStatus.PLACEMENT_REWARD_STATUS_INACTIVE,
      },
    });
  }
};

interface CreatePlacementFormProps {
  initialSettings: UniverseAdsSettingsState;
  /** The placement being edited: the universe's Play with Reward placement, or a template one. */
  existingPlacement?: Placement;
  placementDefaults?: PlacementTypeDefaults;
  isTemplate: boolean;
}

const CreatePlacementForm = ({
  initialSettings,
  existingPlacement,
  placementDefaults,
  isTemplate,
}: CreatePlacementFormProps) => {
  const router = useRouter();
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { id: universeId } = useUniverseResource();
  const { eligibilityState } = useEligibility();
  const showSnackbarMessage = useSnackbarAlert();

  const isEditMode = existingPlacement != null;
  const initialFrequencyCapLimit = existingPlacement
    ? (existingPlacement.frequencyCapSettings?.frequencyCapLimit ?? Number(DEFAULT_IMPRESSIONS))
    : (placementDefaults?.frequencyCapLimit ?? Number(DEFAULT_IMPRESSIONS));
  const initialExcludeLikelyPayers = existingPlacement
    ? (existingPlacement.excludeLikelyPayers ?? false)
    : (placementDefaults?.excludeLikelyPayers ?? initialSettings.isExcludeLikelyPayersEnabled);

  const originalRewards = useMemo<RewardItem[]>(
    () =>
      existingPlacement
        ? existingPlacement.rewards.map((r) => ({
            productId: r.productId,
            name: r.name,
            imageAssetId: r.imageAssetId,
            status: r.status,
          }))
        : [],
    [existingPlacement],
  );

  const [activeStep, setActiveStep] = useState(PLACEMENT_SETUP_STEP);
  const [rewardItems, setRewardItems] = useState<RewardItem[]>(() => [...originalRewards]);
  const [impressions, setImpressions] = useState(() => String(initialFrequencyCapLimit));
  const [isExcludeLikelyPayers, setIsExcludeLikelyPayers] = useState(initialExcludeLikelyPayers);
  const [isCreating, setIsCreating] = useState(false);
  const [isTestModeInfoDialogOpen, setIsTestModeInfoDialogOpen] = useState(false);
  const [isRobuxOnlyConfirmationOpen, setIsRobuxOnlyConfirmationOpen] = useState(false);
  const [placementName, setPlacementName] = useState(existingPlacement?.name ?? '');
  const [createdTemplatePlacement, setCreatedTemplatePlacement] = useState<
    CreatedTemplatePlacement | undefined
  >(undefined);
  const studioReferrer = useMemo(() => getStudioReferrer(router.query), [router.query]);
  const isPlacementNameValid =
    placementName.trim() !== '' && !hasPlacementNameSpecialCharacters(placementName);
  // A template's cap is only saved when its type defaults enable frequency capping.
  const showFrequencyCapping = !isTemplate || placementDefaults?.enableFrequencyCapping === true;
  // Robux rewards only exist for Join with Reward, not In-game template placements.
  const showPwRRobuxRewards = eligibilityState.showPwRRobuxRewards && !isTemplate;
  const isFrequencyCapValid = !showFrequencyCapping || isValidFrequencyCap(impressions);
  const productIds = useMemo(
    () => rewardItems.map((rewardItem) => rewardItem.productId),
    [rewardItems],
  );
  // A Robux-only placement skips the receipt step. The API rejects an empty reward list, so a
  // placement that already has developer products must keep at least one.
  const isRobuxOnly =
    showPwRRobuxRewards && rewardItems.length === 0 && originalRewards.length === 0;
  // An empty placement left over once Robux rewards are off can still save its settings.
  const skipsReceiptStep =
    isRobuxOnly ||
    (!isTemplate && isEditMode && rewardItems.length === 0 && originalRewards.length === 0);

  const handleRewardItemsChange = useCallback(
    (newItems: RewardItem[]) => {
      const resolved: RewardItem[] = newItems.map((item) => {
        if (item.status != null) {
          return item;
        }
        const original = originalRewards.find((r) => r.productId === item.productId);
        if (original) {
          return { ...item, status: original.status };
        }
        return { ...item, status: PlacementRewardStatusEnum.REWARD_STATUS_DRAFT };
      });

      // Enforce single test-mode invariant: only one item can be TEST at a time
      const testModeIndex = resolved.findIndex((r) => isTestModeRewardStatus(r.status));

      // If there are multiple test-mode items (e.g. re-added original), keep only the first
      if (testModeIndex >= 0) {
        for (let i = testModeIndex + 1; i < resolved.length; i++) {
          if (isTestModeRewardStatus(resolved[i].status)) {
            resolved[i] = { ...resolved[i], status: PlacementRewardStatusEnum.REWARD_STATUS_DRAFT };
          }
        }
      }

      // If no test-mode item exists, promote the first draft
      if (testModeIndex < 0) {
        const firstDraftIndex = resolved.findIndex(
          (r) => r.status === PlacementRewardStatusEnum.REWARD_STATUS_DRAFT,
        );
        if (firstDraftIndex >= 0) {
          resolved[firstDraftIndex] = {
            ...resolved[firstDraftIndex],
            status: PlacementRewardStatusEnum.REWARD_STATUS_TEST,
          };
        }
      }

      setRewardItems(resolved);
    },
    [originalRewards],
  );

  const steps: TStepperStep[] = useMemo(
    () => [
      {
        label: translate(
          translationKey('Label.PlacementSetup', TranslationNamespace.ImmersiveAdsAnalytics),
        ),
      },
      {
        label: translate(
          translationKey('Label.ProcessReceiptApi', TranslationNamespace.ImmersiveAdsAnalytics),
        ),
        // Shown but greyed out so the step doesn't jump in and out as products are added.
        ...(skipsReceiptStep && { state: 'disabled' as const }),
      },
    ],
    [skipsReceiptStep, translate],
  );

  const handleBack = useCallback(() => {
    if (activeStep > PLACEMENT_SETUP_STEP) {
      setActiveStep((prev) => prev - 1);
    }
  }, [activeStep]);

  const handleNext = useCallback(() => {
    if (activeStep < PROCESS_RECEIPT_STEP) {
      setActiveStep((prev) => prev + 1);
    }
  }, [activeStep]);

  const navigateToPlacementSettings = useCallback(() => {
    void router.replace(
      `${creatorHub.dashboard.getMonetizationImmersiveAdsUrl(
        universeId,
      )}?tab=PlacementSettings&${SHOW_MANAGE_TOOLTIP_QUERY_PARAM}=true`,
    );
  }, [router, universeId]);

  const handleCloseTestModeInfoDialog = useCallback(() => {
    setIsTestModeInfoDialogOpen(false);
    navigateToPlacementSettings();
  }, [navigateToPlacementSettings]);

  const handleCreateTemplate = useCallback(async () => {
    if (rewardItems.length === 0 || !isPlacementNameValid || !isFrequencyCapValid) {
      return;
    }

    setIsCreating(true);
    try {
      const name = placementName.trim();
      const createResponse = await developerAdsStatsClient.createPlacement({
        createPlacementRequest: {
          name,
          universeId,
          placementType: PlacementType.AdPlacement,
        },
      });
      const newPlacementId = createResponse.placementId;
      if (!newPlacementId) {
        throw new Error('CreatePlacement did not return a placement ID');
      }

      await developerAdsStatsClient.setPlacementRewards({
        adPlacementId: newPlacementId,
        setPlacementRewardsRequest: { universeId, productIds },
      });
      // Creating an AdPlacement placement ignores `excludeLikelyPayers`, so settings are set here.
      await developerAdsStatsClient.updatePlacement({
        adPlacementId: newPlacementId,
        updatePlacementRequest: {
          universeId,
          excludeLikelyPayers: isExcludeLikelyPayers,
          isFrequencyCapEnabled: placementDefaults?.enableFrequencyCapping,
          ...(placementDefaults?.enableFrequencyCapping && {
            frequencyCapSettings: {
              frequencyCapLimit: Number(impressions),
              frequencyCapWindowMinutes: FREQUENCY_CAP_WINDOW_MINUTES,
            },
          }),
        },
      });

      const testItem =
        rewardItems.find((r) => r.status === PlacementRewardStatusEnum.REWARD_STATUS_TEST) ??
        rewardItems[0];
      await developerAdsStatsClient.updatePlacementReward({
        adPlacementId: newPlacementId,
        productId: testItem.productId,
        updatePlacementRewardRequest: {
          universeId,
          status: PlacementRewardStatus.PLACEMENT_REWARD_STATUS_ACTIVE,
          accessMode: RewardAccessMode.PLACEMENT_REWARD_ACCESS_MODE_TEST,
        },
      });

      setCreatedTemplatePlacement({ id: newPlacementId, name, rewardItems });
    } catch {
      showSnackbarMessage(
        'error',
        translate(
          translationKey(
            'Description.SettingsUpdateError',
            TranslationNamespace.ImmersiveAdsAnalytics,
          ),
        ),
      );
    } finally {
      setIsCreating(false);
    }
  }, [
    impressions,
    isExcludeLikelyPayers,
    isFrequencyCapValid,
    isPlacementNameValid,
    placementDefaults,
    placementName,
    productIds,
    rewardItems,
    showSnackbarMessage,
    translate,
    universeId,
  ]);

  const handleSaveTemplate = useCallback(async () => {
    if (
      existingPlacement == null ||
      rewardItems.length === 0 ||
      !isPlacementNameValid ||
      !isFrequencyCapValid
    ) {
      return;
    }

    setIsCreating(true);
    try {
      const name = placementName.trim();
      const frequencyCapLimit = Number(impressions);
      const hasNameChanged = name !== existingPlacement.name;
      const hasExcludeLikelyPayersChanged = isExcludeLikelyPayers !== initialExcludeLikelyPayers;
      const hasFrequencyCapChanged =
        showFrequencyCapping && frequencyCapLimit !== initialFrequencyCapLimit;

      if (hasNameChanged || hasExcludeLikelyPayersChanged || hasFrequencyCapChanged) {
        const response = await developerAdsStatsClient.updatePlacement({
          adPlacementId: existingPlacement.id,
          updatePlacementRequest: {
            universeId,
            ...(hasNameChanged && { name }),
            ...(hasExcludeLikelyPayersChanged && { excludeLikelyPayers: isExcludeLikelyPayers }),
            ...(hasFrequencyCapChanged && {
              isFrequencyCapEnabled: true,
              frequencyCapSettings: {
                frequencyCapLimit,
                frequencyCapWindowMinutes:
                  existingPlacement.frequencyCapSettings?.frequencyCapWindowMinutes ??
                  FREQUENCY_CAP_WINDOW_MINUTES,
              },
            }),
          },
        });
        if (!response.isUpdated) {
          throw new Error('UpdatePlacement did not update the placement');
        }
      }

      await savePlacementRewardEdits({
        placementId: existingPlacement.id,
        universeId,
        originalRewards,
        rewardItems,
      });

      // Opened from Studio: hand the creator back to it, as after creating.
      if (studioReferrer) {
        setCreatedTemplatePlacement({ id: existingPlacement.id, name, rewardItems });
        return;
      }
      showSnackbarMessage(
        'success',
        translate(
          translationKey('PlacementUpdatedSuccess', TranslationNamespace.ImmersiveAdsAnalytics),
        ),
      );
      void router.replace(
        `${creatorHub.dashboard.getMonetizationImmersiveAdsUrl(universeId)}?tab=PlacementSettings`,
      );
    } catch {
      showSnackbarMessage(
        'error',
        translate(
          translationKey(
            'Description.PlacementUpdateError',
            TranslationNamespace.ImmersiveAdsAnalytics,
          ),
        ),
      );
    } finally {
      setIsCreating(false);
    }
  }, [
    existingPlacement,
    impressions,
    initialExcludeLikelyPayers,
    initialFrequencyCapLimit,
    isExcludeLikelyPayers,
    isFrequencyCapValid,
    isPlacementNameValid,
    originalRewards,
    placementName,
    rewardItems,
    router,
    showFrequencyCapping,
    showSnackbarMessage,
    studioReferrer,
    translate,
    universeId,
  ]);

  const createPlayWithRewardPlacement = useCallback(async () => {
    const createResponse = await developerAdsStatsClient.createPlacement({
      createPlacementRequest: {
        universeId,
        placementType: PlacementType.PlayWithReward,
        excludeLikelyPayers: isExcludeLikelyPayers,
        isFrequencyCapEnabled: placementDefaults?.enableFrequencyCapping,
        ...(placementDefaults?.enableFrequencyCapping && {
          frequencyCapSettings: {
            frequencyCapLimit: Number(impressions),
            frequencyCapWindowMinutes: FREQUENCY_CAP_WINDOW_MINUTES,
          },
        }),
      },
    });
    if (!createResponse.placementId) {
      throw new Error('CreatePlacement did not return a placement ID');
    }
    return createResponse.placementId;
  }, [impressions, isExcludeLikelyPayers, placementDefaults, universeId]);

  const updatePlacementSettings = useCallback(
    async (adPlacementId: number) => {
      const frequencyCapLimit = Number(impressions);
      const hasPlacementSettingsChanged =
        frequencyCapLimit !== initialFrequencyCapLimit ||
        isExcludeLikelyPayers !== initialExcludeLikelyPayers;
      if (!hasPlacementSettingsChanged) {
        return;
      }

      await developerAdsStatsClient.updatePlacement({
        adPlacementId,
        updatePlacementRequest: {
          excludeLikelyPayers: isExcludeLikelyPayers,
          isFrequencyCapEnabled: true,
          universeId,
          frequencyCapSettings: {
            frequencyCapLimit,
            frequencyCapWindowMinutes: FREQUENCY_CAP_WINDOW_MINUTES,
          },
        },
      });
    },
    [
      impressions,
      initialExcludeLikelyPayers,
      initialFrequencyCapLimit,
      isExcludeLikelyPayers,
      universeId,
    ],
  );

  const handleSaveWithoutProducts = useCallback(async () => {
    if (!isValidFrequencyCap(impressions)) {
      return;
    }

    setIsCreating(true);
    try {
      if (isEditMode) {
        await updatePlacementSettings(existingPlacement.id);
      } else {
        await createPlayWithRewardPlacement();
      }
      void router.replace(
        `${creatorHub.dashboard.getMonetizationImmersiveAdsUrl(universeId)}?tab=PlacementSettings`,
      );
    } catch {
      showSnackbarMessage(
        'error',
        translate(
          translationKey(
            'Description.SettingsUpdateError',
            TranslationNamespace.ImmersiveAdsAnalytics,
          ),
        ),
      );
    } finally {
      setIsCreating(false);
    }
  }, [
    createPlayWithRewardPlacement,
    existingPlacement,
    impressions,
    isEditMode,
    router,
    showSnackbarMessage,
    translate,
    universeId,
    updatePlacementSettings,
  ]);

  const handleOpenRobuxOnlyConfirmation = useCallback(() => {
    setIsRobuxOnlyConfirmationOpen(true);
  }, []);

  const handleCloseRobuxOnlyConfirmation = useCallback(() => {
    setIsRobuxOnlyConfirmationOpen(false);
  }, []);

  const handleConfirmRobuxOnly = useCallback(() => {
    setIsRobuxOnlyConfirmationOpen(false);
    void handleSaveWithoutProducts();
  }, [handleSaveWithoutProducts]);

  const handleCloseFinishInStudioDialog = useCallback(() => {
    setCreatedTemplatePlacement(undefined);
    void router.replace(
      `${creatorHub.dashboard.getMonetizationImmersiveAdsUrl(universeId)}?tab=PlacementSettings`,
    );
  }, [router, universeId]);

  const handleCreate = useCallback(async () => {
    if (rewardItems.length === 0 || !isValidFrequencyCap(impressions)) {
      return;
    }

    setIsCreating(true);
    try {
      const designatedTestItem = rewardItems.find((r) => isTestModeRewardStatus(r.status));
      const isCreatingTestModeReward =
        !isEditMode ||
        (designatedTestItem != null &&
          !isTestModeRewardStatus(
            originalRewards.find((reward) => reward.productId === designatedTestItem.productId)
              ?.status,
          ));

      if (isEditMode) {
        await updatePlacementSettings(existingPlacement.id);

        await savePlacementRewardEdits({
          placementId: existingPlacement.id,
          universeId,
          originalRewards,
          rewardItems,
        });
      } else {
        const newPlacementId = await createPlayWithRewardPlacement();

        await developerAdsStatsClient.setPlacementRewards({
          adPlacementId: newPlacementId,
          setPlacementRewardsRequest: {
            universeId,
            productIds: rewardItems.map((r) => r.productId),
          },
        });

        const testItem =
          rewardItems.find((r) => r.status === PlacementRewardStatusEnum.REWARD_STATUS_TEST) ??
          rewardItems[0];
        await developerAdsStatsClient.updatePlacementReward({
          adPlacementId: newPlacementId,
          productId: testItem.productId,
          updatePlacementRewardRequest: {
            universeId,
            status: PlacementRewardStatus.PLACEMENT_REWARD_STATUS_ACTIVE,
            accessMode: RewardAccessMode.PLACEMENT_REWARD_ACCESS_MODE_TEST,
          },
        });
      }

      if (isCreatingTestModeReward) {
        setIsTestModeInfoDialogOpen(true);
      } else {
        navigateToPlacementSettings();
      }
    } catch {
      showSnackbarMessage(
        'error',
        translate(
          translationKey(
            'Description.SettingsUpdateError',
            TranslationNamespace.ImmersiveAdsAnalytics,
          ),
        ),
      );
    } finally {
      setIsCreating(false);
    }
  }, [
    createPlayWithRewardPlacement,
    existingPlacement,
    impressions,
    isEditMode,
    navigateToPlacementSettings,
    originalRewards,
    rewardItems,
    showSnackbarMessage,
    translate,
    universeId,
    updatePlacementSettings,
  ]);

  const isTemplateEdit = isTemplate && isEditMode;
  const getSubmitHandler = () => {
    if (!isTemplate) {
      if (!skipsReceiptStep) {
        return handleCreate;
      }
      // Creating without developer products earns very little, so it's confirmed first. Edits save directly.
      return isEditMode ? handleSaveWithoutProducts : handleOpenRobuxOnlyConfirmation;
    }
    return isEditMode ? handleSaveTemplate : handleCreateTemplate;
  };
  const handleSubmit = getSubmitHandler();
  // A Robux-only placement has no receipt step, so it creates from the setup step.
  const isFinalStep = activeStep === PROCESS_RECEIPT_STEP || skipsReceiptStep;

  const getPageTitle = () => {
    if (!isTemplate) {
      return translate(
        translationKey(
          'Title.PlayWithRewardCreationPage',
          TranslationNamespace.ImmersiveAdsAnalytics,
        ),
      );
    }
    return isEditMode
      ? tPendingTranslation(
          'Edit Studio plugin placement',
          'Page title for editing the name, reward items and settings of an existing Studio plugin rewarded video placement',
          translationKey(
            'Title.EditStudioPluginPlacement',
            TranslationNamespace.ImmersiveAdsAnalytics,
          ),
        )
      : tPendingTranslation(
          'Create an in-game placement',
          'Page title for creating an In-game template rewarded placement',
          translationKey(
            'Title.InGameTemplateCreationPage',
            TranslationNamespace.ImmersiveAdsAnalytics,
          ),
        );
  };

  return (
    <div className='flex flex-col gap-large'>
      {/* Page title */}
      <div className='flex flex-col gap-small'>
        <h1 className='text-heading-large margin-none'>{getPageTitle()}</h1>
        <Typography variant='body1' color='secondary'>
          {translate(
            translationKey('Subtitle.CreatePlacement', TranslationNamespace.ImmersiveAdsAnalytics),
          )}
        </Typography>
      </div>

      {/* 2-step Stepper */}
      <div className='flex flex-col gap-large padding-y-medium width-full max-width-[723px]'>
        {showPwRRobuxRewards && (
          <RobuxRewardsBetaAlert hasRewardItems={hasDeveloperProductRewards(rewardItems)} />
        )}
        <Stepper
          steps={steps}
          size='Medium'
          borderPosition='Bottom'
          currentStepIndex={activeStep}
          // Fades the receipt step in and out of its disabled state.
          className='[&_[role=listitem]]:transition-opacity [&_[role=listitem]]:duration-200'
        />

        {/* Step content */}
        {activeStep === PLACEMENT_SETUP_STEP && (
          <CreatePlacementSetupStep
            impressions={impressions}
            onImpressionsChange={setImpressions}
            isExcludeLikelyPayers={isExcludeLikelyPayers}
            onExcludeLikelyPayersChange={setIsExcludeLikelyPayers}
            rewardItems={rewardItems}
            onRewardItemsChange={handleRewardItemsChange}
            maxRewardItems={placementDefaults?.maxProductIds}
            existingProductIds={productIds}
            placementName={isTemplate ? placementName : undefined}
            onPlacementNameChange={setPlacementName}
            showFrequencyCapping={showFrequencyCapping}
            showPwRRobuxRewards={showPwRRobuxRewards}
          />
        )}
        {activeStep === PROCESS_RECEIPT_STEP && (
          <CreatePlacementProcessReceiptStep
            productIds={productIds}
            showPwRRobuxRewards={showPwRRobuxRewards}
          />
        )}

        {/* Footer */}
        <Divider variant='Standard' />
        <div className='flex justify-between items-center'>
          <Button
            variant='Standard'
            size='Medium'
            onClick={handleBack}
            isDisabled={activeStep === PLACEMENT_SETUP_STEP}>
            {translate(translationKey('Label.Back', TranslationNamespace.ImmersiveAdsAnalytics))}
          </Button>
          <div className='flex items-center gap-small'>
            <Button
              variant='Emphasis'
              size='Medium'
              onClick={isFinalStep ? handleSubmit : handleNext}
              isLoading={isFinalStep && isCreating}
              isDisabled={
                isFinalStep
                  ? isCreating || !isFrequencyCapValid
                  : rewardItems.length === 0 ||
                    !isFrequencyCapValid ||
                    (isTemplate && !isPlacementNameValid)
              }>
              {isFinalStep
                ? translate(
                    translationKey(
                      isTemplateEdit ? 'Label.Save' : 'Label.Create',
                      TranslationNamespace.ImmersiveAdsAnalytics,
                    ),
                  )
                : translate(
                    translationKey('Label.Continue', TranslationNamespace.ImmersiveAdsAnalytics),
                  )}
            </Button>
            <Button
              variant='Standard'
              size='Medium'
              isDisabled={isCreating}
              onClick={() => {
                router.back();
              }}>
              {translate(
                translationKey('Label.Cancel', TranslationNamespace.ImmersiveAdsAnalytics),
              )}
            </Button>
          </div>
        </div>
      </div>
      {isTestModeInfoDialogOpen && (
        <PlayWithRewardTestModeInfoDialog onClose={handleCloseTestModeInfoDialog} />
      )}
      {isRobuxOnlyConfirmationOpen && (
        <RobuxOnlyPlacementConfirmationDialog
          onConfirm={handleConfirmRobuxOnly}
          onClose={handleCloseRobuxOnlyConfirmation}
        />
      )}
      {createdTemplatePlacement && (
        <FinishInStudioDialog
          placement={createdTemplatePlacement}
          studioReferrer={studioReferrer}
          isEdit={isTemplateEdit}
          onClose={handleCloseFinishInStudioDialog}
        />
      )}
    </div>
  );
};

const CreatePlacementContent = ({
  isTemplate,
  editPlacementId,
}: {
  isTemplate: boolean;
  /** Set to edit this template placement instead of creating one; `null` for an invalid ID. */
  editPlacementId?: number | null;
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { state: universeAdsSettings } = useUniverseAdsSettings();
  const { id: universeId } = useUniverseResource();
  const [pwrPlacement, setPwrPlacement] = useState<Placement | undefined>(undefined);
  const [templatePlacement, setTemplatePlacement] = useState<Placement | undefined>(undefined);
  const [placementDefaults, setPlacementDefaults] = useState<PlacementTypeDefaults | undefined>(
    undefined,
  );
  const [isLoadingPlacements, setIsLoadingPlacements] = useState(true);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (universeId <= 0) {
      return undefined;
    }
    let cancelled = false;
    const fetchPlacements = async () => {
      try {
        const apiPlacements = await developerAdsStatsClient.getPlacements({ universeId });
        if (cancelled) {
          return;
        }
        const placements = normalizePlacements(apiPlacements);
        setPwrPlacement(placements.find((p) => p.type === PlacementType.PlayWithReward));
        setTemplatePlacement(
          placements.find((p) => p.type === PlacementType.AdPlacement && p.id === editPlacementId),
        );
      } catch {
        // Surface the failure instead of silently falling back to create mode and losing settings.
        if (!cancelled) {
          setHasError(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingPlacements(false);
        }
      }
    };
    void fetchPlacements();
    return () => {
      cancelled = true;
    };
  }, [editPlacementId, universeId]);

  useEffect(() => {
    let cancelled = false;
    const fetchMetadata = async () => {
      try {
        const response = await developerAdsStatsClient.getImmersiveAdsMetadata();
        if (cancelled) {
          return;
        }
        const defaults =
          response.placementTypeDefaults?.[
            String(isTemplate ? PlacementType.AdPlacement : PlacementType.PlayWithReward)
          ];
        setPlacementDefaults(defaults);
      } catch {
        if (!cancelled) {
          setHasError(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingMetadata(false);
        }
      }
    };
    void fetchMetadata();
    return () => {
      cancelled = true;
    };
  }, [isTemplate]);

  if (universeAdsSettings.isLoading || isLoadingPlacements || isLoadingMetadata) {
    return <CircularProgress />;
  }

  // A placement that isn't this universe's template placement can't be edited here.
  if (hasError || (editPlacementId !== undefined && templatePlacement == null)) {
    return (
      <Alert severity='error'>
        <Typography>
          {translate(
            translationKey(
              'Description.PlacementLoadError',
              TranslationNamespace.ImmersiveAdsAnalytics,
            ),
          )}
        </Typography>
      </Alert>
    );
  }

  return (
    <CreatePlacementForm
      initialSettings={universeAdsSettings}
      existingPlacement={isTemplate ? templatePlacement : pwrPlacement}
      placementDefaults={placementDefaults}
      isTemplate={isTemplate}
    />
  );
};

interface CreatePlacementPageContentProps {
  /** Edits the Studio plugin placement in the route's `placementId` instead of creating one. */
  isTemplateEdit?: boolean;
}

const CreatePlacementGuard = ({ isTemplateEdit = false }: CreatePlacementPageContentProps) => {
  const router = useRouter();
  const { eligibilityState } = useEligibility();
  const { isFetched, showPwRSettings } = eligibilityState;
  const { ready: isTemplateFlagReady, value: inGameTemplateFlagValue } = useFlag(
    isInGameTemplatePlacementEnabled,
  );
  const isTemplate =
    isTemplateEdit ||
    router.query[CREATE_PLACEMENT_TYPE_QUERY_PARAM] === IN_GAME_TEMPLATE_QUERY_VALUE;

  if (!router.isReady || !isFetched || (isTemplate && !isTemplateFlagReady)) {
    return <CircularProgress />;
  }

  if (!showPwRSettings || (isTemplate && !inGameTemplateFlagValue)) {
    return <PageNotFound />;
  }

  const editPlacementId = isTemplateEdit ? getEditPlacementId(router.query) : undefined;

  return (
    <CreatePlacementContent
      key={`${String(isTemplate)}-${String(editPlacementId)}`}
      isTemplate={isTemplate}
      editPlacementId={editPlacementId}
    />
  );
};

const CreatePlacementPageContent = ({ isTemplateEdit }: CreatePlacementPageContentProps) => {
  const { id: universeId } = useUniverseResource();

  return (
    <EligibilityProvider universeId={universeId}>
      <UniverseAdsSettingsProvider universeId={universeId}>
        <CreatePlacementGuard isTemplateEdit={isTemplateEdit} />
      </UniverseAdsSettingsProvider>
    </EligibilityProvider>
  );
};

export default withTranslation(CreatePlacementPageContent, [
  TranslationNamespace.ImmersiveAdsAnalytics,
  // The Studio launch and experience locked dialogs behind Open in Studio read from these.
  TranslationNamespace.Creations,
  TranslationNamespace.Controls,
]);
