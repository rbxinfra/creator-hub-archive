import { chartDefaultHeight } from './options';

export const useChartErrorStateStyles = ({ customChartHeight }: { customChartHeight?: number }) => {
  let height = customChartHeight ?? chartDefaultHeight;
  if (height === 0) {
    height = chartDefaultHeight;
  }

  return {
    style: { height },
    classes: {
      errorState: 'bg-surface-100 padding-xlarge flex items-center justify-center',
    },
  };
};

const classes = {
  chartBodyContainer: 'radius-large clip',
  headerContainer: 'flex items-center padding-bottom-small',
  chartTitle: 'padding-y-small flex text-heading-small content-emphasis text-align-x-left',
  chartHeaderRightSideContainer: 'flex margin-left-auto gap-small',
  chartHeaderContainer: 'padding-top-small',
  secondaryText:
    'padding-right-xsmall padding-bottom-small inline-block text-body-medium content-default text-align-x-left',
  warningPadding: 'padding-y-small flex flex-col wrap',
  annotationLegend:
    'bg-surface-100 flex flex-row padding-bottom-xlarge justify-center text-body-small',
};

const useChartStyles = () => ({ classes });

export default useChartStyles;
