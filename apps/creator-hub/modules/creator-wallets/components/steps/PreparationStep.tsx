import { useMemo } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import OnboardingStepLayout from './OnboardingStepLayout';

interface PreparationStepProps {
  onBack: () => void;
  onContinue: () => void;
  onCancel: () => void;
}

interface PreparationItem {
  key: string;
  title: string;
  description?: string;
}

const PreparationStep = ({ onBack, onContinue, onCancel }: PreparationStepProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'For sole proprietors',
        'Heading of the Roblox Wallet setup step that lists what sole proprietors need.',
        translationKey('Heading.SoleProprietorPreparation', TranslationNamespace.Wallet),
      ),
      description: tPendingTranslation(
        'Before getting started, we recommend you have the following information in hand.',
        'Introduces the information a creator needs before Roblox Wallet identity verification.',
        translationKey('Description.SoleProprietorPreparation', TranslationNamespace.Wallet),
      ),
      items: [
        {
          key: 'taxIdentifier',
          title: tPendingTranslation(
            'Your SSN or ITIN',
            'Tax identifier a sole proprietor needs for Roblox Wallet setup.',
            translationKey('Label.PrepareTaxIdentifier', TranslationNamespace.Wallet),
          ),
          description: tPendingTranslation(
            "Regulation requires we validate you with either your Social Security Number, or Individual Taxpayer Identification Number. If you are a US Resident, you will have a SSN. If you're not eligible for an SSN, you will need to apply for an ITIN.",
            'Explains why a Social Security Number or ITIN is needed for Roblox Wallet setup.',
            translationKey('Description.PrepareTaxIdentifier', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'legalName',
          title: tPendingTranslation(
            'Your legal name or trading name',
            'Name a sole proprietor needs for Roblox Wallet setup.',
            translationKey('Label.PrepareLegalName', TranslationNamespace.Wallet),
          ),
          description: tPendingTranslation(
            'Your home address by default, unless you have filed differently with your local jurisdiction.',
            'Explains which address goes with the legal or trading name during Roblox Wallet setup.',
            translationKey('Description.PrepareLegalName', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'governmentId',
          title: tPendingTranslation(
            'Your government ID',
            'Identity document a sole proprietor needs for Roblox Wallet setup.',
            translationKey('Label.PrepareGovernmentId', TranslationNamespace.Wallet),
          ),
        },
      ] satisfies PreparationItem[],
    }),
    [tPendingTranslation],
  );

  return (
    <OnboardingStepLayout
      title={copy.title}
      description={copy.description}
      onBack={onBack}
      onContinue={onContinue}
      onCancel={onCancel}>
      <ul className='flex flex-col gap-large padding-[20px] margin-none radius-medium stroke-standard stroke-default'>
        {copy.items.map((item) => (
          <li key={item.key} className='flex gap-small'>
            <Icon name='icon-regular-check' size='Medium' className='content-default shrink-0' />
            <div className='flex flex-col gap-xxsmall'>
              <span className='text-title-medium content-emphasis'>{item.title}</span>
              {item.description && (
                <span className='text-body-medium content-default'>{item.description}</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </OnboardingStepLayout>
  );
};

export default PreparationStep;
