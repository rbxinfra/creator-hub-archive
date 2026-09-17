import { useMemo } from 'react';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import Accordion from './subcomponents/Accordion';
import AccordionItem from './subcomponents/AccordionItem';

const CheckItem = ({ children }: { children: React.ReactNode }) => (
  <div className='flex items-center' style={{ gap: 8 }}>
    <Icon
      name='icon-regular-check'
      size='Medium'
      className='content-default'
      style={{ flexShrink: 0 }}
    />
    <span className='text-body-small content-default' style={{ flex: 1, wordWrap: 'break-word' }}>
      {children}
    </span>
  </div>
);

const OnboardingPreparationScreen = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'Personal information',
        'Heading for the personal information needed during wallet onboarding.',
        translationKey('Heading.PersonalInformationNeeded', TranslationNamespace.Wallet),
      ),
      items: [
        tPendingTranslation(
          'Government ID',
          'Required document listed before wallet onboarding.',
          translationKey('Label.GovernmentId', TranslationNamespace.Wallet),
        ),
        tPendingTranslation(
          'SSN or ITIN',
          'Required tax identifier listed before wallet onboarding.',
          translationKey('Label.TaxIdentifier', TranslationNamespace.Wallet),
        ),
        tPendingTranslation(
          'Contact information: residential address, email, and phone number',
          'Required contact information listed before wallet onboarding.',
          translationKey('Label.ContactInformationNeeded', TranslationNamespace.Wallet),
        ),
      ],
    }),
    [tPendingTranslation],
  );

  return (
    <div
      className='flex flex-col'
      style={{ gap: 24, maxWidth: 561, width: '100%', paddingTop: 24 }}>
      <Accordion style={{ width: '100%' }}>
        <AccordionItem title={copy.title} defaultExpanded>
          <div className='flex flex-col' style={{ gap: 12, width: '100%' }}>
            {copy.items.map((item) => (
              <CheckItem key={item}>{item}</CheckItem>
            ))}
          </div>
        </AccordionItem>
      </Accordion>
    </div>
  );
};

export default OnboardingPreparationScreen;
