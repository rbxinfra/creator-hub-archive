import { useMemo, useState, type CSSProperties } from 'react';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Button, Icon, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { getUrl } from '@modules/miscellaneous/urls/www';
import ChildAgeBlockDialog from './ChildAgeBlockDialog';
import IneligibleDialog from './IneligibleDialog';
import MinorParentSetupDialog from './MinorParentSetupDialog';
import OnboardingDraftBanner from './OnboardingDraftBanner';
import styles from './OnboardingLandingPage.module.css';

export type AgeGroup = 'adult' | 'minor' | 'child';

export interface OnboardingLandingPageProps {
  onStart: () => void;
  onVerifyId?: () => void;
  ageGroup?: AgeGroup;
  isIneligible?: boolean;
  primaryActionLabel: string;
  primaryActionDisabled?: boolean;
  /** Shows the in-progress banner, whose Continue resumes through `onStart`. */
  hasApplicationInProgress?: boolean;
}

type ComparisonRow = {
  key: string;
  title: string;
  devex: string;
  wallet: string;
};

type FeatureCard = {
  key: string;
  icon: TTailwindIconClass;
  title: string;
  body: string;
};

type FaqItem = {
  key: string;
  question: string;
  answer: string;
};

type FutureCard = {
  key: string;
  title: string;
  body: string;
};

const HeroHeadingStyle: CSSProperties = {
  fontSize: 32,
  fontWeight: 700,
  lineHeight: '120%',
  letterSpacing: '-0.32px',
  margin: 0,
};

const CtaHeadingStyle: CSSProperties = {
  fontSize: 28,
  fontWeight: 700,
  lineHeight: '120%',
  letterSpacing: '-0.28px',
  margin: 0,
};

const BodyLargeStyle: CSSProperties = {
  fontSize: 16,
  fontWeight: 400,
  lineHeight: '22px',
  margin: 0,
};

const SectionHeadingStyle: CSSProperties = {
  fontSize: 24,
  fontWeight: 700,
  lineHeight: 'normal',
  letterSpacing: '-0.24px',
  margin: 0,
};

const HeaderTagBaseStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: 20,
  padding: '0 6px',
  borderRadius: 4,
  fontSize: 12,
  fontWeight: 600,
  lineHeight: '18px',
  whiteSpace: 'nowrap',
};

const TodayTagStyle: CSSProperties = {
  ...HeaderTagBaseStyle,
  backgroundColor: 'var(--color-shift-200, rgba(208, 217, 251, 0.08))',
  color: 'var(--color-content-emphasis)',
};

const NewTagStyle: CSSProperties = {
  ...HeaderTagBaseStyle,
  backgroundColor: 'var(--color-action-emphasis-background, #335fff)',
  color: 'var(--color-action-emphasis-foreground, #f7f7f8)',
};

const ComingSoonTagStyle: CSSProperties = {
  ...HeaderTagBaseStyle,
  backgroundColor: 'var(--color-shift-200, rgba(208, 217, 251, 0.08))',
  color: 'var(--color-content-emphasis)',
};

