import { useMemo } from 'react';
import { Alert, Divider, Icon } from '@rbx/foundation-ui';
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
      identityVerificationNotice: tPendingTranslation(
        'Our financial partners use this information for identity verification. Please ensure the name you enter matches that of your government ID.',
        'Notice on the Roblox Wallet preparation step that the information is used for identity verification and the name must match the government ID.',
        translationKey('Message.PrepareIdentityVerification', TranslationNamespace.Wallet),
      ),
      items: [
        {
          key: 'taxIdentifier',
          title: tPendingTranslation(
            'Your SSN',
            'Social Security Number a sole proprietor needs for Roblox Wallet setup.',
            translationKey('Label.PrepareSsn', TranslationNamespace.Wallet),
          ),
          description: tPendingTranslation(
            'Regulation requires we validate you with your Social Security Number. If you are a US Resident, you will have a SSN.',
            'Explains why a Social Security Number is needed for Roblox Wallet setup.',
            translationKey('Description.PrepareSsn', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'legalName',
          title: tPendingTranslation(
            'Your legal name or trading name',
            'Name a sole proprietor needs for Roblox Wallet setup.',
            translationKey('Label.PrepareLegalName', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'homeAddress',
          title: tPendingTranslation(
            'Your home address by default, unless you have filed differently with your local jurisdiction.',
            'Address a sole proprietor needs for Roblox Wallet setup.',
            translationKey('Label.PrepareHomeAddress', TranslationNamespace.Wallet),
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
      <Alert variant='Feedback' severity='Info' hasCloseAffordance={false}>
        {copy.identityVerificationNotice}
      </Alert>
      <ul className='flex flex-col gap-medium padding-xlarge margin-none radius-medium stroke-standard stroke-emphasis'>
        {copy.items.map((item, index) => (
          <li key={item.key} className='flex flex-col gap-medium'>
            {index > 0 && <Divider className='margin-left-[var(--size-700)]' />}
            <div className='flex gap-small'>
              <span className='flex size-500 shrink-0 items-center justify-center'>
                <Icon name='icon-regular-check' size='Small' className='content-default' />
              </span>
              <div className='flex flex-col gap-small'>
                <span className='text-body-medium content-default'>{item.title}</span>
                {item.description && (
                  <span className='text-body-small content-default'>{item.description}</span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </OnboardingStepLayout>
  );
};

export default PreparationStep;
