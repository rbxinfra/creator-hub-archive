import type { FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import type {
  CreatorType,
  HydratedListAgreementResponse,
} from '@rbx/client-content-licensing-api/v1';
import { AgreementStatus } from '@rbx/client-content-licensing-api/v1';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Badge, Dropdown, Link, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ReturnPolicy, Thumbnail2d, ThumbnailTypes, AssetThumbnailSize } from '@rbx/thumbnails';
import { formatRoyaltyRate } from '@modules/licenses/utils/format';
import useSelectableLicenseAgreements from '../hooks/useSelectableLicenseAgreements';

// Creator Hub IP-licensing docs (https://create.roblox.com/docs/ip-licensing).
const LICENSE_LEARN_MORE_PATH = '/docs/ip-licensing';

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
  selectedAgreement,
  onSelect,
  disabled = false,
}) => {
  const { translate } = useTranslation();

  const { agreements, isPending } = useSelectableLicenseAgreements({
    creatorType,
    creatorId,
    // No point fetching for an item that can no longer change its license.
    enabled: !disabled,
  });

  const isEmpty = !isPending && agreements.length === 0;
  // Keep the field visible (per design, licensing is surfaced to all creators) but inert
  // when there is nothing selectable or the item is already published.
  const isDisabled = disabled || isEmpty || isPending;

  // Display the brand / IP-listing name (e.g. "Nike"), per the Marketplace Licensing mock.
  const getAgreementName = useCallback(
    (agreement: HydratedListAgreementResponse): string =>
      agreement.listing?.name ?? agreement.license?.listingName ?? '',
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
      onSelect(optionAgreements.find((agreement) => agreement.id === value));
    },
    [optionAgreements, onSelect],
  );

  const helperText = useMemo(() => {
    if (disabled) {
      return translate('Message.LicenseFieldLockedAfterPublish');
    }
    if (isEmpty) {
      return translate('Message.NoEligibleLicenseAgreements');
    }
    return undefined;
  }, [disabled, isEmpty, translate]);

  return (
    <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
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
      <div>
        <Dropdown
          size='Large'
          ariaLabel={translate('Label.LicenseAgreements')}
          placeholder={translate('Placeholder.SelectLicenseAgreement')}
          value={selectedAgreement?.id ?? ''}
          onValueChange={handleValueChange}
          isDisabled={isDisabled}
          hint={helperText}>
          <Menu>
            {optionAgreements.map((agreement) => {
              const statusPresentation =
                agreement.status != null ? STATUS_PRESENTATION[agreement.status] : undefined;
              const thumbnailAssetId = agreement.listing?.thumbnailAssetIds?.[0];
              return (
                <MenuItem
                  key={agreement.id ?? ''}
                  value={agreement.id ?? ''}
                  title={getAgreementName(agreement)}
                  description={getRoyaltyText(agreement)}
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
      </div>
    </div>
  );
};

export default LicensePicker;