const OnboardingLandingPage = ({
  onStart,
  onVerifyId,
  ageGroup = 'adult',
  isIneligible = false,
  primaryActionLabel,
  primaryActionDisabled = false,
  hasApplicationInProgress = false,
}: OnboardingLandingPageProps) => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isMinorDialogOpen, setIsMinorDialogOpen] = useState(false);
  const [isChildDialogOpen, setIsChildDialogOpen] = useState(false);
  const [isIneligibleDialogOpen, setIsIneligibleDialogOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const copy = useMemo(
    () => ({
      loading: tPendingTranslation(
        'Loading wallet setup',
        'Accessible label while the wallet landing translations load.',
        translationKey('Label.WalletLandingLoading', TranslationNamespace.Wallet),
      ),
      heroTitlePrefix: tPendingTranslation(
        'Get your earnings with',
        'First line of the Roblox Wallet onboarding landing heading.',
        translationKey('Heading.WalletLandingPrefix', TranslationNamespace.Wallet),
      ),
      walletName: tPendingTranslation(
        'Roblox Wallet',
        'Roblox Wallet product name in the onboarding landing heading.',
        translationKey('Label.RobloxWalletName', TranslationNamespace.Wallet),
      ),
      heroBody: tPendingTranslation(
        'Apply today with $0 fee',
        'Short description beneath the Roblox Wallet landing heading.',
        translationKey('Description.ApplyNoFee', TranslationNamespace.Wallet),
      ),
      learnMore: tPendingTranslation(
        'Learn more',
        'Button that scrolls to the Roblox Wallet comparison.',
        translationKey('Action.ViewWalletComparison', TranslationNamespace.Wallet),
      ),
      heroFootnoteLine1: tPendingTranslation(
        'Once set up, you can cash out your existing',
        'First line of supporting text beneath the Roblox Wallet landing actions.',
        translationKey('Description.CashOutExistingLine1', TranslationNamespace.Wallet),
      ),
      heroFootnoteLine2: tPendingTranslation(
        'Robux earnings directly into USD.',
        'Second line of supporting text beneath the Roblox Wallet landing actions.',
        translationKey('Description.CashOutExistingLine2', TranslationNamespace.Wallet),
      ),
      comparisonTitle: tPendingTranslation(
        'See the difference for yourself',
        'Heading above the DevEx and Roblox Wallet comparison.',
        translationKey('Heading.WalletComparison', TranslationNamespace.Wallet),
      ),
      comparisonCategory: tPendingTranslation(
        'Comparison category',
        'Accessible label for the comparison row heading column.',
        translationKey('Label.ComparisonCategory', TranslationNamespace.Wallet),
      ),
      devex: tPendingTranslation(
        'DevEx',
        'Heading for the DevEx comparison column.',
        translationKey('Label.DevEx', TranslationNamespace.Wallet),
      ),
      wallet: tPendingTranslation(
        'Roblox Wallet',
        'Heading for the Roblox Wallet comparison column.',
        translationKey('Heading.WalletComparisonColumn', TranslationNamespace.Wallet),
      ),
      today: tPendingTranslation(
        'Today',
        'Badge indicating the current DevEx experience.',
        translationKey('Label.Today', TranslationNamespace.Wallet),
      ),
      newLabel: tPendingTranslation(
        'New',
        'Badge indicating the new Roblox Wallet experience.',
        translationKey('Label.New', TranslationNamespace.Wallet),
      ),
      rows: [
        {
          key: 'currency',
          title: tPendingTranslation(
            'Currency',
            'Label for the currency comparison row.',
            translationKey('Label.Currency', TranslationNamespace.Wallet),
          ),
          devex: tPendingTranslation(
            'Robux',
            'DevEx currency in the wallet comparison.',
            translationKey('Value.DevExCurrency', TranslationNamespace.Wallet),
          ),
          wallet: tPendingTranslation(
            'USD',
            'Roblox Wallet currency in the wallet comparison.',
            translationKey('Value.WalletCurrency', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'cashOutTime',
          title: tPendingTranslation(
            'Cash out time',
            'Label for the cash out time comparison row.',
            translationKey('Label.CashOutTime', TranslationNamespace.Wallet),
          ),
          devex: tPendingTranslation(
            '7-14 days',
            'DevEx cash out time in the wallet comparison.',
            translationKey('Value.DevExCashOutTime', TranslationNamespace.Wallet),
          ),
          wallet: tPendingTranslation(
            '1 business day',
            'Roblox Wallet cash out time in the wallet comparison.',
            translationKey('Value.WalletCashOutTime', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'minimumWithdrawal',
          title: tPendingTranslation(
            'Minimal withdrawal',
            'Label for the minimum withdrawal comparison row.',
            translationKey('Label.MinimumWithdrawal', TranslationNamespace.Wallet),
          ),
          devex: tPendingTranslation(
            '$105',
            'DevEx minimum withdrawal in the wallet comparison.',
            translationKey('Value.DevExMinimumWithdrawal', TranslationNamespace.Wallet),
          ),
          wallet: tPendingTranslation(
            'Low minimum',
            'Roblox Wallet minimum withdrawal in the wallet comparison.',
            translationKey('Value.WalletMinimumWithdrawal', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'payoutSchedule',
          title: tPendingTranslation(
            'Payout schedule',
            'Label for the payout schedule comparison row.',
            translationKey('Label.PayoutSchedule', TranslationNamespace.Wallet),
          ),
          devex: tPendingTranslation(
            'Monthly',
            'DevEx payout schedule in the wallet comparison.',
            translationKey('Value.DevExPayoutSchedule', TranslationNamespace.Wallet),
          ),
          wallet: tPendingTranslation(
            'Every day',
            'Roblox Wallet payout schedule in the wallet comparison.',
            translationKey('Value.WalletPayoutSchedule', TranslationNamespace.Wallet),
          ),
        },
      ] satisfies ComparisonRow[],
      earnSmarterTitle: tPendingTranslation(
        'Everything you need to earn smarter',
        'Heading above the Roblox Wallet feature cards.',
        translationKey('Heading.EarnSmarter', TranslationNamespace.Wallet),
      ),
      features: [
        {
          key: 'dailyPayout',
          icon: 'icon-regular-clock',
          title: tPendingTranslation(
            'Get paid everyday',
            'Title of the daily Roblox Wallet payout feature.',
            translationKey('Feature.DailyPayout.Title', TranslationNamespace.Wallet),
          ),
          body: tPendingTranslation(
            'Your sales turn into real cash automatically, once a day, no waiting for a monthly cycle.',
            'Description of the daily Roblox Wallet payout feature.',
            translationKey('Feature.DailyPayout.Body', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'fastCashOut',
          icon: 'icon-regular-building-bank',
          title: tPendingTranslation(
            'Cash out in a flash',
            'Title of the fast Roblox Wallet cash out feature.',
            translationKey('Feature.FastCashout.Title', TranslationNamespace.Wallet),
          ),
          body: tPendingTranslation(
            'Send money to your bank whenever you want, with fast ACH transfers and a low minimum.',
            'Description of the fast Roblox Wallet cash out feature.',
            translationKey('Feature.FastCashout.Body', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'payoutTracking',
          icon: 'icon-regular-chart-scatter-plot',
          title: tPendingTranslation(
            'See the full picture',
            'Title of the Roblox Wallet payout tracking feature.',
            translationKey('Feature.PayoutTracking.Title', TranslationNamespace.Wallet),
          ),
          body: tPendingTranslation(
            'Track every payout and sale in one place. Filter, sort, or export the data however you need it.',
            'Description of the Roblox Wallet payout tracking feature.',
            translationKey('Feature.PayoutTracking.Body', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'creatorHub',
          icon: 'icon-regular-tilt',
          title: tPendingTranslation(
            'All inside Creator Hub',
            'Title of the Creator Hub integration feature.',
            translationKey('Feature.CreatorHub.Title', TranslationNamespace.Wallet),
          ),
          body: tPendingTranslation(
            'No extra apps or logins; manage your money right where you already manage your creations.',
            'Description of the Creator Hub integration feature.',
            translationKey('Feature.CreatorHub.Body', TranslationNamespace.Wallet),
          ),
        },
      ] satisfies FeatureCard[],
      faqTitle: tPendingTranslation(
        'Frequently asked questions',
        'Heading above the Roblox Wallet frequently asked questions.',
        translationKey('Heading.WalletFaq', TranslationNamespace.Wallet),
      ),
      faqItems: [
        {
          key: 'eligibility',
          question: tPendingTranslation(
            'Who can open a Roblox Wallet today?',
            'Frequently asked question about Roblox Wallet eligibility.',
            translationKey('Faq.Eligibility.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            "Creator Wallets are rolling out gradually. If you're eligible, you'll see the option to set one up right here.",
            'Answer explaining current Roblox Wallet eligibility.',
            translationKey('Faq.Eligibility.Answer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'existingRobux',
          question: tPendingTranslation(
            "What happens to Robux I've already earned?",
            'Frequently asked question about existing Robux earnings.',
            translationKey('Faq.ExistingRobux.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            "Your existing Robux balance stays exactly where it is — setting up a Creator Wallet doesn't move or change it.",
            'Answer explaining how wallet setup affects existing Robux.',
            translationKey('Faq.ExistingRobux.Answer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'optional',
          question: tPendingTranslation(
            'Do I have to switch?',
            'Frequently asked question about whether Roblox Wallet is optional.',
            translationKey('Faq.Optional.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            "No. Creator Wallets are optional, and you can keep using DevEx for as long as it's available.",
            'Answer explaining that Roblox Wallet is optional.',
            translationKey('Faq.Optional.Answer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'groupPayments',
          question: tPendingTranslation(
            'How does this affect paying my group or team?',
            'Frequently asked question about group and team payments.',
            translationKey('Faq.GroupPayments.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            'Group and team payouts continue to work the way they do today. More tools for splitting payments are coming soon.',
            'Answer explaining how Roblox Wallet affects group and team payments.',
            translationKey('Faq.GroupPayments.Answer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'devexSunset',
          question: tPendingTranslation(
            'When is DevEx going away?',
            'Frequently asked question about the future of DevEx.',
            translationKey('Faq.DevExSunset.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            "DevEx isn't going away right now. We'll give plenty of notice before making any changes.",
            'Answer explaining the current future of DevEx.',
            translationKey('Faq.DevExSunset.Answer', TranslationNamespace.Wallet),
          ),
        },
      ] satisfies FaqItem[],
      whatsNextTitle: tPendingTranslation(
        "What's next",
        'Heading above planned Roblox Wallet features.',
        translationKey('Heading.WhatsNext', TranslationNamespace.Wallet),
      ),
      comingSoon: tPendingTranslation(
        'Coming soon',
        'Badge shown on planned Roblox Wallet features.',
        translationKey('Label.ComingSoon', TranslationNamespace.Wallet),
      ),
      futureCards: [
        {
          key: 'groups',
          title: tPendingTranslation(
            'For groups & businesses',
            'Title of the planned groups and businesses wallet feature.',
            translationKey('Future.Groups.Title', TranslationNamespace.Wallet),
          ),
          body: tPendingTranslation(
            'Studios will be able to open a Wallet, with better tools for splitting and sending payments.',
            'Description of the planned groups and businesses wallet feature.',
            translationKey('Future.Groups.Body', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'availability',
          title: tPendingTranslation(
            'More creators, more places',
            'Title of the planned wallet availability expansion.',
            translationKey('Future.Availability.Title', TranslationNamespace.Wallet),
          ),
          body: tPendingTranslation(
            "We're bringing Creator Wallets to more countries, and to creators 13+, over time.",
            'Description of the planned wallet availability expansion.',
            translationKey('Future.Availability.Body', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'card',
          title: tPendingTranslation(
            'Your own card',
            'Title of the planned Roblox Wallet card feature.',
            translationKey('Future.Card.Title', TranslationNamespace.Wallet),
          ),
          body: tPendingTranslation(
            'Spend your earnings directly in the real world with a personalized Creator Wallet card.',
            'Description of the planned Roblox Wallet card feature.',
            translationKey('Future.Card.Body', TranslationNamespace.Wallet),
          ),
        },
      ] satisfies FutureCard[],
      finalCtaTitle: tPendingTranslation(
        'Ready to get paid your way?',
        'Heading in the final Roblox Wallet call to action.',
        translationKey('Heading.ReadyToGetPaid', TranslationNamespace.Wallet),
      ),
      viewAnnouncement: tPendingTranslation(
        'View full announcement',
        'Link to the full Roblox Wallet announcement.',
        translationKey('Action.ViewWalletAnnouncement', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
  const handleSetUp = () => {
    if (isIneligible) {
      setIsIneligibleDialogOpen(true);
      return;
    }
    switch (ageGroup) {
      case 'adult':
        onStart();
        break;
      case 'minor':
        setIsMinorDialogOpen(true);
        break;
      case 'child':
        setIsChildDialogOpen(true);
        break;
      default:
        onStart();
    }
  };

  if (!ready) {
    return (
      <div className='flex justify-center padding-xlarge'>
        <ProgressCircle variant='Indeterminate' size='Large' ariaLabel={copy.loading} />
      </div>
    );
  }

  return (
    <div id='landing-page-root' className={styles.landingRoot}>
      {hasApplicationInProgress && (
        <OnboardingDraftBanner
          onContinue={onStart}
          className={styles.draftBanner}
          dialogOverlayClassName={styles.dialogOverlay}
        />
      )}
      <section className={styles.heroPanel}>
        <div className={styles.heroOrb} />
        <div className={styles.heroContent}>
          <div className='flex flex-col items-center' style={{ gap: 12 }}>
            <h1 className={styles.bannerContentEmphasis} style={HeroHeadingStyle}>
              <span>{copy.heroTitlePrefix}</span>
              <br />
              <span>{copy.walletName}</span>
            </h1>
            <p className={styles.bannerContentEmphasis} style={BodyLargeStyle}>
              {copy.heroBody}
            </p>
          </div>
          <div className='flex flex-col items-center' style={{ gap: 12 }}>
            <div className={styles.heroButtonGroup}>
              <Button
                variant='Emphasis'
                size='Medium'
                onClick={handleSetUp}
                isDisabled={primaryActionDisabled}
                style={{ flex: '1 1 0%' }}>
                {primaryActionLabel}
              </Button>
              <Button
                asChild
                variant='Standard'
                size='Medium'
                className={styles.bannerSecondaryButton}
                style={{ flex: '1 1 0%' }}>
                <a href='#wallet-comparison'>
                  <span className={styles.bannerContentEmphasis}>{copy.learnMore}</span>
                </a>
              </Button>
            </div>
            <p className={`text-body-small ${styles.bannerContentEmphasis}`} style={{ margin: 0 }}>
              <span>{copy.heroFootnoteLine1}</span>
              <br />
              <span>{copy.heroFootnoteLine2}</span>
            </p>
          </div>
        </div>
      </section>

      <div className={styles.sections}>
        <section id='wallet-comparison' className={styles.narrowSection}>
          <h2 className='content-emphasis text-align-x-center' style={SectionHeadingStyle}>
            {copy.comparisonTitle}
          </h2>
          <div className={styles.comparisonTableFrame}>
            <table className={styles.comparisonTable}>
              <thead>
                <tr>
                  <th aria-label={copy.comparisonCategory} className={styles.comparisonLabelCell} />
                  <th className={styles.comparisonValueCell} scope='col' aria-label={copy.devex}>
                    <span className='flex items-center justify-center' style={{ gap: 8 }}>
                      <span>{copy.devex}</span>
                      <span style={TodayTagStyle}>{copy.today}</span>
                    </span>
                  </th>
                  <th className={styles.walletColumn} scope='col' aria-label={copy.wallet}>
                    <span className='flex items-center justify-center' style={{ gap: 8 }}>
                      <span>{copy.wallet}</span>
                      <span style={NewTagStyle}>{copy.newLabel}</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {copy.rows.map((row) => (
                  <tr key={row.key}>
                    <th className={styles.comparisonLabelCell} scope='row'>
                      <span className='flex items-center' style={{ gap: 4 }}>
                        <span className='text-title-small content-emphasis'>{row.title}</span>
                        <Icon
                          name='icon-regular-circle-i'
                          size='Small'
                          className='content-emphasis'
                        />
                      </span>
                    </th>
                    <td className={styles.comparisonValueCell}>
                      <span className='content-default'>{row.devex}</span>
                    </td>
                    <td className={styles.walletColumn}>
                      <span className='content-emphasis'>{row.wallet}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.narrowSection}>
          <h2 className='content-emphasis text-align-x-center' style={SectionHeadingStyle}>
            {copy.earnSmarterTitle}
          </h2>
          <div className={styles.featureGrid}>
            {copy.features.map((card) => (
              <div key={card.key} className={styles.featureCard}>
                <div className={styles.iconTile}>
                  <Icon name={card.icon} size='XLarge' className='content-emphasis' />
                </div>
                <span className='text-title-medium content-emphasis'>{card.title}</span>
                <p className='text-body-medium content-default' style={{ margin: 0 }}>
                  {card.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.narrowSection}>
          <h2 className='content-emphasis text-align-x-center' style={SectionHeadingStyle}>
            {copy.faqTitle}
          </h2>
          <div className={styles.faqAccordion}>
            {copy.faqItems.map((item, index) => (
              <div key={item.key} className={styles.faqItem}>
                {/* oxlint-disable-next-line react/forbid-elements -- Preserve the original landing-page accordion DOM and exact row geometry. */}
                <button
                  type='button'
                  className={styles.faqTrigger}
                  aria-expanded={openFaqIndex === index}
                  onClick={() => setOpenFaqIndex(openFaqIndex === index ? null : index)}>
                  <span className='text-title-small content-default'>{item.question}</span>
                  <Icon
                    name='icon-regular-chevron-large-down'
                    size='Medium'
                    className='content-default'
                    style={{
                      transform: openFaqIndex === index ? 'rotate(180deg)' : undefined,
                      transition: 'transform 120ms ease',
                    }}
                  />
                </button>
                {openFaqIndex === index && (
                  <div className={styles.faqContent}>
                    <p
                      className='content-default'
                      style={{
                        fontSize: 14,
                        fontWeight: 400,
                        lineHeight: '20px',
                        margin: 0,
                      }}>
                      {item.answer}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className={styles.wideSection}>
          <h2 className='content-emphasis text-align-x-center' style={SectionHeadingStyle}>
            {copy.whatsNextTitle}
          </h2>
          <div className={styles.whatsNextGrid}>
            {copy.futureCards.map((card) => (
              <div key={card.key} className={styles.whatsNextCard}>
                <span style={ComingSoonTagStyle}>{copy.comingSoon}</span>
                <div className='flex flex-col' style={{ gap: 12 }}>
                  <span className='text-heading-small content-emphasis'>{card.title}</span>
                  <p className='text-body-medium content-emphasis' style={{ margin: 0 }}>
                    {card.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className={styles.bottomCtaPanel}>
        <div className={styles.bottomCtaOrb} />
        <div className={styles.bottomCtaContent}>
          <div className='flex flex-col items-center' style={{ gap: 12 }}>
            <h2 className={styles.bannerContentEmphasis} style={CtaHeadingStyle}>
              {copy.finalCtaTitle}
            </h2>
            <p className={styles.bannerContentEmphasis} style={BodyLargeStyle}>
              {copy.heroBody}
            </p>
          </div>
          <div className='flex flex-col' style={{ gap: 16, width: 263 }}>
            <Button
              variant='Emphasis'
              size='Medium'
              onClick={handleSetUp}
              isDisabled={primaryActionDisabled}
              style={{ width: '100%' }}>
              {primaryActionLabel}
            </Button>
            <Button asChild variant='Utility' size='Medium' style={{ width: '100%' }}>
              <a href={getUrl()} target='_blank' rel='noreferrer'>
                <span className={styles.bannerContentEmphasis}>{copy.viewAnnouncement}</span>
              </a>
            </Button>
          </div>
        </div>
      </section>

      <MinorParentSetupDialog
        open={isMinorDialogOpen}
        onOpenChange={setIsMinorDialogOpen}
        onVerifyId={onVerifyId}
        overlayClassName={styles.dialogOverlay}
      />
      <ChildAgeBlockDialog
        open={isChildDialogOpen}
        onOpenChange={setIsChildDialogOpen}
        overlayClassName={styles.dialogOverlay}
      />
      <IneligibleDialog
        open={isIneligibleDialogOpen}
        onOpenChange={setIsIneligibleDialogOpen}
        overlayClassName={styles.dialogOverlay}
      />
    </div>
  );
};

export default OnboardingLandingPage;
