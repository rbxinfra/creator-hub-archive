import { type ChangeEvent, type FC, type ReactNode, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { OverflowTitle } from '@rbx/analytics-ui';
import {
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
  Snackbar,
  TextInput,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { customDashboardQueryKeys } from '../hooks/customDashboardsQueryConfig';
import { useDashboardCreateCap } from '../hooks/useDashboardCreateCap';
import { useDashboardsInfiniteListQuery } from '../hooks/useDashboardsInfiniteListQuery';
import { useReconcileCapabilitiesOnWriteError } from '../hooks/useReconcileCapabilitiesOnWriteError';
import {
  CustomDashboardCapabilitiesFromList,
  useCustomDashboardActions,
  useCustomDashboardLimits,
  useCustomDashboardService,
} from '../service/CustomDashboardServiceProvider';
import CustomDashboardsShell from '../shell/CustomDashboardsShell';
import {
  EMPTY_DASHBOARD_CONFIG,
  type ChartTileConfig,
  type CustomDashboardListItem,
} from '../types';
import { addChartTileToConfig } from '../utils/addChartTileToConfig';
import { createTileId } from '../utils/createTileId';
import LocalCopyBadge from './LocalCopyBadge';

const SnackbarDismissMs = 8_000;
const dialogContentStyle = { width: 'min(92vw, 34rem)', maxWidth: 'min(92vw, 34rem)' };
/**
 * Caps the existing-dashboard list at ~15 Medium checkbox rows before scrolling.
 * Keep the max-height class as a static string so Tailwind JIT can emit it.
 * size-600 ≈ Medium checkbox control height; gap-medium matches row spacing.
 */
const dashboardListScrollClassName =
  'flex flex-col gap-medium scroll-y max-height-[calc((var(--size-600)+var(--gap-medium))*15-var(--gap-medium))]';
const dashboardCheckboxLabelIdPrefix = 'add-to-dashboard-label-';

type AddToDashboardPickerCtaCommonProps = {
  readonly universeId: number;
  readonly capturedTile: ChartTileConfig | null;
  readonly isDisabled?: boolean;
  readonly disabledReason?: string;
  readonly onNavigateToDashboard?: (href: string) => void;
  readonly onRequestOpenChange?: (requestOpen: (() => void) | null) => void;
  readonly renderTrigger?: (props: {
    readonly isDisabled: boolean;
    readonly label: string;
    readonly onClick: () => void;
  }) => ReactNode;
};

type AddToDashboardPickerCtaProps = AddToDashboardPickerCtaCommonProps &
  (
    | {
        readonly open: boolean;
        readonly onOpenChange: (open: boolean) => void;
      }
    | {
        readonly open?: never;
        readonly onOpenChange?: never;
      }
  );

type AddedDashboardDestination = {
  readonly id: string;
  readonly name: string;
};

type AddDashboardToast = {
  readonly title: string;
  readonly href: string;
  readonly actionLabel: string;
};

type DashboardAdditionAttempt =
  | {
      readonly didSucceed: true;
      readonly destination: AddedDashboardDestination;
      readonly retry: {
        readonly selectedDashboardId: string;
      } | null;
    }
  | {
      readonly didSucceed: false;
      readonly error: unknown;
      readonly retry: {
        readonly selectedDashboardId: string;
        readonly replacementDashboardId?: string;
      } | null;
    };

function getDashboardViewHref(universeId: number, dashboardId: string): string {
  return `/dashboard/creations/experiences/${universeId}/analytics/dashboards/${dashboardId}`;
}

function getDashboardsManageHref(universeId: number): string {
  return `/dashboard/creations/experiences/${universeId}/analytics/dashboards`;
}

export const AddToDashboardPickerCtaInner: FC<AddToDashboardPickerCtaProps> = ({
  universeId,
  capturedTile,
  isDisabled = false,
  disabledReason,
  onNavigateToDashboard,
  open,
  onOpenChange,
  onRequestOpenChange,
  renderTrigger,
}) => {
  'use memo';

  const router = useRouter();
  const { tPendingTranslation, translate } = useTranslationWrapper(useTranslation());
  const service = useCustomDashboardService();
  const { canCreate, canEdit } = useCustomDashboardActions();
  const limits = useCustomDashboardLimits();
  const queryClient = useQueryClient();
  const reconcileCapabilities = useReconcileCapabilitiesOnWriteError(universeId);
  const { user } = useAuthentication();
  const [isOpenState, setIsOpenState] = useState(false);
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<readonly string[]>([]);
  const [createNewDashboard, setCreateNewDashboard] = useState(false);
  const [newDashboardName, setNewDashboardName] = useState('');
  const [isSubmittingDestinationId, setIsSubmittingDestinationId] = useState<string | null>(null);
  const [writeError, setWriteError] = useState<unknown>(null);
  const [toast, setToast] = useState<AddDashboardToast | null>(null);
  const isOpen = open ?? isOpenState;
  const setIsOpen = onOpenChange ?? setIsOpenState;
  // Cursor-paginated and gated on the dialog being open, so the picker never
  // fetches `ListDashboards` until the creator actually opens it.
  const listQuery = useDashboardsInfiniteListQuery(universeId, { enabled: isOpen });
  // The paged list above can't count the universe; the cap reads the full list.
  const createCap = useDashboardCreateCap(universeId, { enabled: isOpen });

  const addLabel = tPendingTranslation(
    'Add to dashboard',
    'Button label that opens the custom dashboards picker from Explore Mode.',
    translationKey('Action.AddToDashboard', TranslationNamespace.Analytics),
  );
  const submitAddLabel = tPendingTranslation(
    'Add',
    'Primary button label for adding the Explore Mode chart to selected dashboards.',
    translationKey('Action.ConfirmAddToDashboard', TranslationNamespace.Analytics),
  );
  const disabledLabel =
    disabledReason ??
    tPendingTranslation(
      'Pick a metric first',
      'Tooltip explaining why the add-to-dashboard picker cannot open yet.',
      translationKey('Description.AddToDashboardDisabled', TranslationNamespace.Analytics),
    );
  const dialogTitle = tPendingTranslation(
    'Add to dashboard',
    'Dialog title for choosing which custom dashboard should receive the current Explore Mode chart.',
    translationKey('Heading.AddChartToDashboard', TranslationNamespace.Analytics),
  );
  const dialogDescription = tPendingTranslation(
    'Select a dashboard to add this chart to',
    'Dialog description for the add-to-dashboard picker.',
    translationKey('Description.AddChartToDashboard', TranslationNamespace.Analytics),
  );
  const closeLabel = translate(translationKey('Action.Close', TranslationNamespace.Controls));
  const cancelLabel = translate(translationKey('Action.Cancel', TranslationNamespace.Controls));
  const newDashboardLabel = tPendingTranslation(
    'Create new dashboard',
    'Picker row label for creating a new custom dashboard with the captured chart.',
    translationKey('Action.AddToNewDashboard', TranslationNamespace.Analytics),
  );
  const newDashboardNamePlaceholder = tPendingTranslation(
    'Enter name',
    'Placeholder text for naming a new dashboard from the add-to-dashboard picker.',
    translationKey('Placeholder.NewDashboardNameFromPicker', TranslationNamespace.Analytics),
  );
  const loadingLabel = tPendingTranslation(
    'Loading dashboards...',
    'Status text while loading dashboards in the add-to-dashboard picker.',
    translationKey('Label.LoadingDashboardsForPicker', TranslationNamespace.Analytics),
  );
  const errorLabel = tPendingTranslation(
    "Couldn't load dashboards.",
    'Error text when the add-to-dashboard picker cannot load dashboards.',
    translationKey('Error.LoadDashboardsForPicker', TranslationNamespace.Analytics),
  );
  const emptyLabel = tPendingTranslation(
    'No dashboards yet.',
    'Empty state text when the picker only has the new-dashboard option.',
    translationKey('Label.NoDashboardsForPicker', TranslationNamespace.Analytics),
  );
  const addFailedLabel = tPendingTranslation(
    "Couldn't add this chart. Try again.",
    'Error text when adding an Explore Mode chart to a dashboard fails.',
    translationKey('Error.AddChartToDashboardFailed', TranslationNamespace.Analytics),
  );
  const addingLabel = tPendingTranslation(
    'Adding chart...',
    'Submit-button status while adding an Explore Mode chart to a custom dashboard.',
    translationKey('Label.AddingChartToDashboard', TranslationNamespace.Analytics),
  );
  const creatingDashboardLabel = tPendingTranslation(
    'Creating dashboard...',
    'Submit-button status while creating a custom dashboard from the add-to-dashboard picker.',
    translationKey('Label.CreatingDashboardFromPicker', TranslationNamespace.Analytics),
  );
  const openDashboardLabel = tPendingTranslation(
    'Open dashboard',
    'Snackbar action label after adding a chart to a dashboard without navigating.',
    translationKey('Action.OpenDashboardAfterAdd', TranslationNamespace.Analytics),
  );
  const openDashboardsLabel = tPendingTranslation(
    'Open dashboards',
    'Snackbar action label after adding a chart to multiple dashboards.',
    translationKey('Action.OpenDashboardsAfterAdd', TranslationNamespace.Analytics),
  );
  const dashboardLimitReachedLabel = tPendingTranslation(
    'You can create up to {limit} dashboards. Add this chart to an existing dashboard instead.',
    'Helper text under the disabled create-new-dashboard option in the add-to-dashboard picker when the experience is at its custom dashboard cap. {limit} is a locale-formatted integer.',
    translationKey(
      'Label.CustomDashboards.PickerDashboardLimitReached',
      TranslationNamespace.Analytics,
    ),
    { limit: new Intl.NumberFormat().format(createCap.limit ?? 0) },
  );
  const noDashboardEditAccessLabel = tPendingTranslation(
    "You don't have permission to change custom dashboards for this experience.",
    'Write-failure notice shown on the manage page when the current user lacks permission for custom dashboard mutations.',
    translationKey('Message.CustomDashboards.PermissionDenied', TranslationNamespace.Analytics),
  );

  const dashboards =
    listQuery.localItems.length > 0
      ? [...listQuery.localItems, ...listQuery.serverItems]
      : listQuery.serverItems;
  // `canEdit` is the server's answer on the API backend. In hybrid mode it
  // covers browser-local copies; a server row is still selectable because
  // adding to it forks a local copy first and adds there.
  const canEditDashboard = (dashboard: CustomDashboardListItem): boolean =>
    canEdit && (dashboard.hybridOrigin !== 'server' || !!service.forkApiDashboardToLocal);
  // Opening does not wait on capabilities; the dialog gates submitting on them.
  const canOpen = !!capturedTile && !!user && !isDisabled;
  const canSubmit = canOpen && (canCreate || canEdit);
  const canCreateDestination = canOpen && canCreate && !createCap.isPending && !createCap.isAtCap;
  const trimmedNewDashboardName = newDashboardName.trim();
  const willCreateNewDashboard = createNewDashboard || trimmedNewDashboardName.length > 0;
  const editableSelectedDashboardIds = selectedDashboardIds.filter((dashboardId) =>
    dashboards.some((dashboard) => dashboard.id === dashboardId && canEditDashboard(dashboard)),
  );
  const hasSelection = editableSelectedDashboardIds.length > 0 || willCreateNewDashboard;
  const isSubmitting = isSubmittingDestinationId !== null;
  // Adding to an existing dashboard is an edit; a new destination is a create.
  // The server can deny either independently.
  const canAddSelection =
    canSubmit &&
    hasSelection &&
    !isSubmitting &&
    (willCreateNewDashboard ? canCreateDestination : canEdit);

  const getAddedToastTitle = (destinations: readonly AddedDashboardDestination[]): string => {
    if (destinations.length === 1 && destinations[0]) {
      return tPendingTranslation(
        'Added to {dashboardName}.',
        'Snackbar confirmation after adding an Explore Mode chart to a custom dashboard.',
        translationKey('Label.AddedChartToDashboard', TranslationNamespace.Analytics),
        { dashboardName: destinations[0].name },
      );
    }

    return tPendingTranslation(
      'Added to {count} dashboards.',
      'Snackbar confirmation after adding an Explore Mode chart to multiple custom dashboards.',
      translationKey('Label.AddedChartToMultipleDashboards', TranslationNamespace.Analytics),
      { count: String(destinations.length) },
    );
  };

  const addToSelectedDashboards = async (): Promise<void> => {
    if (!capturedTile || !user) {
      return;
    }

    const selectedDashboards = dashboards.filter(
      (dashboard) =>
        editableSelectedDashboardIds.includes(dashboard.id) && canEditDashboard(dashboard),
    );
    if (selectedDashboards.length === 0 && !willCreateNewDashboard) {
      return;
    }

    setIsSubmittingDestinationId('submit');
    setWriteError(null);
    try {
      const existingDashboardAdditions: readonly Promise<DashboardAdditionAttempt>[] =
        selectedDashboards.map(async (dashboard): Promise<DashboardAdditionAttempt> => {
          let destination: AddedDashboardDestination = dashboard;
          try {
            destination =
              dashboard.hybridOrigin === 'server' && service.forkApiDashboardToLocal
                ? await service.forkApiDashboardToLocal(universeId, dashboard.id, {
                    createdByUserId: user.id,
                    createdByUsername: user.name,
                  })
                : dashboard;
            await service.addChartTile(
              universeId,
              destination.id,
              { tile: capturedTile, limits },
              { actor: { userId: user.id, username: user.name } },
            );
            return { didSucceed: true, destination, retry: { selectedDashboardId: dashboard.id } };
          } catch (error) {
            return {
              didSucceed: false,
              error,
              retry: {
                selectedDashboardId: dashboard.id,
                replacementDashboardId:
                  destination.id !== dashboard.id ? destination.id : undefined,
              },
            };
          }
        });

      const createdDashboard: Promise<DashboardAdditionAttempt> | null = willCreateNewDashboard
        ? (async (): Promise<DashboardAdditionAttempt> => {
            try {
              const dashboardName =
                newDashboardName.trim() || (await service.suggestDefaultName(universeId));
              const { config } = addChartTileToConfig({
                config: EMPTY_DASHBOARD_CONFIG,
                tile: capturedTile,
                nextTileId: createTileId(),
                limits,
              });
              const destination = await service.create({
                universeId,
                name: dashboardName,
                createdByUserId: user.id,
                createdByUsername: user.name,
                config,
              });
              return { didSucceed: true, destination, retry: null };
            } catch (error) {
              return { didSucceed: false, error, retry: null };
            }
          })()
        : null;

      const additions = await Promise.all([
        ...existingDashboardAdditions,
        ...(createdDashboard ? [createdDashboard] : []),
      ]);
      const addedDashboards = additions.flatMap((addition) =>
        addition.didSucceed ? [addition.destination] : [],
      );
      const failedAddition = additions.find((addition) => !addition.didSucceed);

      void queryClient.invalidateQueries({ queryKey: customDashboardQueryKeys.list(universeId) });
      if (failedAddition && !failedAddition.didSucceed) {
        const retryDashboardIds = additions.flatMap((addition) => {
          if (addition.didSucceed || !addition.retry) {
            return [];
          }
          return [addition.retry.replacementDashboardId ?? addition.retry.selectedDashboardId];
        });
        const createdDashboardAddition = additions.find((addition) => addition.retry === null);
        setSelectedDashboardIds(retryDashboardIds);
        if (createdDashboardAddition?.didSucceed) {
          setCreateNewDashboard(false);
          setNewDashboardName('');
        }
        reconcileCapabilities(failedAddition.error);
        setWriteError(failedAddition.error);
        return;
      }

      if (addedDashboards.length === 0) {
        return;
      }

      setIsOpen(false);
      setToast({
        title: getAddedToastTitle(addedDashboards),
        href:
          addedDashboards.length === 1 && addedDashboards[0]
            ? getDashboardViewHref(universeId, addedDashboards[0].id)
            : getDashboardsManageHref(universeId),
        actionLabel: addedDashboards.length === 1 ? openDashboardLabel : openDashboardsLabel,
      });
    } catch (error) {
      reconcileCapabilities(error);
      setWriteError(error);
    } finally {
      setIsSubmittingDestinationId(null);
    }
  };

  const handleButtonClick = useCallback((): void => {
    if (!canOpen) {
      return;
    }
    setSelectedDashboardIds([]);
    setCreateNewDashboard(false);
    setNewDashboardName('');
    setWriteError(null);
    setIsOpen(true);
  }, [canOpen, setIsOpen]);

  useEffect(() => {
    onRequestOpenChange?.(handleButtonClick);
    return () => onRequestOpenChange?.(null);
  }, [handleButtonClick, onRequestOpenChange]);

  const toggleDashboardSelection = (dashboardId: string, isChecked: boolean): void => {
    setSelectedDashboardIds((currentIds) =>
      isChecked
        ? Array.from(new Set([...currentIds, dashboardId]))
        : currentIds.filter((id) => id !== dashboardId),
    );
  };

  const handleCreateNewDashboardChange = useCallback((nextChecked: boolean | 'indeterminate') => {
    const checked = nextChecked === true;
    setCreateNewDashboard(checked);
    if (!checked) {
      setNewDashboardName('');
    }
  }, []);

  const handleNewDashboardNameChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setNewDashboardName(event.target.value);
  }, []);

  const handleCancelClick = useCallback(() => {
    setIsOpen(false);
  }, [setIsOpen]);

  const handleToastClose = useCallback(() => {
    setToast(null);
  }, []);

  const handleToastAction = useCallback(() => {
    if (toast) {
      if (onNavigateToDashboard) {
        onNavigateToDashboard(toast.href);
      } else {
        void router.push(toast.href);
      }
    }
  }, [onNavigateToDashboard, router, toast]);

  const button = (
    <Button
      type='button'
      variant='Standard'
      size='Medium'
      isDisabled={!canOpen}
      onClick={handleButtonClick}>
      {addLabel}
    </Button>
  );
  const trigger = renderTrigger
    ? renderTrigger({ isDisabled: !canOpen, label: addLabel, onClick: handleButtonClick })
    : button;

  return (
    <>
      {renderTrigger ? (
        trigger
      ) : !canOpen ? (
        <Tooltip title={disabledLabel} position='top-center'>
          <TooltipTrigger asChild>
            <span>{trigger}</span>
          </TooltipTrigger>
        </Tooltip>
      ) : (
        trigger
      )}
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        size='Medium'
        isModal
        hasCloseAffordance
        closeLabel={closeLabel}
        hasDescription>
        <DialogContent style={dialogContentStyle}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void addToSelectedDashboards();
            }}>
            <DialogBody className='flex flex-col gap-large'>
              <div className='flex flex-col gap-xsmall'>
                <DialogTitle className='text-heading-medium content-emphasis margin-none'>
                  {dialogTitle}
                </DialogTitle>
                <p className='text-body-medium content-default margin-none'>{dialogDescription}</p>
              </div>
              {listQuery.isLoading ? <output>{loadingLabel}</output> : null}
              {listQuery.isError ? (
                <p className='text-body-medium content-muted margin-none' role='alert'>
                  {errorLabel}
                </p>
              ) : null}
              {writeError ? (
                <p className='text-body-medium content-muted margin-none' role='alert'>
                  {addFailedLabel}
                </p>
              ) : null}
              {!listQuery.isLoading && !listQuery.isError && dashboards.length === 0 ? (
                <p className='text-body-small content-muted margin-none'>{emptyLabel}</p>
              ) : null}
              <div className='flex flex-col gap-medium'>
                {dashboards.length > 0 ? (
                  <div className={dashboardListScrollClassName}>
                    {dashboards.map((dashboard) => {
                      const hasEditAccess = canEditDashboard(dashboard);
                      const dashboardCheckboxLabelId = `${dashboardCheckboxLabelIdPrefix}${dashboard.id}`;
                      const isDashboardSelectable = canSubmit && !isSubmitting && hasEditAccess;
                      const checkbox = (
                        <label
                          className='flex items-start gap-medium min-width-0 grow-1'
                          htmlFor={dashboardCheckboxLabelId}>
                          <Checkbox
                            id={dashboardCheckboxLabelId}
                            size='Medium'
                            placement='Start'
                            className='shrink-0'
                            aria-labelledby={dashboardCheckboxLabelId}
                            isChecked={editableSelectedDashboardIds.includes(dashboard.id)}
                            isDisabled={!isDashboardSelectable}
                            onCheckedChange={(nextChecked) => {
                              toggleDashboardSelection(dashboard.id, nextChecked === true);
                            }}
                          />
                          <span
                            id={dashboardCheckboxLabelId}
                            className='grow-1 min-width-0 padding-top-xxsmall cursor-pointer'>
                            <OverflowTitle text={dashboard.name} className='text-body-medium' />
                          </span>
                        </label>
                      );

                      return (
                        <div key={dashboard.id} className='flex items-center gap-small min-width-0'>
                          {hasEditAccess ? (
                            checkbox
                          ) : (
                            <Tooltip title={noDashboardEditAccessLabel} position='top-center'>
                              <TooltipTrigger asChild>
                                <div className='inline-flex'>{checkbox}</div>
                              </TooltipTrigger>
                            </Tooltip>
                          )}
                          {dashboard.hybridOrigin === 'localCopy' ? <LocalCopyBadge /> : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {listQuery.hasNextPage ? (
                  <Button
                    type='button'
                    variant='Standard'
                    size='Medium'
                    className='self-start'
                    isLoading={listQuery.isFetchingNextPage}
                    isDisabled={listQuery.isFetchingNextPage}
                    onClick={listQuery.fetchNextPage}>
                    {translate(translationKey('Action.More', TranslationNamespace.Controls))}
                  </Button>
                ) : null}
                <div className='flex flex-col gap-small shrink-0'>
                  <Checkbox
                    size='Medium'
                    placement='Start'
                    label={newDashboardLabel}
                    isChecked={willCreateNewDashboard}
                    isDisabled={!canCreateDestination || isSubmitting}
                    onCheckedChange={handleCreateNewDashboardChange}
                  />
                  {/* A Medium Checkbox is `size-600` plus its `gap-medium` label offset. */}
                  <div
                    className='padding-left-[calc(var(--size-600)+var(--gap-medium))]'
                    data-testid='new-dashboard-name-input'>
                    <TextInput
                      size='Medium'
                      placeholder={newDashboardNamePlaceholder}
                      isDisabled={!canCreateDestination || isSubmitting}
                      value={newDashboardName}
                      onChange={handleNewDashboardNameChange}
                    />
                  </div>
                  {createCap.isAtCap && canCreate ? (
                    <p className='text-body-small content-muted margin-none padding-left-[calc(var(--size-600)+var(--gap-medium))]'>
                      {dashboardLimitReachedLabel}
                    </p>
                  ) : null}
                </div>
              </div>
            </DialogBody>
            <Divider variant='Standard' />
            <DialogFooter className='flex gap-small padding-top-large'>
              <Button
                type='submit'
                variant='Emphasis'
                size='Medium'
                className='fill basis-0'
                isLoading={isSubmitting}
                isDisabled={!canAddSelection}>
                {isSubmitting
                  ? willCreateNewDashboard
                    ? creatingDashboardLabel
                    : addingLabel
                  : submitAddLabel}
              </Button>
              <Button
                type='button'
                variant='Standard'
                size='Medium'
                className='fill basis-0'
                isDisabled={isSubmitting}
                onClick={handleCancelClick}>
                {cancelLabel}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {toast && typeof document !== 'undefined'
        ? createPortal(
            <Snackbar
              title={toast.title}
              actionLabel={toast.actionLabel}
              onAction={handleToastAction}
              closeIconAriaLabel={closeLabel}
              shouldAutoDismiss
              autoDismissDurationMs={SnackbarDismissMs}
              onClose={handleToastClose}
            />,
            document.body,
          )
        : null}
    </>
  );
};

// The picker is mounted, closed, beside every chart that offers it. Its list
// query supplies capabilities when the dialog opens, so mounting costs nothing.
const AddToDashboardPickerCta: FC<AddToDashboardPickerCtaProps> = (props) => {
  'use memo';

  return (
    <CustomDashboardsShell universeId={props.universeId}>
      <CustomDashboardCapabilitiesFromList>
        <AddToDashboardPickerCtaInner {...props} />
      </CustomDashboardCapabilitiesFromList>
    </CustomDashboardsShell>
  );
};

export default AddToDashboardPickerCta;
