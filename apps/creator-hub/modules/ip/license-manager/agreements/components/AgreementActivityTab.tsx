import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AgreementActivityResponse } from '@rbx/client-content-licensing-api/v1';
import { AgreementTransition } from '@rbx/client-content-licensing-api/v1';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import {
  Button,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  makeStyles,
  Typography,
  Grid,
  CircularProgress,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import contentLicensingClient from '@modules/clients/contentLicensing';
import type { CreatorType } from '@modules/miscellaneous/common';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ReportIpMessageMenu from '../../../components/ReportIpMessageMenu';
import { getCreatorDisplayName } from '../../utils/creatorName';
import useRegisteredRevenueTargetActivityDetails, {
  getRegisteredRevenueTargetReferenceKey,
} from '../hooks/useRegisteredRevenueTargetActivityDetails';
import {
  filterCreatorContentLicensingAgreementActivity,
  filterIphContentLicensingAgreementActivity,
  getLabelFromContentLicensingActivity,
  getNotesBodyFromAgreementActivity,
  getNotesLabelFromAgreementActivity,
  getSpecificActivityExpireDate,
  isContentApprovalActivity,
  parseRegisteredRevenueTargetNotes,
  shouldShowAgreementActivityNotesSection,
} from '../utils/agreementActivity';
import formatDate from '../utils/formatDate';

const ACTIVITY_PAGE_SIZE = 50;

const useStyles = makeStyles()((theme) => ({
  whiteDot: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    background:
      theme.palette.mode === 'light' ? theme.palette.common.black : theme.palette.common.white,
    marginLeft: 3,
  },
  loadMoreContainer: {
    textAlign: 'center',
    padding: '0 16px 16px',
  },
  activityStepper: {
    marginBottom: 0,
    paddingBottom: 0,
    '& .MuiStep-root:last-of-type': {
      paddingBottom: 0,
    },
    '& .MuiStep-root:last-of-type .MuiStepContent-root': {
      marginBottom: 0,
      paddingBottom: 0,
    },
  },
}));

const shouldShowReportMenu = (activityTransition: AgreementTransition, isCreator: boolean) => {
  if (isCreator) {
    return (
      activityTransition === AgreementTransition.RejectApplication ||
      activityTransition === AgreementTransition.InitiateChangeRequest
    );
  }
  return activityTransition === AgreementTransition.Apply;
};

const StepIcon = () => {
  const { classes } = useStyles();
  return <span className={classes.whiteDot} />;
};

const getActivityStepKey = (activity: AgreementActivityResponse) =>
  [
    activity.id,
    activity.agreementId,
    activity.transition,
    activity.startStatus,
    activity.endStatus,
    activity.createdAt?.toString(),
  ]
    .filter(Boolean)
    .join('-');

interface AgreementActivityTabProps {
  accountId?: string;
  agreementId?: string;
  activityLog?: AgreementActivityResponse[];
  creatorName?: string;
  creatorType?: CreatorType;
  listingName?: string;
  isCreator?: boolean;
}

interface AgreementActivityStepperProps {
  activityLog: AgreementActivityResponse[];
  creatorName?: string;
  creatorType?: CreatorType;
  listingName?: string;
  isCreator: boolean;
  nextPageToken?: string;
  isLoadingMoreActivities: boolean;
  onLoadMore?: () => void;
}

