import type { FunctionComponent } from 'react';
import { useMemo } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type Feature from '@modules/navigation/feature/interfaces/Feature';
import LeftNavigationMenuV2, {
  type TMenuItem,
} from '@modules/navigation/leftNavigation/components/LeftNavigationMenuV2';
import useIpFeatures from '../hooks/useIpFeatures';
import type { IpSettings } from '../types';

const IpIALeftNav: FunctionComponent = () => {
  const { translate, translateWithNamespace } = useTranslation();
  const { features, activeFeature, defaultExpanded } = useIpFeatures(true);

  const menuItems = useMemo(() => {
    const featureToMenuItem = (feature: Feature<IpSettings>): TMenuItem => ({
      key: feature.key,
      label: feature.nameTranslation
        ? translateWithNamespace(feature.nameTranslation.namespace, feature.nameTranslation.key)
        : translate(feature.nameKey),
      href: feature.path,
      subItems: feature.subFeatures?.map(featureToMenuItem),
    });
    return features.map(featureToMenuItem);
  }, [features, translate, translateWithNamespace]);

  return (
    menuItems.length > 0 && (
      <LeftNavigationMenuV2
        defaultExpanded={defaultExpanded}
        header={translate('Heading.IP')}
        activeKey={activeFeature?.key}
        items={menuItems}
      />
    )
  );
};

export default withTranslation(IpIALeftNav, [
  TranslationNamespace.Navigation,
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.RightsPortal,
]);
