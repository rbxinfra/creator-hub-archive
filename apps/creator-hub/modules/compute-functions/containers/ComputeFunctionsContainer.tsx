import type { FC } from 'react';
import { useCallback, useState } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import { Alert, Button } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import DiscardChangesDialog from '@modules/miscellaneous/discard-dialog/DiscardChangesDialog';
import { useDiscardChangesPrompt } from '@modules/miscellaneous/discard-dialog/useDiscardChangesPrompt';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import ComputeFunctionEditor from '../components/ComputeFunctionEditor';
import ComputeFunctionList from '../components/ComputeFunctionList';
import ComputeFunctionsEmptyState from '../components/ComputeFunctionsEmptyState';
import { SelectedFunctionQueryParam } from '../constants/computeFunctionConstants';
import {
  useComputeFunctionsQuery,
  useUpdateComputeFunctionMutation,
} from '../hooks/useComputeFunctions';
import type { ComputeFunctionBundle } from '../types/ComputeFunction';
import { configToFormValues } from '../utils/computeFunctionForm';

const ThreePaneGridClassName =
  'grid gap-large items-start [grid-template-columns:minmax(200px,1fr)_minmax(0,2.5fr)_minmax(280px,1.25fr)]';

const ComputeFunctionsContainer: FC = () => {
  const router = useRouter();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id;
  const {
    data: allComputeFunctions,
    isPending,
    isError,
    refetch,
  } = useComputeFunctionsQuery(universeId, true);
  const { mutateAsync: updateComputeFunction, isPending: isSaving } =
    useUpdateComputeFunctionMutation(universeId);

  const computeFunctions = allComputeFunctions ?? [];
  const [isEditorDirty, setIsEditorDirty] = useState(false);
  // Bumped after each save so the editor remounts with the saved code even when the new version
  // is unknown. Server fields like `updated` stay out of the editor key, so a refetch of the same
  // version doesn't remount the editor and drop edits made after the save.
  const [saveCount, setSaveCount] = useState(0);
  // Asset the user tried to switch to while the editor had unsaved edits.
  const [pendingSelectAssetId, setPendingSelectAssetId] = useState<number | null>(null);
  // Guards links that leave the page, such as Create and View Logs.
  const {
    bypass: bypassDiscardPrompt,
    isOpen: isRouteDiscardDialogOpen,
    confirm: confirmRouteDiscard,
    dismiss: dismissRouteDiscard,
  } = useDiscardChangesPrompt(isEditorDirty);

  const queryAssetId = Number(router.query[SelectedFunctionQueryParam]);
  const selected =
    computeFunctions.find(({ assetId }) => assetId === queryAssetId) ?? computeFunctions[0];

  const replaceSelection = useCallback(
    (assetId: number) => {
      void router.replace(
        {
          pathname: router.pathname,
          query: { ...router.query, [SelectedFunctionQueryParam]: assetId },
        },
        undefined,
        { shallow: true },
      );
    },
    [router],
  );

  const handleSelect = useCallback(
    (assetId: number) => {
      if (assetId === selected?.assetId) {
        return;
      }
      if (isEditorDirty) {
        setPendingSelectAssetId(assetId);
        return;
      }
      replaceSelection(assetId);
    },
    [isEditorDirty, replaceSelection, selected?.assetId],
  );

  const confirmSelectDiscard = useCallback(() => {
    if (pendingSelectAssetId == null) {
      return;
    }
    // The user already confirmed, so the route guard should not prompt again.
    bypassDiscardPrompt();
    replaceSelection(pendingSelectAssetId);
  }, [bypassDiscardPrompt, pendingSelectAssetId, replaceSelection]);

  const dismissSelectDiscard = useCallback(() => {
    setPendingSelectAssetId(null);
  }, []);

  const handleSave = useCallback(
    async ({ bundle }: { bundle: ComputeFunctionBundle }) => {
      if (!selected) {
        return;
      }
      await updateComputeFunction({ assetId: selected.assetId, bundle });
      setSaveCount((count) => count + 1);
    },
    [selected, updateComputeFunction],
  );

  if (universeId == null) {
    return <PageLoading />;
  }

  const renderContent = () => {
    if (isPending) {
      return <PageLoading />;
    }
    if (isError) {
      return (
        <Alert
          variant='Feedback'
          severity='Error'
          hasCloseAffordance={false}
          primaryActionLabel={tPendingTranslation(
            'Retry',
            'Button that retries loading the list of compute functions',
            translationKey('Action.Retry', TranslationNamespace.ComputeFunctions),
          )}
          onPrimaryAction={() => {
            void refetch();
          }}>
          {tPendingTranslation(
            'Could not load compute functions.',
            'Error shown when the list of compute functions fails to load',
            translationKey('Error.LoadFailed', TranslationNamespace.ComputeFunctions),
          )}
        </Alert>
      );
    }
    if (!selected) {
      return <ComputeFunctionsEmptyState />;
    }
    return (
      <div className={ThreePaneGridClassName}>
        <ComputeFunctionList
          computeFunctions={computeFunctions}
          selectedAssetId={selected.assetId}
          onSelect={handleSelect}
        />
        <ComputeFunctionEditor
          // Remount on selection, version or save so the editor picks up new initial values.
          key={`${selected.assetId}:${selected.version ?? ''}:${saveCount}`}
          mode='edit'
          universeId={universeId}
          assetId={selected.assetId}
          version={selected.version}
          initialValues={configToFormValues(selected.name, selected.bundle.config)}
          initialCode={selected.bundle.code}
          modules={selected.bundle.modules}
          isSubmitting={isSaving}
          onSubmit={handleSave}
          onDirtyChange={setIsEditorDirty}
        />
      </div>
    );
  };

  return (
    <div className='flex flex-col gap-large'>
      <div className='flex gap-small'>
        <Button asChild variant='Emphasis' size='Medium' icon='icon-regular-plus-large'>
          <NextLink href={dashboard.getCreateComputeFunctionUrl(universeId)}>
            {tPendingTranslation(
              'Create Compute Function',
              'Button that opens the page for creating a new compute function',
              translationKey('Action.CreateComputeFunction', TranslationNamespace.ComputeFunctions),
            )}
          </NextLink>
        </Button>
        {selected && !isPending && !isError && (
          <Button asChild variant='Standard' size='Medium'>
            <NextLink
              href={dashboard.getComputeFunctionInvocationsUrl(universeId, selected.assetId)}>
              {tPendingTranslation(
                'View Logs',
                'Button that opens the invocations and logs of the selected compute function',
                translationKey('Action.ViewLogs', TranslationNamespace.ComputeFunctions),
              )}
            </NextLink>
          </Button>
        )}
      </div>
      {renderContent()}
      <DiscardChangesDialog
        open={pendingSelectAssetId != null}
        onConfirm={confirmSelectDiscard}
        onClose={dismissSelectDiscard}
      />
      <DiscardChangesDialog
        open={isRouteDiscardDialogOpen}
        onConfirm={confirmRouteDiscard}
        onClose={dismissRouteDiscard}
      />
    </div>
  );
};

export default withTranslation(ComputeFunctionsContainer, [TranslationNamespace.ComputeFunctions]);