const AgreementActivityStepper: FunctionComponent<AgreementActivityStepperProps> = ({
  activityLog,
  creatorName,
  creatorType,
  listingName,
  isCreator,
  nextPageToken,
  isLoadingMoreActivities,
  onLoadMore,
}) => {
  const { classes } = useStyles();
  const { locale } = useLocalization();
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const registeredRevenueTargetDetails = useRegisteredRevenueTargetActivityDetails(activityLog);
  const registeredRevenueTargetLabels = {
    'Label.ActivityAvatarItemRegistered': tPendingTranslation(
      'Avatar item was published',
      'Agreement activity heading shown when an avatar item is registered to an active license agreement',
      translationKey('Label.ActivityAvatarItemRegistered', TranslationNamespace.AgreementsManager),
    ),
    'Label.ActivityBundleRegistered': tPendingTranslation(
      'Bundle was published',
      'Agreement activity heading shown when an avatar bundle is registered to an active license agreement',
      translationKey('Label.ActivityBundleRegistered', TranslationNamespace.AgreementsManager),
    ),
    'Label.ActivityDeveloperProductRegistered': tPendingTranslation(
      'Developer product was created',
      'Agreement activity heading shown when a developer product is registered to an active license agreement',
      translationKey(
        'Label.ActivityDeveloperProductRegistered',
        TranslationNamespace.AgreementsManager,
      ),
    ),
    'Label.ActivityGamePassRegistered': tPendingTranslation(
      'Game pass was created',
      'Agreement activity heading shown when a game pass is registered to an active license agreement',
      translationKey('Label.ActivityGamePassRegistered', TranslationNamespace.AgreementsManager),
    ),
    'Label.ActivityCreationRegistered': tPendingTranslation(
      'Creation was published',
      'Fallback agreement activity heading shown when a registered creation cannot be identified',
      translationKey('Label.ActivityCreationRegistered', TranslationNamespace.AgreementsManager),
    ),
  };
  const creationNameLabel = tPendingTranslation(
    'Creation name',
    'Label shown above the name of a creation registered to a license agreement',
    translationKey('Label.CreationName', TranslationNamespace.AgreementsManager),
  );
  const getContentApprovalLabel = (statusKey: string) => {
    const status =
      statusKey === 'Label.ContentApprovalSubmittedStatus'
        ? tPendingTranslation(
            'Submitted',
            'Status of an item submitted for IP holder approval, not a submission date',
            translationKey(
              'Label.ContentApprovalSubmittedStatus',
              TranslationNamespace.AgreementsManager,
            ),
            undefined,
            { fallbackToEnglishWhenMissing: true },
          )
        : translate(statusKey);
    return tPendingTranslation(
      'Approval status: {status}',
      'Agreement activity heading. {status} is the localized item status: Submitted, Approved, Rejected or Cancelled.',
      translationKey('Label.ActivityContentApprovalStatus', TranslationNamespace.AgreementsManager),
      { status },
      { fallbackToEnglishWhenMissing: true },
    );
  };
  const getRegisteredRevenueTargetLabel = (labelKey: string) => {
    switch (labelKey) {
      case 'Label.ActivityAvatarItemRegistered':
      case 'Label.ActivityBundleRegistered':
      case 'Label.ActivityDeveloperProductRegistered':
      case 'Label.ActivityGamePassRegistered':
        return registeredRevenueTargetLabels[labelKey];
      default:
        return registeredRevenueTargetLabels['Label.ActivityCreationRegistered'];
    }
  };

  return (
    <>
      <Stepper orientation='vertical' activeStep={-1} className={classes.activityStepper}>
        {activityLog.map((activity) => {
          const registeredRevenueTargetReference =
            activity.transition === AgreementTransition.RegisterRevenueTarget
              ? parseRegisteredRevenueTargetNotes(activity.notes)
              : undefined;
          const resolvedRegisteredRevenueTarget = registeredRevenueTargetReference
            ? registeredRevenueTargetDetails[
                getRegisteredRevenueTargetReferenceKey(registeredRevenueTargetReference)
              ]
            : undefined;
          const activityLabelKey = getLabelFromContentLicensingActivity(
            activity,
            resolvedRegisteredRevenueTarget?.displayType,
          );
          const isRegisteredRevenueTarget =
            activity.transition === AgreementTransition.RegisterRevenueTarget;
          const activityTranslationArgs = {
            creator: creatorName
              ? getCreatorDisplayName(creatorType, creatorName)
              : translate('Label.Creator'),
            ipListing: listingName ?? translate('Label.IpHolder'),
            date: formatDate(getSpecificActivityExpireDate(activity), locale ?? Locale.English),
          };
          const activityLabel = isRegisteredRevenueTarget
            ? getRegisteredRevenueTargetLabel(activityLabelKey)
            : activityLabelKey === 'Label.ActivityIphRejectedDispute'
              ? tPendingTranslation(
                  'Dispute not accepted by {ipListing}',
                  'Agreement activity label shown when a rights holder did not accept a creator dispute.',
                  translationKey(
                    'Label.ActivityIphRejectedDispute',
                    TranslationNamespace.AgreementsManager,
                  ),
                  activityTranslationArgs,
                )
              : activityLabelKey === 'Label.ActivityIphRejectedRequest'
                ? tPendingTranslation(
                    'License request was not accepted by {ipListing}',
                    'Agreement activity label shown when a rights holder did not accept a creator license request.',
                    translationKey(
                      'Label.ActivityIphRejectedRequest',
                      TranslationNamespace.AgreementsManager,
                    ),
                    activityTranslationArgs,
                  )
                : activityLabelKey === 'Label.ActivityIphRejectedConditionalChangeRequest'
                  ? tPendingTranslation(
                      'Change not accepted by {ipListing}',
                      'Agreement activity label shown when a rights holder did not accept a completed conditional change request.',
                      translationKey(
                        'Label.ActivityIphRejectedConditionalChangeRequest',
                        TranslationNamespace.AgreementsManager,
                      ),
                      activityTranslationArgs,
                    )
                  : isContentApprovalActivity(activity)
                    ? getContentApprovalLabel(activityLabelKey)
                    : translate(activityLabelKey, activityTranslationArgs);
          const showNotes = shouldShowAgreementActivityNotesSection(
            activity,
            resolvedRegisteredRevenueTarget != null,
          );

          return (
            <Step key={getActivityStepKey(activity)} completed expanded>
              <StepLabel StepIconComponent={StepIcon}>
                <Typography variant='h6'>{activityLabel}</Typography>
                <Typography variant='body2' color='secondary' component='dd'>
                  {formatDate(activity.createdAt, locale ?? Locale.English)}
                </Typography>
              </StepLabel>
              {showNotes && (
                <StepContent>
                  <Grid container direction='row' width='100%' justifyContent='space-between'>
                    <Grid item width='90%'>
                      <Typography
                        variant='smallLabel2'
                        color='secondary'
                        component='dd'
                        marginTop={2}>
                        {isRegisteredRevenueTarget
                          ? creationNameLabel
                          : translate(getNotesLabelFromAgreementActivity(activity))}
                      </Typography>
                      <Typography
                        variant='body2'
                        color='secondary'
                        component='dd'
                        className='[overflow-wrap:anywhere]'
                        whiteSpace='pre-wrap'>
                        {getNotesBodyFromAgreementActivity(
                          activity,
                          translate,
                          listingName ?? translate('Label.IpHolder'),
                          resolvedRegisteredRevenueTarget?.name,
                          tPendingTranslation,
                        )}
                      </Typography>
                    </Grid>
                    <Grid item width='10%'>
                      {activity.transition &&
                        listingName &&
                        creatorName &&
                        shouldShowReportMenu(activity.transition, isCreator) && (
                          <ReportIpMessageMenu
                            isCreator={isCreator}
                            agreementActivity={activity}
                            listingName={listingName}
                            creatorName={creatorName}
                          />
                        )}
                    </Grid>
                  </Grid>
                </StepContent>
              )}
            </Step>
          );
        })}
      </Stepper>
      {nextPageToken && onLoadMore ? (
        <div className={classes.loadMoreContainer}>
          <Button
            variant='outlined'
            color='secondary'
            disabled={isLoadingMoreActivities}
            onClick={onLoadMore}>
            {isLoadingMoreActivities ? translate('Label.Loading') : translate('Action.LoadMore')}
          </Button>
        </div>
      ) : null}
    </>
  );
};

