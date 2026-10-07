import type { FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import type {
  CreatorType,
  HydratedListAgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementStatus } from '@rbx/client-content-licensing-api/v1';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Badge, Dropdown, Icon, Link, Menu, MenuItem, MenuLabel } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes, AssetThumbnailSize } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { formatShortDateTimeWithYear } from '@modules/charts-generic/charts/formatters/timeFormatters';
import { formatRoyaltyRate } from '@modules/licenses/utils/format';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  getAgreementDisplayName,
  isAgreementQuotaExceeded,
} from '../helper/UnifiedFeeSystemHelper';
import { useSelectableLicenseAgreements } from '../hooks/useSelectableLicenseAgreements';

// Creator Hub IP-licensing docs (https://create.roblox.com/docs/ip-licensing).
const LICENSE_LEARN_MORE_PATH = '/docs/ip-licensing';

// Sentinel MenuItem value for the "no agreement selected" option (Radix Select item values
// can't be an empty string). Selecting it is equivalent to clearing the picker.
const NO_AGREEMENT_VALUE = '__no_agreement__';

interface StatusPresentation {
  labelKey: string;
  variant: 'Success' | 'Neutral';
}

// Only the statuses the picker ever surfaces (the hook filters to Active/Accepted).
const STATUS_PRESENTATION: Partial<Record<AgreementStatus, StatusPresentation>> = {
  [AgreementStatus.Active]: { labelKey: 'Label.AgreementStatusActive', variant: 'Success' },
  [AgreementStatus.Accepted]: { labelKey: 'Label.AgreementStatusAccepted', variant: 'Neutral' },
};

export interface LicensePickerProps {
  creatorType: CreatorType;
  creatorId: string;
  /** Already-resolved selectable agreements, supplied by the Configure-page container. */
  agreements?: HydratedListAgreementResponse[];
  /** The currently-selected agreement, or undefined when none is chosen. */
  selectedAgreement?: HydratedListAgreementResponse;
  onSelect: (agreement: HydratedListAgreementResponse | undefined) => void;
  /** Disabled for already-published items — the license can't be changed going forward. */
  disabled?: boolean;
}

/**
 * License picker row for the item Configure page (UCP-1808). Rendered as the first row of the
 * "Item Attributes" section: a two-column layout with the label/description on the left and the
 * agreement dropdown on the right. Selecting an agreement surfaces the IP brand, royalty rate,
 * and agreement status. Disabled (and locked) for already-published items.
 */
