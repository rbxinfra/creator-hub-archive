import { useCallback, useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { SearchCreatorType } from '@rbx/client-universes-api/v1';
import { useTranslation } from '@rbx/intl';
import { Grid, Typography, useMediaQuery } from '@rbx/ui';
import { useAuthentication } from '@modules/authentication/providers';
import cloudAuthClient from '@modules/clients/cloudAuthentication';
import { EmptyGrid } from '@modules/miscellaneous/components';
import { useCurrentGroup, useGroups } from '@modules/providers/groups/GroupsProvider';
import CredentialsTable from '../components/v1/CredentialsTable';
import PrefillGate from '../components/v1/PrefillGate';
import PrefillNotice from '../components/v1/PrefillNotice';
import FormMode from '../enums/FormMode';
import type { PrefillSource } from '../hooks/usePrefillLinkSource';
import { cleanPrefillUrl, noPrefillSource } from '../hooks/usePrefillLinkSource';
import type FormModeState from '../interfaces/FormModeState';
import ScopesProvider from '../providers/ScopesProvider';
import type { PrefillPlan, PrefillSkipped } from '../utils/prefillLink';
import { isPrefillPlanEmpty } from '../utils/prefillLink';
import ApiKeyFormContainer from './ApiKeyFormContainer';
import useApiKeysContainerStyles from './ApiKeysContainer.styles';

interface ApiKeysContainerProps {
  formModeState: FormModeState;
  setFormModeState: (mode: FormModeState) => void;
  /** A setup link that has not been used yet on this page visit. */
  prefillSource?: PrefillSource;
  /** Marks the setup link used, so it does not apply again when this tab remounts. */
  onPrefillConsumed?: () => void;
}

const ApiKeysContainer = ({
  formModeState,
  setFormModeState,
  prefillSource = noPrefillSource,
  onPrefillConsumed,
}: ApiKeysContainerProps) => {
  const {
    classes: { section, credentialsTable, container },
  } = useApiKeysContainerStyles();

  // checks to see if the current creator is authorized to see API keys for a group
  const [canUserSeeGroupApiKeys, setCanUserSeeGroupApiKeys] = useState<boolean>(false);
  const isFormActive: boolean = formModeState.mode !== FormMode.Inactive;
  // A form opened from a setup link keeps its personal owner and catalog until it closes, even if the workspace changes
  const isPrefillForm = formModeState.mode === FormMode.Create && !!formModeState.prefill;
  const [allSkipped, setAllSkipped] = useState<PrefillSkipped[]>();
  const hasSwitchedToPersonal = useRef(false);

  const isCompactView = useMediaQuery((theme) => theme.breakpoints.down('Medium'));
  const currentGroup = useCurrentGroup();
  const { setCurrentGroup } = useGroups();
  const { user } = useAuthentication();
  const { translate } = useTranslation();
  const router = useRouter();
  const isPrefillReady = prefillSource.status === 'ready';

  useEffect(() => {
    let didCancel = false;
    const canUseGroupApiKeys = async () => {
      const response = await cloudAuthClient.canUseApiKeys(currentGroup?.id);
      // Ignore if we started fetching something else
      if (!didCancel) {
        setCanUserSeeGroupApiKeys(response.canUseApiKeys ?? false);
      }
    };
    void canUseGroupApiKeys();
    return () => {
      didCancel = true;
    }; // Remember if we start fetching something else;
  }, [currentGroup]);

  useEffect(() => {
    // Setup links create personal keys, so switch the workspace once, as the Create button does. Unconditional
    // because the selected group can appear after the group list loads.
    if (isPrefillReady && !hasSwitchedToPersonal.current) {
      hasSwitchedToPersonal.current = true;
      setCurrentGroup(null);
    }
  }, [isPrefillReady, setCurrentGroup]);

  const onFormModeStateChange = useCallback(
    (state: FormModeState) => {
      // A form opened by hand replaces a setup link that has not opened yet
      if (prefillSource.status !== 'none' && prefillSource.status !== 'notice' && !state.prefill) {
        onPrefillConsumed?.();
      }
      setFormModeState(state);
    },
    [onPrefillConsumed, prefillSource.status, setFormModeState],
  );

  const onHideFormHandler = useCallback(() => {
    if (isPrefillForm) {
      void cleanPrefillUrl(router);
    }
    setFormModeState({ mode: FormMode.Inactive });
  }, [isPrefillForm, router, setFormModeState]);

  const onPrefillPlan = useCallback(
    (plan: PrefillPlan) => {
      onPrefillConsumed?.();
      if (isPrefillPlanEmpty(plan)) {
        setAllSkipped(plan.skipped);
        void cleanPrefillUrl(router);
        return;
      }
      setFormModeState({
        mode: FormMode.Create,
        creatorType: SearchCreatorType.User,
        creatorTargetId: user?.id,
        prefill: plan,
      });
    },
    [onPrefillConsumed, router, setFormModeState, user?.id],
  );

  const onPrefillCreated = useCallback(() => {
    void cleanPrefillUrl(router);
  }, [router]);

  const onPrefillEmpty = useCallback(
    (plan: PrefillPlan) => {
      setAllSkipped(plan.skipped);
      void cleanPrefillUrl(router);
      setFormModeState({ mode: FormMode.Inactive });
    },
    [router, setFormModeState],
  );

  // If a group was selected, but the user is not a group owner, ui should be disabled
  if (
    !isPrefillForm &&
    currentGroup !== null &&
    currentGroup !== undefined &&
    !canUserSeeGroupApiKeys
  ) {
    return (
      <EmptyGrid>
        <Typography>{translate('Label.InvalidGroupPermissions')}</Typography>
      </EmptyGrid>
    );
  }

  const table = (
    <CredentialsTable
      className={credentialsTable}
      groupId={currentGroup?.id}
      onShowForm={onFormModeStateChange}
    />
  );

  let prefillNotice;
  if (prefillSource.status === 'notice') {
    prefillNotice = <PrefillNotice kind={prefillSource.notice} />;
  } else if (allSkipped) {
    prefillNotice = <PrefillNotice kind='allSkipped' skipped={allSkipped} />;
  }

  return (
    <ScopesProvider groupId={isPrefillForm ? undefined : currentGroup?.id}>
      <Grid className={container} container>
        {!isFormActive ? (
          <>
            {prefillNotice && (
              <Grid item XSmall={12}>
                {prefillNotice}
              </Grid>
            )}
            {prefillSource.status === 'ready' ? (
              <PrefillGate
                entries={prefillSource.entries}
                skipped={prefillSource.skipped}
                onPlan={onPrefillPlan}>
                {table}
              </PrefillGate>
            ) : (
              table
            )}
          </>
        ) : (
          <ApiKeyFormContainer
            formMode={formModeState}
            creatorType={
              !isPrefillForm && currentGroup?.id ? SearchCreatorType.Group : SearchCreatorType.User
            }
            creatorTargetId={isPrefillForm ? user?.id : currentGroup?.id || user?.id}
            className={section}
            compact={isCompactView}
            onHideForm={onHideFormHandler}
            onPrefillCreated={onPrefillCreated}
            onPrefillEmpty={onPrefillEmpty}
          />
        )}
      </Grid>
    </ScopesProvider>
  );
};

export default ApiKeysContainer;
