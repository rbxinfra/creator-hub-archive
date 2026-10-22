import type { FunctionComponent } from 'react';
import { Alert, Skeleton } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useTaxImpression } from '../../telemetry/hooks/useTaxImpression';

const impressionParameters = { surface: 'devex', variant: 'migration_blocked' };

const sourceTitle =
  'DevEx requests are temporarily unavailable until Nov 1 due to a tax migration.';

const DevExBlockedTaxMigrationBanner: FunctionComponent = () => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  useTaxImpression('devex_tax_banner_impression', ready ? impressionParameters : undefined);
  const title = tPendingTranslation(
    'DevEx requests are temporarily unavailable until Nov 1 due to a tax migration.',
    'Banner letting users know they cannot submit devex requests',
    translationKey('Banner.DevExBlockedTaxMigration', TranslationNamespace.DevEx),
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
        </div>
      </Alert>
      {!ready && (
        <Skeleton
          variant='Rectangle'
          className='[grid-area:1/1] width-full height-full'
          data-testid='devex-blocked-tax-migration-banner-skeleton'
        />
      )}
    </div>
  );
};

export default withTranslation(DevExBlockedTaxMigrationBanner, [TranslationNamespace.DevEx]);
