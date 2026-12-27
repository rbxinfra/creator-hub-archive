import type { FunctionComponent, ReactNode } from 'react';
import { useTranslation } from '@rbx/intl';
import DevelopmentItemsBreadcrumbs from '../../contentManager/developmentItems/components/DevelopmentItemsBreadcrumbs';
import type { DevelopmentItemsBreadcrumbsProps } from '../../contentManager/developmentItems/components/DevelopmentItemsBreadcrumbs';
import useEnableMultiAssetSearch from '../hooks/useEnableMultiAssetSearch';
import { useCreationsNavigation } from './CreationsIALeftNav';

type DevelopmentItemsPageTitleProps = DevelopmentItemsBreadcrumbsProps & {
  fallback: ReactNode;
};

/** The multi-asset search experience moves the title into the page and shows breadcrumbs here. */
const DevelopmentItemsPageTitle: FunctionComponent<DevelopmentItemsPageTitleProps> = ({
  fallback,
  ...breadcrumbs
}) => {
  const { isEnabled } = useEnableMultiAssetSearch();
  return isEnabled ? <DevelopmentItemsBreadcrumbs {...breadcrumbs} /> : fallback;
};

const CreationsPageTitle: FunctionComponent = () => {
  const { translate } = useTranslation();
  const { activeItem, homeHref, isDevelopmentItemsActive } = useCreationsNavigation();
  const creationsLabel = translate('Heading.Creations');
  const title = (
    <h1 className='text-heading-large margin-none'>{activeItem?.label ?? creationsLabel}</h1>
  );

  if (isDevelopmentItemsActive && activeItem != null) {
    return (
      <DevelopmentItemsPageTitle
        creationsHref={homeHref}
        creationsLabel={creationsLabel}
        currentLabel={activeItem.label}
        fallback={title}
      />
    );
  }
  return title;
};

export default CreationsPageTitle;