interface PaginatedAgreementActivityTabProps {
  accountId: string;
  agreementId: string;
  activityLog?: AgreementActivityResponse[];
  creatorName?: string;
  creatorType?: CreatorType;
  listingName?: string;
  isCreator: boolean;
}

/** Fetches paginated activity on mount; remount via `key` when ids change. */
const PaginatedAgreementActivityTab: FunctionComponent<PaginatedAgreementActivityTabProps> = ({
  accountId,
  agreementId,
  activityLog,
  creatorName,
  creatorType,
  listingName,
  isCreator,
}) => {
  const { translate } = useTranslation();
  const [paginatedActivityLog, setPaginatedActivityLog] = useState<
    AgreementActivityResponse[] | undefined
  >(undefined);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>();
  const [isLoadingActivities, setIsLoadingActivities] = useState(true);
  const [isLoadingMoreActivities, setIsLoadingMoreActivities] = useState(false);

  useEffect(() => {
    let isMounted = true;

    void contentLicensingClient
      .listAgreementActivities(accountId, agreementId, ACTIVITY_PAGE_SIZE)
      .then((response) => {
        if (!isMounted) {
          return;
        }

        setPaginatedActivityLog(response.activities ?? []);
        setNextPageToken(response.nextPageToken ?? undefined);
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }

        setPaginatedActivityLog(activityLog);
        setNextPageToken(undefined);
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingActivities(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [accountId, agreementId, activityLog]);

  const filteredActivityLog = useMemo(() => {
    return isCreator
      ? filterCreatorContentLicensingAgreementActivity(paginatedActivityLog)
      : filterIphContentLicensingAgreementActivity(paginatedActivityLog);
  }, [paginatedActivityLog, isCreator]);

  const handleLoadMore = useCallback(async () => {
    if (!nextPageToken) {
      return;
    }

    setIsLoadingMoreActivities(true);

    try {
      const response = await contentLicensingClient.listAgreementActivities(
        accountId,
        agreementId,
        ACTIVITY_PAGE_SIZE,
        nextPageToken,
      );
      const additionalActivities = response.activities ?? [];

      setPaginatedActivityLog((currentActivityLog) => [
        ...(currentActivityLog ?? []),
        ...additionalActivities,
      ]);
      setNextPageToken(response.nextPageToken ?? undefined);
    } finally {
      setIsLoadingMoreActivities(false);
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- accountId/agreementId are stable; parent remounts via key
  }, [nextPageToken]);

  if (isLoadingActivities && !paginatedActivityLog) {
    return <CircularProgress />;
  }

  if (!filteredActivityLog || filteredActivityLog.length === 0) {
    return (
      <EmptyStateBorder>
        <EmptyState
          title={translate('Label.NoActivityFound')}
          size='small'
          description={translate('Description.NoActivityFound')}
        />
      </EmptyStateBorder>
    );
  }

  return (
    <AgreementActivityStepper
      activityLog={filteredActivityLog}
      creatorName={creatorName}
      creatorType={creatorType}
      listingName={listingName}
      isCreator={isCreator}
      nextPageToken={nextPageToken}
      isLoadingMoreActivities={isLoadingMoreActivities}
      onLoadMore={handleLoadMore}
    />
  );
};

const AgreementActivityTab: FunctionComponent<AgreementActivityTabProps> = ({
  accountId,
  agreementId,
  activityLog,
  creatorName,
  creatorType,
  listingName,
  isCreator = false,
}) => {
  const { translate } = useTranslation();

  const filteredActivityLog = useMemo(() => {
    return isCreator
      ? filterCreatorContentLicensingAgreementActivity(activityLog)
      : filterIphContentLicensingAgreementActivity(activityLog);
  }, [activityLog, isCreator]);

  if (accountId && agreementId) {
    return (
      <PaginatedAgreementActivityTab
        key={`${accountId}-${agreementId}`}
        accountId={accountId}
        agreementId={agreementId}
        activityLog={activityLog}
        creatorName={creatorName}
        creatorType={creatorType}
        listingName={listingName}
        isCreator={isCreator}
      />
    );
  }

  if (!filteredActivityLog || filteredActivityLog.length === 0) {
    return (
      <EmptyStateBorder>
        <EmptyState
          title={translate('Label.NoActivityFound')}
          size='small'
          description={translate('Description.NoActivityFound')}
        />
      </EmptyStateBorder>
    );
  }

  return (
    <AgreementActivityStepper
      activityLog={filteredActivityLog}
      creatorName={creatorName}
      creatorType={creatorType}
      listingName={listingName}
      isCreator={isCreator}
      isLoadingMoreActivities={false}
    />
  );
};

export default AgreementActivityTab;
