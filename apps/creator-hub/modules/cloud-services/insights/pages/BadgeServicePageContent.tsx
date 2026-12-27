import type { FunctionComponent } from 'react';
import { withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import BadgeServiceAnalyticsContainer from '../components/BadgeServiceAnalyticsContainer';

const BadgeServicePage: FunctionComponent = () => {
  return <BadgeServiceAnalyticsContainer />;
};

export default withTranslation(BadgeServicePage, [TranslationNamespace.CloudServices]);
