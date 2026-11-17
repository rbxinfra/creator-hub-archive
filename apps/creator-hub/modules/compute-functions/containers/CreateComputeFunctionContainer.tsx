import type { FC } from 'react';
import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import ComputeFunctionEditor from '../components/ComputeFunctionEditor';
import {
  useComputeFunctionCreator,
  useComputeFunctionsQuery,
  useCreateComputeFunctionMutation,
} from '../hooks/useComputeFunctions';
import type { ComputeFunctionBundle } from '../types/ComputeFunction';
import { EmptyComputeFunctionFormValues } from '../utils/computeFunctionForm';

const TwoPaneGridClassName =
  'grid gap-large items-start [grid-template-columns:minmax(0,2fr)_minmax(280px,1fr)]';

const CreateComputeFunctionContainer: FC = () => {
  const router = useRouter();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { gameDetails } = useCurrentGame();
  const universeId = gameDetails?.id;
  const creator = useComputeFunctionCreator();
  const { mutateAsync: createComputeFunction, isPending } =
    useCreateComputeFunctionMutation(universeId);
  // Usually cached from the list page. Includes disabled functions, which keep their names.
  // Create waits for it: this is the only place names are checked for duplicates.
  const {
    data: existingFunctions,
    isPending: isListPending,
    isError: isListError,
    refetch: refetchList,
  } = useComputeFunctionsQuery(universeId, true);
  const takenNames = useMemo(
    () => existingFunctions?.map(({ name }) => name) ?? [],
    [existingFunctions],
  );

  const handleCreate = useCallback(
    async ({ name, bundle }: { name: string; bundle: ComputeFunctionBundle }) => {
      if (universeId == null || creator == null) {
        throw new Error('Universe is not loaded');
      }
      const assetId = await createComputeFunction({ name, creator, bundle });
      await router.push(dashboard.getComputeFunctionsUrl(universeId, assetId));
    },
    [createComputeFunction, creator, router, universeId],
  );

  const handleCancel = useCallback(() => {
    if (universeId != null) {
      void router.push(dashboard.getComputeFunctionsUrl(universeId));
    }
  }, [router, universeId]);

  if (universeId == null || isListPending) {
    return <PageLoading />;
  }
  if (isListError) {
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
          void refetchList();
        }}>
        {tPendingTranslation(
          'Could not load compute functions.',
          'Error shown when the list of compute functions fails to load',
          translationKey('Error.LoadFailed', TranslationNamespace.ComputeFunctions),
        )}
      </Alert>
    );
  }

  return (
    <div className={TwoPaneGridClassName}>
      <ComputeFunctionEditor
        mode='create'
        universeId={universeId}
        initialValues={EmptyComputeFunctionFormValues}
        initialCode=''
        takenNames={takenNames}
        isSubmitting={isPending}
        onSubmit={handleCreate}
        onCancel={handleCancel}
      />
    </div>
  );
};

export default withTranslation(CreateComputeFunctionContainer, [
  TranslationNamespace.ComputeFunctions,
]);
