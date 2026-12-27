import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useVisibleImpression } from '@modules/licenses/hooks/useVisibleImpression';
import { EXPLORE_LICENSES_WITH_ATTRIBUTION } from '@modules/licenses/urls';
import { Carousel, LoadingCarousel } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  HOME_LICENSE_DISCOVERY_CLICKED_EVENT,
  HOME_LICENSE_DISCOVERY_IMPRESSION_EVENT,
  HOME_LICENSE_DISCOVERY_SUB_SOURCE,
  HOME_LICENSES_ATTRIBUTION,
} from '../../constants/licenseConstants';
import useHomeLicenses, { maxLicenseTiles } from '../../hooks/useHomeLicenses';
import {
  captureHomepageEvent,
  captureHomepageView,
  EHomepageSection,
} from '../../utils/eventUtils';
import Section from '../common/Section';
import SectionHeader from '../common/SectionHeader';
import LicenseLoadingTile from './LicenseLoadingTile';
import LicenseTile from './LicenseTile';

const loadingTileKeys = Array.from(
  { length: maxLicenseTiles },
  (_, index) => `license-loading-${index}`,
);

const Licenses: FunctionComponent = () => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { isLoading, licenses, requestId = '' } = useHomeLicenses();
  const sectionRef = useVisibleImpression<HTMLElement>(
    useCallback(() => {
      captureHomepageView(HOME_LICENSE_DISCOVERY_IMPRESSION_EVENT, EHomepageSection.Licenses, {
        impressionTarget: 'swimlane',
        requestId,
        subSource: HOME_LICENSE_DISCOVERY_SUB_SOURCE,
        tileCount: String(licenses.length),
      });
    }, [licenses.length, requestId]),
    licenses.length > 0,
  );

  if (!isLoading && licenses.length === 0) {
    return null;
  }

  const heading = tPendingTranslation(
    'Explore Licenses',
    'Heading for the license listings swimlane on the Creator Hub home page.',
    translationKey('Heading.ExploreLicenses', TranslationNamespace.Home),
  );
  const description = tPendingTranslation(
    'Start building with popular intellectual property and creative works.',
    'Subtitle under the license listings swimlane heading on the Creator Hub home page.',
    translationKey('Description.ExploreLicenses', TranslationNamespace.Home),
  );

  return (
    <Section>
      <section ref={sectionRef} data-testid='home-licenses'>
        <SectionHeader
          header={heading}
          body={description}
          viewAllHref={EXPLORE_LICENSES_WITH_ATTRIBUTION(HOME_LICENSES_ATTRIBUTION)}
          onViewAllClick={() => {
            captureHomepageEvent(HOME_LICENSE_DISCOVERY_CLICKED_EVENT, EHomepageSection.Licenses, {
              clickTarget: 'header',
              requestId,
              subSource: HOME_LICENSE_DISCOVERY_SUB_SOURCE,
            });
          }}
        />
        {isLoading ? (
          <LoadingCarousel>
            {loadingTileKeys.map((key) => (
              <LicenseLoadingTile key={key} />
            ))}
          </LoadingCarousel>
        ) : (
          <Carousel>
            {licenses.map((license, index) => (
              <LicenseTile
                key={license.listingId}
                license={license}
                pagePosition={index}
                requestId={requestId}
              />
            ))}
          </Carousel>
        )}
      </section>
    </Section>
  );
};

export default withTranslation(Licenses, [TranslationNamespace.Home]);
