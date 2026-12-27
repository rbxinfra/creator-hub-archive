import type { FunctionComponent } from 'react';
import { Alert, Skeleton } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useTaxImpression } from '../../telemetry/hooks/useTaxImpression';

const impressionParameters = { surface: 'devex', variant: 'planned_interruption' };

const sourceTitle =
  'DevEx will experience a temporary planned service interruption from Oct 20–31 due to our tax migration.';
const sourceFirstTimeDevExers = 'First-time DevExers: Submit before Oct 20.';
const sourceReturningDevExers = 'Returning DevExers: Submit before Oct 27.';

const DevExOct20ShutoffBanner: FunctionComponent = () => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  useTaxImpression('devex_tax_banner_impression', ready ? impressionParameters : undefined);
  const title = tPendingTranslation(
    'DevEx will experience a temporary planned service interruption from Oct 20–31 due to our tax migration.',
    'New banner line starting the 20th as we shut off DevEx capabilities for some users for maintenance',
    translationKey('Banner.Oct20Shutoff1', TranslationNamespace.DevEx),
  );
  const firstTimeDevExers = tPendingTranslation(
    'First-time DevExers: Submit before Oct 20.',
    'Line on a new banner telling users why they cannot DevEx',
    translationKey('Banner.Oct20Shutoff2', TranslationNamespace.DevEx),
  );
  const returningDevExers = tPendingTranslation(
    'Returning DevExers: Submit before Oct 27.',
    'Banner showing that no user can submit a devex request a few days before tax launch',
    translationKey('Banner.Oct20Shutoff3', TranslationNamespace.DevEx),
  );

  return (
    <div className='grid' aria-busy={!ready}>
      {/* Hidden source copy reserves the banner's wrapping height until translations load. */}
      <Alert
        severity='Warning'
        variant='System'
        hasCloseAffordance={false}
        aria-hidden={!ready}
        className={ready ? '[grid-area:1/1]' : '[grid-area:1/1] invisible'}>
        <div className='text-body-medium'>
          <span className='block'>{ready ? title : sourceTitle}</span>
          <ul className='margin-none padding-left-large [list-style-type:disc]'>
            <li>{ready ? firstTimeDevExers : sourceFirstTimeDevExers}</li>
            <li>{ready ? returningDevExers : sourceReturningDevExers}</li>
          </ul>
        </div>
      </Alert>
      {!ready && (
        <Skeleton
          variant='Rectangle'
          className='[grid-area:1/1] width-full height-full'
          data-testid='devex-oct20-banner-skeleton'
        />
      )}
    </div>
  );
};

export default withTranslation(DevExOct20ShutoffBanner, [TranslationNamespace.DevEx]);
