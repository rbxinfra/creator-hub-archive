import type { FunctionComponent, ReactNode } from 'react';
import { useRouter } from 'next/router';
import {
  DauBucket,
  LicenseDurationType,
  LicenseType,
  ResellingPermission,
  type LicenseResponse,
} from '@rbx/client-content-licensing-api/v1';
import { useFlag } from '@rbx/flags';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogTitle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Button, Grid, Typography, Tooltip, makeStyles, InfoOutlinedIcon } from '@rbx/ui';
import { enableConfigurableContentApproval } from '@generated/flags/contentLicensing';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import LinkButton from '@modules/ip/components/LinkButton';
import AmDivider from '@modules/ip/license-manager/components/AmDivider';
import { getDauLicenseLabelFromEnum } from '@modules/ip/license-manager/utils/dauEnum';
import {
  useLicenseManagerLogger,
  LicenseManagerClickEvent,
} from '@modules/ip/license-manager/utils/logger';
import { getMaturityRatingLabel } from '@modules/ip/license-manager/utils/maturityRating';
import { getDurationRangeLabel } from '@modules/ip/license-manager/utils/timeLimitedLicense';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { LICENSE_APPLY_HREF, type LicenseRequestCancelReturnToValue } from '../urls';
import { getCreatorEarningsRequirementText } from '../utils/creatorEarningsRequirementText';
import { formatRoyaltyRate } from '../utils/format';
import {
  getEffectiveLicenseTypeForDisplay,
  getLicenseTypeDetailText,
  getLicenseTypeTooltipText,
} from '../utils/licenseTypeTranslationKeys';
import { getIsNonZeroRevShareFromValue } from '../utils/revShare';

function coerceDauBucketForDisplay(
  value: LicenseResponse['dau7DayThreshold'],
): DauBucket | undefined {
  if (value === DauBucket.None || value === DauBucket.Small || value === DauBucket.Large) {
    return value;
  }
  return undefined;
}

const useStyles = makeStyles()((theme) => ({
  tooltipContainer: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    marginTop: -5, // counteracts added visual padding from tooltip
    minWidth: 0,
    width: '100%',
    maxWidth: '100%',
  },
  tooltip: {
    paddingTop: 5, // needed to actually center tooltip with text
    paddingLeft: 5,
    flexShrink: 0,
  },
  icon: {
    color: theme.palette.content.muted,
  },
  /** Equal-width flex children inside {@link subtitleMetricRow}. */
  metricColumnRoot: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.25),
    flex: '1 1 0',
    minWidth: 0,
    width: '100%',
  },
  metricLabelText: {
    flex: '0 1 auto',
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  /** One horizontal row of license metrics (replaces Grid + spacing for predictable fill). */
  subtitleMetricRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing(1.5),
    width: '100%',
    minWidth: 0,
  },
  /** Vertical stack of two metric rows when four metrics are shown. */
  subtitleMetricsStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
    width: '100%',
    minWidth: 0,
  },
}));

/** Revenue Share, License Type, and License Duration — always shown in the subtitle metrics row. */
const BASE_SUBTITLE_METRIC_COUNT = 3;

type LicenseDetailTileProps = {
  title: ReactNode;
  label: ReactNode;
  tooltipTitle: ReactNode;
  iconDataTestId?: string;
};

