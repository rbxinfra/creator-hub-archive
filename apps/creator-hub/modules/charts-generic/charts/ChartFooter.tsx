import type { FunctionComponent, ReactNode } from 'react';
import { Children, useMemo } from 'react';
import { Button, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { TranslationKey } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import useChartStyles from './Chart.styles';

export type ChartFooterActionLink = { url: string; label: TranslationKey; onClick?: () => void };
export type ChartFooterProps = {
  warnings: Array<ReactNode>;
  actionLink?: ChartFooterActionLink;
};

const ChartFooter: FunctionComponent<ChartFooterProps> = ({
  warnings: warningTexts,
  actionLink,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const {
    classes: { secondaryText, warningPadding, annotationLegend },
  } = useChartStyles();

  const warnings =
    Children.map(warningTexts, (warningText) => {
      return (
        <div>
          <span className={secondaryText}>{warningText}</span>
        </div>
      );
    }) ?? [];

  const actionButton = useMemo(() => {
    return actionLink ? (
      <div className={annotationLegend}>
        <Button
          asChild
          variant='Standard'
          size='Medium'
          className='!bg-none !radius-medium !stroke-standard stroke-emphasis !padding-x-large !text-label-large ![font-weight:var(--font-weight-700)]'>
          <Link href={actionLink.url} onClick={actionLink.onClick} underline='none'>
            {translate(actionLink.label)}
          </Link>
        </Button>
      </div>
    ) : null;
  }, [actionLink, annotationLegend, translate]);

  if (!warnings.length && !actionButton) {
    return null;
  }

  return (
    <div className={warningPadding}>
      {actionButton}
      {warnings}
    </div>
  );
};

export default ChartFooter;
