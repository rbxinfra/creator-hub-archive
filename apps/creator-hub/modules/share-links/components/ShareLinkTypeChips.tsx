import type { FunctionComponent } from 'react';
import { Chip, clsx } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ShareLinkType from './ShareLinkType';

type TShareLinkTypeChipsProps = {
  value: ShareLinkType;
  onChange: (value: ShareLinkType) => void;
  className?: string;
};

const ShareLinkTypeChips: FunctionComponent<TShareLinkTypeChipsProps> = ({
  value,
  onChange,
  className,
}) => {
  const { translateWithNamespace, translate } = useTranslation();

  const options = [
    {
      type: ShareLinkType.Experience,
      label: translateWithNamespace(
        TranslationNamespace.Creations,
        'Label.ExperienceAffiliateLinks',
      ),
    },
    {
      type: ShareLinkType.Marketplace,
      label: translateWithNamespace(
        TranslationNamespace.Creations,
        'Label.MarketplaceAffiliateLinks',
      ),
    },
  ];

  return (
    <fieldset
      aria-label={translate('Label.ShareLinkType')}
      className={clsx(
        'flex wrap items-center gap-small stroke-none margin-none padding-none [min-inline-size:auto]',
        className,
      )}>
      {options.map((option) => (
        <Chip
          key={option.type}
          text={option.label}
          size='Medium'
          isChecked={value === option.type}
          onCheckedChange={(checked) => {
            if (checked) {
              onChange(option.type);
            }
          }}
        />
      ))}
    </fieldset>
  );
};

export default withTranslation(ShareLinkTypeChips, [
  TranslationNamespace.Creations,
  TranslationNamespace.ShareLinksManagement,
]);
