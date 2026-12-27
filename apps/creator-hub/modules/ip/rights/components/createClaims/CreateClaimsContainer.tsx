import React, { useState, useCallback, useEffect } from 'react';
import type { ReactElement } from 'react';
import { useRouter } from 'next/router';
import { AccountStatusEnum } from '@rbx/client-rights/v1';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid, Typography, Stepper, Step, StepLabel, makeStyles } from '@rbx/ui';
import { PageLoading } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentAccountContext } from '../../../components/AccountProvider';
import useCreateClaimHandler from '../../hooks/useCreateClaimHandler';
import useReportType from '../../hooks/useReportType';
import type { ClaimRequest } from '../../types/types';
import { ACCOUNT_HREF, CLAIMS_HREF } from '../../urls';
import EuIpReportAlert from '../common/EuIpReportAlert';
import ConflictClaimSubmittedDialog from '../createRemovalRequest/ConflictClaimSubmittedDialog';
import LegalAgreementsContainer from '../createRemovalRequest/LegalAgreementsContainer';
import createClaimHandlerErrorDialog from '../error/CreateClaimHandlerErrorDialog';
import AddCreationsForm from './AddCreationsForm/AddCreationsForm';
import ReviewCreations from './ReviewCreations';

const LAST_STEP = 2;

const useStyles = makeStyles()({
  hiddenContainer: {
    display: 'none',
  },
  fullWidth: {
    width: '100%',
  },
});

/**
 * CreateClaimsContainer displays a multi step form for creating claims
 */
const CreateClaimsContainer = () => {
  const { ready, translate } = useTranslation();

  const [activeStep, setActiveStep] = useState(0);
  const [claimDescription, setClaimDescription] = useState('');
  const router = useRouter();
  const { account, user, features } = useCurrentAccountContext();
  const { isFetched: isIXPFetched, reportType, setReportType, claimType } = useReportType();
  const {
    classes: { hiddenContainer, fullWidth },
  } = useStyles();
  const [claimRequests, setClaimRequests] = useState<ClaimRequest[]>([]);
  const {
    handler,
    handlerReset,
    handlerIsSuccess,
    handlerIsPending,
    handlerIsError,
    shouldToastConflict,
    shouldEditConflictClaim,
    shouldEditBadRequestClaim,
    shouldRetryCreateClaim,
    shouldToastRateLimit,
  } = useCreateClaimHandler();
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(false);
  const [previousHandlerIsError, setPreviousHandlerIsError] = useState(handlerIsError);
  if (handlerIsError !== previousHandlerIsError) {
    setPreviousHandlerIsError(handlerIsError);
    if (handlerIsError) {
      setIsErrorDialogOpen(true);
    }
  }

  const onClickNext = useCallback(() => {
    if (activeStep < LAST_STEP) {
      window.scrollTo(0, 0);
      setActiveStep(activeStep + 1);
    }
  }, [activeStep, setActiveStep]);

  const onClickBack = useCallback(() => {
    if (activeStep > 0) {
      window.scrollTo(0, 0);
      setActiveStep(activeStep - 1);
    }
  }, [activeStep, setActiveStep]);

  const reset = useCallback(() => {
    void router.push(CLAIMS_HREF);
    handlerReset();
  }, [handlerReset, router]);

  useEffect(() => {
    if (handlerIsSuccess && !shouldToastConflict) {
      reset();
    }
  }, [handlerIsSuccess, shouldToastConflict, reset]);

  if (!account || !user || !ready || !isIXPFetched) {
    return <PageLoading />;
  }

  if (!ready || !features?.enableClaimsAndDisputes) {
    return null;
  }

  if (account && account.status && account.status !== AccountStatusEnum.Verified) {
    void router.push(ACCOUNT_HREF);
    return null;
  }

  if (handlerIsSuccess) {
    return shouldToastConflict ? (
      <ConflictClaimSubmittedDialog reset={reset} onClose={reset} />
    ) : null;
  }

  const submissionData = {
    accountId: account?.id ?? '',
    userId: user?.id ?? '',
    description: claimDescription,
    takedownRequests: claimRequests,
    claimType,
  };

  const handlerErrorDialog: ReactElement | null = createClaimHandlerErrorDialog({
    open: isErrorDialogOpen,
    reset: handlerReset,
    onClose: () => {
      setIsErrorDialogOpen(false);
      handlerReset();
    },
    isLoading: handlerIsPending,
    onSubmit: () => handler(submissionData),
    shouldEditConflictClaim,
    shouldRetryCreateClaim,
    shouldEditBadRequestClaim,
    shouldToastRateLimit,
  });

  return (
    <>
      <Grid container direction='column' spacing={1}>
        <Grid item container direction='column' spacing={2} paddingBottom='32px'>
          <Grid item>
            <Typography variant='body1' color='secondary'>
              {translate('Description.NewClaim')}
            </Typography>
          </Grid>
        </Grid>
        <Grid item className={fullWidth} paddingBottom='24px'>
          <Stepper activeStep={activeStep} orientation='horizontal'>
            <Step>
              <StepLabel>
                <Typography>{translate('Label.SelectCreationsToClaim')}</Typography>
              </StepLabel>
            </Step>
            <Step>
              <StepLabel>
                <Typography>{translate('Label.ReviewCreations')}</Typography>
              </StepLabel>
            </Step>
            <Step>
              <StepLabel>
                <Typography>{translate('Label.AddDetails')}</Typography>
              </StepLabel>
            </Step>
          </Stepper>
        </Grid>
        <Grid item className={fullWidth} paddingBottom='24px'>
          <EuIpReportAlert />
        </Grid>
        <Grid item className={activeStep === 0 ? '' : hiddenContainer}>
          <AddCreationsForm
            onNext={onClickNext}
            onBack={() => {
              void router.push(CLAIMS_HREF);
            }}
            claimRequests={claimRequests}
            setClaimRequests={setClaimRequests}
            reportType={reportType}
            setReportType={setReportType}
          />
        </Grid>
        <Grid item className={activeStep === 1 ? '' : hiddenContainer}>
          <ReviewCreations
            claimRequests={claimRequests}
            setClaimRequests={setClaimRequests}
            onClickNext={onClickNext}
            onClickBack={onClickBack}
            setActiveStep={setActiveStep}
            reportType={reportType}
          />
        </Grid>
        <Grid item className={activeStep === 2 ? '' : hiddenContainer}>
          <LegalAgreementsContainer
            key={claimType}
            requestName={claimDescription}
            setRequestName={setClaimDescription}
            onClickBack={() => {
              handlerReset();
              onClickBack();
            }}
            onClickNext={() => handler(submissionData)}
            isLoading={handlerIsPending && !isErrorDialogOpen}
            isClaimsEnabled
            claimType={claimType}
          />
        </Grid>
      </Grid>
      {handlerErrorDialog}
    </>
  );
};

export default withTranslation(CreateClaimsContainer, [TranslationNamespace.RightsPortal]);
