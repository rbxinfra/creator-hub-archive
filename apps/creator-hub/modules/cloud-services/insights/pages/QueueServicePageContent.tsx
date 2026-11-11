import type { ComponentProps, FunctionComponent } from 'react';
import QueueServiceAnalyticsContainer from '../components/QueueServiceAnalyticsContainer';

const QueueServicePageContent: FunctionComponent<
  ComponentProps<typeof QueueServiceAnalyticsContainer>
> = (props) => {
  return <QueueServiceAnalyticsContainer {...props} />;
};

export default QueueServicePageContent;