const LicensePicker: FunctionComponent<LicensePickerProps> = ({
  creatorType,
  creatorId,
  agreements: suppliedAgreements,
  selectedAgreement,
  onSelect,
  disabled = false,
}) => {
  const intl = useTranslation();
  const { translate } = intl;
  // Message.LicenseAgreementRegisteredCount isn't registered under this component's namespace
  // (CreatorDashboard.ConfigureItem) yet — see the translation manifest in the PR description.
  // tPendingTranslation shows an English fallback locally/in sitetest until Translations Hub
  // registration lands; plain translate() renders blank for it.
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const { locale } = useLocalization();

  const { agreements: fetchedAgreements, isPending: isFetchingAgreements } =
    useSelectableLicenseAgreements({
      creatorType,
      creatorId,
      // No point fetching for an item that can no longer change its license.
      enabled: !disabled && suppliedAgreements == null,
    });
  const agreements = suppliedAgreements ?? fetchedAgreements;
  const isPending = suppliedAgreements == null && isFetchingAgreements;

  const isEmpty = !isPending && agreements.length === 0;
  // Per the "If no IP agreements" mock, the field stays open/clickable even when there's
  // nothing to select — opening it shows the empty-state message inside the Menu instead of
  // disabling the whole control. Only a locked (published) or still-loading field is disabled.
  const isDisabled = disabled || isPending;

  // Display the license's own name (e.g. "Nike Q3 2026"); see getAgreementDisplayName for
  // its brand-name fallback.
  const getAgreementName = useCallback(
    (agreement: HydratedListAgreementResponse): string => getAgreementDisplayName(agreement) ?? '',
    [],
  );

  // formatRoyaltyRate applies locale-aware percent formatting (e.g. "20%", "12.5%").
  const getRoyaltyText = useCallback(
    (agreement: HydratedListAgreementResponse): string =>
      translate('Label.PercentOfCreatorShare', {
        percent: formatRoyaltyRate(agreement.license?.royaltyRate),
      }),
    [translate],
  );

  // Keep the selected agreement in the option list so the closed dropdown can display its name
  // even when the fetch is skipped (published items) or the query cache has dropped the row.
  const optionAgreements = useMemo(() => {
    if (
      selectedAgreement &&
      !agreements.some((agreement) => agreement.id === selectedAgreement.id)
    ) {
      return [selectedAgreement, ...agreements];
    }
    return agreements;
  }, [agreements, selectedAgreement]);

  const handleValueChange = useCallback(
    (value: string) => {
      if (value === NO_AGREEMENT_VALUE) {
        onSelect(undefined);
        return;
      }
      onSelect(optionAgreements.find((agreement) => agreement.id === value));
    },
    [optionAgreements, onSelect],
  );

  // Registered-collectible count for the selected agreement. The container disables Publish
  // client-side using this same predicate (see licenseAgreementQuotaExceeded).
  const revenueTargetCounts = selectedAgreement?.revenueTargetCounts;
  const isQuotaExceeded = isAgreementQuotaExceeded(revenueTargetCounts);
  // A locked (already-published) field can't register a new collectible under this agreement
  // regardless of quota, so the quota error/styling only applies while the field is editable.
  const showQuotaExceededError = !disabled && isQuotaExceeded;

  const registeredCountText = useMemo(() => {
    if (
      revenueTargetCounts?.revenueTargetsCount == null ||
      revenueTargetCounts.maxRevenueTargets == null
    ) {
      return undefined;
    }
    return tPendingTranslation(
      '{count} of {max} items published under this license agreement',
      'Caption under the license picker showing how many collectibles are already published under the selected license agreement',
      translationKey('Message.LicenseAgreementRegisteredCount', TranslationNamespace.ConfigureItem),
      {
        count: revenueTargetCounts.revenueTargetsCount.toString(),
        max: revenueTargetCounts.maxRevenueTargets.toString(),
      },
    );
  }, [revenueTargetCounts, tPendingTranslation]);

  const quotaExceededText = useMemo(() => {
    if (!isQuotaExceeded) {
      return undefined;
    }
    return tPendingTranslation(
      "You've reached the limit of {max} items for this license agreement",
      'Error shown under the license picker when the selected agreement has no room left to register another collectible; Publish is disabled while this is true',
      translationKey('Message.LicenseAgreementQuotaExceeded', TranslationNamespace.ConfigureItem),
      { max: revenueTargetCounts?.maxRevenueTargets?.toString() ?? '' },
    );
  }, [isQuotaExceeded, revenueTargetCounts?.maxRevenueTargets, tPendingTranslation]);

  // Caption describing the sale window a time-bound agreement sets, per UCP-1794 — only shown
  // when the agreement specifies both a start and end time (an open-ended window isn't
  // described here).
  const scheduleWindowText = useMemo(() => {
    const { startTime, endTime } = selectedAgreement ?? {};
    if (!startTime || !endTime) {
      return undefined;
    }
    return tPendingTranslation(
      'This license agreement allows sale between {start} and {end}.',
      'Caption showing the sale window set by a time-bound license agreement with both a start and end time',
      translationKey('Message.LicenseAgreementScheduleBetween', TranslationNamespace.ConfigureItem),
      {
        start: formatShortDateTimeWithYear(new Date(startTime), locale ?? Locale.English),
        end: formatShortDateTimeWithYear(new Date(endTime), locale ?? Locale.English),
      },
    );
  }, [selectedAgreement, locale, tPendingTranslation]);

  // Title for the no-op option that clears the picker's selection — kept separate from the
  // Dropdown's own placeholder text (Placeholder.SelectLicenseAgreement) so the two can read
  // differently.
  const noAgreementOptionTitle = tPendingTranslation(
    'No license agreement',
    'Title of the no-op option in the license agreement picker menu that clears the current selection',
    translationKey('Label.NoLicenseAgreement', TranslationNamespace.ConfigureItem),
  );

  return (
    <div className='grid items-start gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
      <div className='flex flex-col gap-xsmall padding-right-[20px]'>
        <div className='text-label-large'>{translate('Label.LicenseAgreements')}</div>
        <div className='text-body-medium content-muted'>
          {translate('Description.LicenseAgreements')}{' '}
          <Link
            href={`${getProductionCreatorHubUrl(process.env.buildTarget)}${LICENSE_LEARN_MORE_PATH}`}
            target='_blank'>
            {translate('Action.LearnMore')}
          </Link>
        </div>
      </div>
      <div className='flex flex-col gap-xsmall'>
        <Dropdown
          size='Large'
          ariaLabel={translate('Label.LicenseAgreements')}
          placeholder={translate('Placeholder.SelectLicenseAgreement')}
          value={selectedAgreement?.id ?? ''}
          onValueChange={handleValueChange}
          isDisabled={isDisabled}
          hasError={showQuotaExceededError}
          hint={showQuotaExceededError ? quotaExceededText : undefined}>
          <Menu>
            {isEmpty ? (
              <MenuLabel title={translate('Message.NoEligibleLicenseAgreements')} disabled />
            ) : (
              <MenuItem
                value={NO_AGREEMENT_VALUE}
                title={noAgreementOptionTitle}
                // Radix auto-focuses this (the first) item when the Select opens with nothing
                // selected, which otherwise draws Foundation's focus-visible ring around it —
                // its outline-offset makes the row visually larger than its unfocused siblings.
                // MenuItem hardcodes `style`, so a class (forced via `!`) is used instead.
                className='focus-visible:!outline-none'
              />
            )}
            {optionAgreements.map((agreement) => {
              const statusPresentation =
                agreement.status != null ? STATUS_PRESENTATION[agreement.status] : undefined;
              const thumbnailAssetId = agreement.listing?.thumbnailAssetIds?.[0];
              return (
                <MenuItem
                  key={agreement.id ?? ''}
                  value={agreement.id ?? ''}
                  // Dropdown uses the MenuItem title as its closed value, so include the
                  // creator share in that title after an agreement is selected.
                  title={`${getAgreementName(agreement)} - ${getRoyaltyText(agreement)}`}
                  leading={
                    thumbnailAssetId != null ? (
                      <div className='relative size-[32px] radius-circle clip shrink-0'>
                        <Thumbnail2d
                          targetId={thumbnailAssetId}
                          type={ThumbnailTypes.assetThumbnail}
                          alt={getAgreementName(agreement)}
                          returnPolicy={ReturnPolicy.PlaceHolder}
                          includeBackground={false}
                          // eslint-disable-next-line no-underscore-dangle -- Swagger generated enum has underscore
                          size={AssetThumbnailSize._150x150}
                          // [position:static] lets the Thumbnail2d span fill the sized parent above;
                          // [object-fit:cover] has no Foundation token (core utility emits no CSS).
                          containerClass='[position:static] size-full'
                          imgClassName='size-full [object-fit:cover]'
                        />
                      </div>
                    ) : undefined
                  }
                  trailing={
                    statusPresentation != null ? (
                      <Badge
                        label={translate(statusPresentation.labelKey)}
                        variant={statusPresentation.variant}
                        size='Small'
                        shape='Pill'
                      />
                    ) : undefined
                  }
                />
              );
            })}
          </Menu>
        </Dropdown>
        {registeredCountText && !disabled && !showQuotaExceededError && (
          <div className='text-body-medium content-muted'>{registeredCountText}</div>
        )}
        {scheduleWindowText && (
          <div className='flex items-center gap-xsmall radius-medium bg-shift-200 padding-[12px] margin-top-[5px]'>
            <Icon name='icon-regular-clock' size='Small' className='content-muted shrink-0' />
            <span className='text-body-medium content-default'>{scheduleWindowText}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default LicensePicker;
