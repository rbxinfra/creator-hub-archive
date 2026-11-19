import type { FC, ReactNode } from 'react';
import { Chip } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Typography,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import useLocale from '@modules/charts-generic/context/useLocale';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { docs } from '@modules/miscellaneous/urls/creatorHub';
import { resultsMetricLabel } from '../utils/resultsMetric';
import type { ConfidenceIntervalTableProps } from './ConfidenceIntervalTable';
import ConfidenceIntervalTable from './ConfidenceIntervalTable';

export type ConfidenceIntervalDialogContentProps = ConfidenceIntervalTableProps & {
  hasSufficientSampleSize: boolean;
};

type ConfidenceIntervalDialogProps = ConfidenceIntervalDialogContentProps & {
  open: boolean;
  onClose: () => void;
  isEarlyHarmAnalysisPeriod: boolean;
};

const learnMoreLinkContent = (href: string) => [
  {
    opening: 'linkStart',
    closing: 'linkEnd',
    content: (chunks: ReactNode) => (
      <Link href={href} target='_blank'>
        {chunks}
      </Link>
    ),
  },
];

const ConfidenceIntervalDialog: FC<ConfidenceIntervalDialogProps> = ({
  open,
  onClose,
  metric,
  statSigThreshold,
  orderedCellDataWithConfidenceInterval,
  isEarlyHarmAnalysisPeriod,
  hasSufficientSampleSize,
  dimension,
  segment,
}) => {
  const { translate, tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  return (
    <Dialog open={open} onClose={onClose} maxWidth='Large'>
      <DialogTitle>
        {translate(
          translationKey(
            'Title.ConfidenceIntervalDialog',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
          {
            metric: resultsMetricLabel(metric, translate),
          },
        )}
      </DialogTitle>
      <DialogContent>
        {dimension && segment && (
          <div className='flex flex-row items-center gap-small margin-bottom-medium'>
            <span className='text-body-small content-muted'>
              {translate(
                translationKey(
                  'Label.ConfidenceIntervalDialog.Dimension',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
                { dimension },
              )}
            </span>
            <Chip
              text={segment}
              size='Small'
              variant='Standard'
              isChecked={false}
              style={{ pointerEvents: 'none' }}
            />
          </div>
        )}
        <DialogContentText color='secondary' variant='caption'>
          {!hasSufficientSampleSize
            ? tPendingHtmlTranslation(
                'The sample size for this metric is too small for early monitoring results to be reliable. {linkStart}View details{linkEnd}',
                'Description in the confidence interval dialog when the metric sample size is too small. {linkStart} and {linkEnd} wrap a link to the early harm thresholds documentation.',
                translationKey(
                  'Description.ConfidenceIntervalDialog.LowSampleSizeV2',
                  TranslationNamespace.UniverseConfigAndExperimentation,
                ),
                learnMoreLinkContent(docs.getExperimentationEarlyHarmThresholdsUrl()),
              )
            : isEarlyHarmAnalysisPeriod
              ? tPendingHtmlTranslation(
                  'Shaded cells and confidence intervals below {harmThreshold} represent statistically significant harm. {linkStart}View details{linkEnd}',
                  'Description in the confidence interval dialog during the early harm analysis period. {harmThreshold} is a formatted percentage. {linkStart} and {linkEnd} wrap a link to the early harm metrics documentation.',
                  translationKey(
                    'Description.ConfidenceIntervalDialog.EarlyHarmV2',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  learnMoreLinkContent(docs.getExperimentationEarlyHarmMetricsUrl()),
                  {
                    harmThreshold: formatNumberWithSpec(
                      statSigThreshold,
                      {
                        abbreviate: false,
                        numberFormatOptions: {
                          style: 'percent',
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 2,
                        },
                      },
                      { locale, translate },
                    ),
                  },
                )
              : tPendingHtmlTranslation(
                  'Shaded cells and confidence intervals that don’t cross 0 are statistically significant. {linkStart}View details{linkEnd}',
                  'Description in the confidence interval dialog. {linkStart} and {linkEnd} wrap a link to the experiment daily results documentation.',
                  translationKey(
                    'Description.ConfidenceIntervalDialogV2',
                    TranslationNamespace.UniverseConfigAndExperimentation,
                  ),
                  learnMoreLinkContent(docs.getExperimentationDailyResultsUrl()),
                )}
        </DialogContentText>
        <Typography variant='h6' marginTop='24px' marginBottom='16px' component='div'>
          {translate(
            translationKey(
              'Table.Title.ConfidenceInterval',
              TranslationNamespace.UniverseConfigAndExperimentation,
            ),
          )}
        </Typography>
        <ConfidenceIntervalTable
          metric={metric}
          statSigThreshold={statSigThreshold}
          orderedCellDataWithConfidenceInterval={orderedCellDataWithConfidenceInterval}
        />
      </DialogContent>
      <DialogActions>
        <Button color='primaryBrand' variant='contained' onClick={onClose}>
          {translate(translationKey('Action.OK', TranslationNamespace.Controls))}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConfidenceIntervalDialog;