/** One titled metric + label row + info tooltip; flex child that grows to fill row width. */
function LicenseDetailTile({ title, label, tooltipTitle, iconDataTestId }: LicenseDetailTileProps) {
  const { classes } = useStyles();

  return (
    <div className={classes.metricColumnRoot}>
      <Typography variant='h6'>{title}</Typography>
      <div className={classes.tooltipContainer}>
        <Typography variant='body1' color='secondary' noWrap className={classes.metricLabelText}>
          {label}
        </Typography>
        <div className={classes.tooltip}>
          <Tooltip arrow placement='top' title={tooltipTitle}>
            <InfoOutlinedIcon
              fontSize='small'
              className={classes.icon}
              data-testid={iconDataTestId}
            />
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

interface LicenseDetailsModalProps {
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  license: LicenseResponse | null;
  handleGuidelinesAndRestrictionsClick?: () => void;
  /** If set, canceling the license request flow returns to the catalog instead of listing details. */
  licenseRequestCancelReturnTo?: LicenseRequestCancelReturnToValue;
}

/** A popup modal that provides additional details about the license's rev share, content standards, etc. */
const LicenseDetailsModal: FunctionComponent<LicenseDetailsModalProps> = ({
  isOpen,
  setOpen,
  license,
  handleGuidelinesAndRestrictionsClick,
  licenseRequestCancelReturnTo,
}) => {
  const router = useRouter();
  const { value: showContentApproval } = useFlag(enableConfigurableContentApproval);
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { classes } = useStyles();
  const { logEvent } = useLicenseManagerLogger();
  const licenseRequirementsLabel = tPendingTranslation(
    'License requirements',
    'Section heading for the requirements a creator must meet to request a license.',
    translationKey('Label.EligibilityRequirements', TranslationNamespace.Licenses),
  );
  const sendRequestLabel = tPendingTranslation(
    'Send request',
    'Button label for starting a license request.',
    translationKey('Button.RequestLicense', TranslationNamespace.Licenses),
  );

  if (!license) {
    return null;
  }

  const effectiveLicenseType = getEffectiveLicenseTypeForDisplay(license.licenseType);
  const licenseTypeDetailText = getLicenseTypeDetailText(
    effectiveLicenseType,
    translate,
    tPendingTranslation,
  );
  const licenseTypeTooltipText = getLicenseTypeTooltipText(
    effectiveLicenseType,
    translate,
    tPendingTranslation,
  );
  const isMarketplaceSaleLicense = effectiveLicenseType === LicenseType.MarketplaceSale;
  const creatorEarningsRequirementText = getCreatorEarningsRequirementText(
    license,
    effectiveLicenseType,
    translate,
    tPendingTranslation,
  );
  const resaleLabel = tPendingTranslation(
    'Resale',
    'Label for whether items created under an Avatar Marketplace license may be resold.',
    translationKey('Label.Resale', TranslationNamespace.Licenses),
  );
  const resaleValue =
    license.licenseTerms?.reselling === ResellingPermission.Allowed
      ? tPendingTranslation(
          'Allowed',
          'Used in signaling that resale is allowed for an avatar license',
          translationKey('Label.Allowed', TranslationNamespace.Licenses),
        )
      : tPendingTranslation(
          'Not Allowed',
          'Used in signaling that resale is not allowed for an avatar license',
          translationKey('Label.NotAllowed', TranslationNamespace.Licenses),
        );

  const listingId = license.listingId;
  const licenseId = license.id;
  const canRequestLicense =
    typeof listingId === 'string' &&
    listingId.length > 0 &&
    typeof licenseId === 'string' &&
    licenseId.length > 0;

  const showRevShareTiming = getIsNonZeroRevShareFromValue(license.royaltyRate);
  const subtitleMetricCount = BASE_SUBTITLE_METRIC_COUNT + (showRevShareTiming ? 1 : 0);
  const hasFourSubtitleMetrics = subtitleMetricCount === BASE_SUBTITLE_METRIC_COUNT + 1;

  const licenseDurationTooltipTitle =
    license.licenseDuration?.durationType === LicenseDurationType.TimeLimited
      ? tPendingTranslation(
          'This license grants use of the IP for a limited time',
          'Tooltip text shown to users viewing the license duration of a time-limited license; this tooltip explains that perpetual licenses permit the use and integration of IP (intellectual property) for an specified amount of time, after which termination will be automatic',
          translationKey(
            'Tooltip.LicenseDurationTimeLimited',
            TranslationNamespace.AgreementsManager,
          ),
        )
      : translate('Tooltip.LicenseDurationPerpetual');
  const revShareTimingTooltip = tPendingTranslation(
    "'On activation' means revenue share will start when agreement is active; 'Later' is a time decided by the rights holder",
    'Tooltip shown to explain what revenue share timing means',
    translationKey('Label.TooltipRevShareTiming', TranslationNamespace.Licenses),
  );

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setOpen(false);
        }
      }}
      size='Large'
      isModal
      hasCloseAffordance
      closeLabel={translate('Action.Close')}>
      <DialogContent className='width-full min-width-0'>
        <DialogBody className='width-full min-width-0'>
          <DialogTitle className='margin-none width-full'>
            <Typography variant='h4'>{license.name}</Typography>
          </DialogTitle>
          <Grid container flexDirection='column' paddingTop={1.5} gap={1.5} className='width-full'>
            <Grid item XSmall={12} className='width-full'>
              {hasFourSubtitleMetrics ? (
                <div className={classes.subtitleMetricsStack}>
                  <div className={classes.subtitleMetricRow}>
                    <LicenseDetailTile
                      title={formatRoyaltyRate(license.royaltyRate)}
                      label={translate('Label.RevenueShare')}
                      tooltipTitle={translate('Label.TooltipGrossRevShare')}
                    />
                    <LicenseDetailTile
                      title={translate(
                        license.enableMonetization
                          ? 'Label.RevShareOnActivation'
                          : 'Label.RevShareLater',
                      )}
                      label={translate('Label.RevShareTiming')}
                      tooltipTitle={revShareTimingTooltip}
                    />
                  </div>
                  <div className={classes.subtitleMetricRow}>
                    <LicenseDetailTile
                      title={licenseTypeDetailText}
                      label={translate('Label.LicenseType')}
                      tooltipTitle={licenseTypeTooltipText}
                    />
                    <LicenseDetailTile
                      title={getDurationRangeLabel(translate, license.licenseDuration)}
                      label={translateWithNamespace(
                        TranslationNamespace.AgreementsManager,
                        'Label.Duration',
                      )}
                      tooltipTitle={licenseDurationTooltipTitle}
                      iconDataTestId='duration-info-icon'
                    />
                  </div>
                </div>
              ) : (
                <div className={classes.subtitleMetricRow}>
                  <LicenseDetailTile
                    title={formatRoyaltyRate(license.royaltyRate)}
                    label={translate('Label.RevenueShare')}
                    tooltipTitle={translate('Label.TooltipGrossRevShare')}
                  />
                  {showRevShareTiming && (
                    <LicenseDetailTile
                      title={translate(
                        license.enableMonetization
                          ? 'Label.RevShareOnActivation'
                          : 'Label.RevShareLater',
                      )}
                      label={translate('Label.RevShareTiming')}
                      tooltipTitle={revShareTimingTooltip}
                    />
                  )}
                  <LicenseDetailTile
                    title={licenseTypeDetailText}
                    label={translate('Label.LicenseType')}
                    tooltipTitle={licenseTypeTooltipText}
                  />
                  <LicenseDetailTile
                    title={getDurationRangeLabel(translate, license.licenseDuration)}
                    label={translateWithNamespace(
                      TranslationNamespace.AgreementsManager,
                      'Label.Duration',
                    )}
                    tooltipTitle={licenseDurationTooltipTitle}
                    iconDataTestId='duration-info-icon'
                  />
                </div>
              )}
            </Grid>
            <Grid item className='text-body-medium content-default margin-none width-full'>
              <Typography variant='body2' color='secondary' whiteSpace='pre-wrap'>
                {license.description}
              </Typography>
            </Grid>
            <Grid item container flexDirection='column' spacing={1.5} className='width-full'>
              <Grid item>
                <Typography variant='h5'>{licenseRequirementsLabel}</Typography>
              </Grid>
              <Grid item>
                <AmDivider />
              </Grid>
              <Grid item container>
                {creatorEarningsRequirementText ? (
                  <>
                    <Grid item container XSmall={7} className={classes.tooltipContainer}>
                      <Typography variant='body2' color='secondary'>
                        {creatorEarningsRequirementText.label}
                      </Typography>
                      <Grid item className={classes.tooltip}>
                        <Tooltip
                          arrow
                          placement='right'
                          title={creatorEarningsRequirementText.tooltip}>
                          <InfoOutlinedIcon
                            fontSize='small'
                            className={classes.icon}
                            data-testid='creator-earnings-eligibility-info-icon'
                          />
                        </Tooltip>
                      </Grid>
                    </Grid>
                    <Grid item container XSmall={5} flexDirection='column' alignItems='flex-end'>
                      <Grid item>
                        <Typography variant='body2' noWrap>
                          <strong>{creatorEarningsRequirementText.value}</strong>
                        </Typography>
                      </Grid>
                    </Grid>
                  </>
                ) : (
                  <>
                    <Grid item XSmall={7}>
                      <Typography variant='body2' color='secondary'>
                        {translate('Label.MinAvgDaus')}
                      </Typography>
                    </Grid>
                    <Grid item container XSmall={5} flexDirection='column' alignItems='flex-end'>
                      <Grid item>
                        <Typography variant='body2' noWrap>
                          <strong>
                            {translate(
                              getDauLicenseLabelFromEnum(
                                coerceDauBucketForDisplay(license.dau7DayThreshold),
                              ),
                            )}
                          </strong>
                        </Typography>
                      </Grid>
                    </Grid>
                  </>
                )}
              </Grid>
              <Grid item>
                <AmDivider />
              </Grid>
              {!isMarketplaceSaleLicense && (
                <>
                  <Grid item container>
                    <Grid item container XSmall={7} className={classes.tooltipContainer}>
                      <Typography variant='body2' color='secondary'>
                        {translate('Label.MaxMaturityRating')}
                      </Typography>
                      <Grid item className={classes.tooltip}>
                        <Tooltip
                          arrow
                          placement='right'
                          title={tPendingTranslation(
                            'This is the highest allowed content maturity for this IP',
                            'Tooltip text shown to explain what maximum maturity rating means',
                            translationKey(
                              'Label.TooltipMaxMaturityRating',
                              TranslationNamespace.Licenses,
                            ),
                          )}>
                          <InfoOutlinedIcon fontSize='small' className={classes.icon} />
                        </Tooltip>
                      </Grid>
                    </Grid>
                    <Grid item container XSmall={5} flexDirection='column' alignItems='flex-end'>
                      <Grid item>
                        <Typography variant='body2' noWrap>
                          <strong>{translate(getMaturityRatingLabel(license.maxAgeRating))}</strong>
                        </Typography>
                      </Grid>
                    </Grid>
                  </Grid>
                  <Grid item>
                    <AmDivider />
                  </Grid>
                </>
              )}
              <Grid
                item
                container
                component='section'
                aria-labelledby='license-limitations-heading'
                flexDirection='column'
                spacing={1.5}>
                <Grid item>
                  <Typography id='license-limitations-heading' variant='h5'>
                    {translate('Label.Limitations')}
                  </Typography>
                </Grid>
                <Grid item>
                  <AmDivider />
                </Grid>
                {isMarketplaceSaleLicense && (
                  <>
                    <Grid item container>
                      <Grid item XSmall={7}>
                        <Typography variant='body2' color='secondary'>
                          {resaleLabel}
                        </Typography>
                      </Grid>
                      <Grid item container XSmall={5} flexDirection='column' alignItems='flex-end'>
                        <Grid item>
                          <Typography variant='body2' noWrap>
                            <strong>{resaleValue}</strong>
                          </Typography>
                        </Grid>
                      </Grid>
                    </Grid>
                    <Grid item>
                      <AmDivider />
                    </Grid>
                  </>
                )}
                {isMarketplaceSaleLicense && showContentApproval && (
                  <>
                    <Grid item>
                      <div className='flex justify-between gap-medium text-body-medium'>
                        <span className='content-muted'>
                          {tPendingTranslation(
                            'IP holder approval required',
                            'Label for the yes or no value showing whether a Marketplace license requires item approval.',
                            translationKey(
                              'Label.ContentApprovalRequired',
                              TranslationNamespace.Licenses,
                            ),
                          )}
                        </span>
                        <strong>
                          {translateWithNamespace(
                            TranslationNamespace.Controls,
                            license.licenseTerms?.requiresContentApproval
                              ? 'Action.Yes'
                              : 'Action.No',
                          )}
                        </strong>
                      </div>
                    </Grid>
                    <Grid item>
                      <AmDivider />
                    </Grid>
                  </>
                )}
                <Grid item container>
                  <Grid item container XSmall={7} className={classes.tooltipContainer}>
                    <Typography variant='body2' color='secondary'>
                      {translate('Label.GuidelinesAndRestrictions')}
                    </Typography>
                    <Grid item className={classes.tooltip}>
                      <Tooltip
                        arrow
                        placement='right'
                        title={tPendingTranslation(
                          'This is a document that describes the restrictions and useful reference materials on how to use this IP',
                          'Tooltip shown to explain guidelines and restrictions',
                          translationKey(
                            'Label.TooltipGuidelinesAndRestrictions',
                            TranslationNamespace.Licenses,
                          ),
                        )}>
                        <InfoOutlinedIcon
                          fontSize='small'
                          className={classes.icon}
                          data-testid='guidelines-info-icon'
                        />
                      </Tooltip>
                    </Grid>
                  </Grid>
                  <Grid item container XSmall={5} flexDirection='column' alignItems='flex-end'>
                    <Grid item>
                      <LinkButton onClick={handleGuidelinesAndRestrictionsClick}>
                        <Typography variant='body2' noWrap>
                          <strong>{translate('Action.View')}</strong>
                        </Typography>
                      </LinkButton>
                    </Grid>
                  </Grid>
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        </DialogBody>
        <DialogFooter className='width-full flex flex-col gap-small small:flex-row small:justify-end'>
          {canRequestLicense ? (
            <Link
              href={LICENSE_APPLY_HREF(
                listingId,
                licenseId,
                licenseRequestCancelReturnTo,
                router.query,
              )}>
              <Button
                variant='contained'
                color='primaryBrand'
                onClick={() =>
                  logEvent(LicenseManagerClickEvent.RequestLicenseClickEvent, {
                    licenseId,
                  })
                }>
                {sendRequestLabel}
              </Button>
            </Link>
          ) : (
            <Button variant='contained' color='primaryBrand' disabled>
              {sendRequestLabel}
            </Button>
          )}
          <Button variant='contained' color='secondary' onClick={() => setOpen(false)}>
            {translate('Action.Cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LicenseDetailsModal;
