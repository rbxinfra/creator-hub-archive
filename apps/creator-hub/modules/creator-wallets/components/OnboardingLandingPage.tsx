import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  Badge,
  Button,
  ContextBanner,
  Icon,
  Link as FoundationLink,
  ProgressCircle,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  VisuallyHidden,
  type TButtonVariant,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { getSupportFormUrl } from '@modules/miscellaneous/urls/www';
import { useOnboardingAttemptTelemetry } from '../hooks/useOnboardingTelemetry';
import {
  logWalletBlockerViewed,
  logWalletFaqToggle,
  logWalletSupportLinkClick,
} from '../utils/walletTelemetry';
import ChildAgeBlockDialog from './ChildAgeBlockDialog';
import ContinueApplicationDialog from './ContinueApplicationDialog';
import MinorParentSetupDialog from './MinorParentSetupDialog';
import OnboardingDraftBanner from './OnboardingDraftBanner';
import styles from './OnboardingLandingPage.module.css';

export type AgeGroup = 'adult' | 'minor' | 'child';

export interface OnboardingLandingPageProps {
  onStart: () => void;
  onVerifyId?: () => void;
  ageGroup?: AgeGroup;
  primaryActionLabel: string;
  primaryActionDisabled?: boolean;
  /** Shows both calls to action as loading and disables them. */
  primaryActionLoading?: boolean;
  /** Makes both calls to action reload the onboarding status instead of starting setup. */
  onReload?: () => void;
  /** Turns both calls to action into links instead of starting setup. */
  primaryActionHref?: string;
  /** Shows both calls to action as a status badge instead of a button. */
  isPrimaryActionStatus?: boolean;
  /** Describes the creator's existing wallet instead of inviting them to apply. */
  hasWallet?: boolean;
  /**
   * Shows a Group Wallet coming soon hero instead of inviting the creator to apply, under a banner
   * linking to the eligibility FAQ.
   */
  isGroupWallet?: boolean;
  /** Tells a creator who can't apply yet that Roblox Wallet is rolling out in waves. */
  isIneligible?: boolean;
  /** Tells the creator their application was rejected and links them to support. */
  isRejected?: boolean;
  /** Tells the creator their application is in review. */
  isUnderReview?: boolean;
  /** Shows the in-progress banner, whose Continue resumes through `onStart`. */
  hasApplicationInProgress?: boolean;
  /**
   * Makes Get started ask whether to resume through `onStart` or discard the draft and call
   * `onStartNewApplication`. Only a saved draft can be discarded, so leave this off once KYC has
   * started without one.
   */
  hasSavedDraft?: boolean;
  onStartNewApplication: () => void;
  draftSavedAt?: Date;
  /** Called on every press of a call to action, before it acts. */
  onPrimaryActionClick?: () => void;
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
  list?: {
    intro: string;
    items: { key: string; text: string }[];
  };
  closing?: string;
};

type FutureCard = {
  key: string;
  title: string;
  body: string;
};

const EligibilityFaqKey = 'eligibility';

export const ELIGIBILITY_FAQ_HASH = '#faq-eligibility';

export const WALLET_ANNOUNCEMENT_URL =
  'https://devforum.roblox.com/t/introducing-roblox-wallet-and-card-get-paid-faster/4865505';

const SectionHeadingClassName = `text-heading-medium content-emphasis text-align-x-center margin-none ${styles.sectionHeading}`;

const CardGridClassName =
  'grid width-full gap-large max-[768px]:[grid-template-columns:minmax(0,1fr)]';

const CardClassName =
  'flex flex-col items-start gap-medium padding-xxlarge radius-large bg-shift-100';

interface CallToActionPanelProps {
  className: string;
  orbClassName: string;
  headingLevel: 'h1' | 'h2';
  heading: ReactNode;
  body?: string;
  primaryActionLabel: string;
  primaryActionDisabled: boolean;
  primaryActionLoading: boolean;
  primaryActionVariant: TButtonVariant;
  primaryActionHref?: string;
  isPrimaryActionStatus: boolean;
  onPrimaryAction: () => void;
  onPrimaryLinkClick?: () => void;
  announcementLabel: string;
}

const CallToActionPanel = ({
  className,
  orbClassName,
  headingLevel: HeadingTag,
  heading,
  body,
  primaryActionLabel,
  primaryActionDisabled,
  primaryActionLoading,
  primaryActionVariant,
  primaryActionHref,
  isPrimaryActionStatus,
  onPrimaryAction,
  onPrimaryLinkClick,
  announcementLabel,
}: CallToActionPanelProps) => (
  <section className={className}>
    <div className={orbClassName} />
    <div className='relative flex flex-col items-center gap-[var(--size-800)] text-align-x-center content-[var(--color-extended-white-100)] [z-index:1]'>
      <div className='flex flex-col items-center gap-medium'>
        <HeadingTag className={`text-heading-large margin-none ${styles.displayHeading}`}>
          {heading}
        </HeadingTag>
        {body !== undefined && <p className='text-body-large margin-none'>{body}</p>}
      </div>
      {isPrimaryActionStatus && (
        <Badge
          label={primaryActionLabel}
          icon='icon-filled-clock'
          variant='Standard'
          shape='Pill'
          className='color-mode-dark'
        />
      )}
      <div className='color-mode-dark flex flex-col gap-small width-[280px] max-width-full'>
        {!isPrimaryActionStatus && primaryActionHref === undefined && (
          <Button
            variant={primaryActionVariant}
            size='Medium'
            className='width-full'
            onClick={onPrimaryAction}
            isLoading={primaryActionLoading}
            isDisabled={primaryActionDisabled || primaryActionLoading}>
            {primaryActionLabel}
          </Button>
        )}
        {!isPrimaryActionStatus && primaryActionHref !== undefined && (
          <Button asChild variant={primaryActionVariant} size='Medium' className='width-full'>
            <Link
              href={primaryActionHref}
              className='[text-decoration:none]'
              onClick={onPrimaryLinkClick}>
              {primaryActionLabel}
            </Link>
          </Button>
        )}
        <Button
          asChild
          variant={isPrimaryActionStatus ? 'Standard' : 'Utility'}
          size='Medium'
          className='width-full'>
          <a href={WALLET_ANNOUNCEMENT_URL} target='_blank' rel='noreferrer'>
            <span className='content-[var(--color-extended-white-100)]'>{announcementLabel}</span>
          </a>
        </Button>
      </div>
    </div>
  </section>
);

const OnboardingLandingPage = ({
  onStart,
  onVerifyId,
  ageGroup = 'adult',
  primaryActionLabel,
  primaryActionDisabled = false,
  primaryActionLoading = false,
  onReload,
  primaryActionHref,
  isPrimaryActionStatus = false,
  hasWallet = false,
  isGroupWallet = false,
  isIneligible = false,
  isRejected = false,
  isUnderReview = false,
  hasApplicationInProgress = false,
  hasSavedDraft = false,
  onStartNewApplication,
  draftSavedAt,
  onPrimaryActionClick,
}: OnboardingLandingPageProps) => {
  const { ready, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const trackAttempt = useOnboardingAttemptTelemetry();
  const handleContactSupport = useCallback(
    () =>
      trackAttempt(logWalletSupportLinkClick, {
        entryPoint: 'landing_rejected',
        link: 'contact_support',
      }),
    [trackAttempt],
  );
  const [isMinorDialogOpen, setIsMinorDialogOpen] = useState(false);
  const [isChildDialogOpen, setIsChildDialogOpen] = useState(false);
  const [isContinueDialogOpen, setIsContinueDialogOpen] = useState(false);
  const copy = useMemo(
    () => ({
      loading: tPendingTranslation(
        'Loading wallet setup',
        'Accessible label while the wallet landing translations load.',
        translationKey('Label.WalletLandingLoading', TranslationNamespace.Wallet),
      ),
      heroTitlePrefix: tPendingTranslation(
        'Get your earnings faster with',
        'First line of the Roblox Wallet onboarding landing heading.',
        translationKey('Heading.WalletLandingPrefix', TranslationNamespace.Wallet),
      ),
      walletName: tPendingTranslation(
        'Roblox Wallet',
        'Roblox Wallet product name in the onboarding landing heading.',
        translationKey('Label.RobloxWalletName', TranslationNamespace.Wallet),
      ),
      groupWalletTitle: tPendingTranslation(
        'Group Wallet coming soon',
        'Heading on the Roblox Wallet landing page when viewing as a group, which cannot open a wallet yet.',
        translationKey('Heading.GroupWalletComingSoon', TranslationNamespace.Wallet),
      ),
      heroBody: tPendingTranslation(
        'Apply today with $0 fee',
        'Short description beneath the Roblox Wallet landing heading.',
        translationKey('Description.ApplyNoFee', TranslationNamespace.Wallet),
      ),
      walletOpenBody: tPendingTranslation(
        'You already have a Roblox Wallet.',
        'Short description beneath the Roblox Wallet landing headings for creators who already have a wallet.',
        translationKey('Description.WalletAlreadyOpen', TranslationNamespace.Wallet),
      ),
      rejectedBanner: tPendingTranslation(
        "We weren’t able to verify your information. Please contact our support team and we'll help you sort it out.",
        'Banner on the Roblox Wallet landing page when the creator’s wallet application was rejected.',
        translationKey('Description.WalletApplicationRejected', TranslationNamespace.Wallet),
      ),
      underReviewBanner: tPendingTranslation(
        "Your application is in review. We'll email you with updates, including if we need anything else from you.",
        'Explains what happens after a Roblox Wallet application is submitted.',
        translationKey('Description.WalletApplicationSubmitted', TranslationNamespace.Wallet),
      ),
      groupsIneligibleBanner: tPendingTranslation(
        'Groups and businesses, like LLCs, can’t open Roblox Wallet yet.',
        'Banner on the Roblox Wallet landing page for groups and businesses, which cannot open a wallet yet.',
        translationKey('Description.WalletGroupsIneligible', TranslationNamespace.Wallet),
      ),
      creatorIneligibleBanner: tPendingTranslation(
        'Roblox Wallet isn’t open to everyone yet. We’re rolling out in waves.',
        'Banner on the Roblox Wallet landing page for individual creators who cannot open a wallet yet.',
        translationKey('Description.WalletNotOpenToEveryone', TranslationNamespace.Wallet),
      ),
      viewEligibility: tPendingTranslation(
        'View eligibility',
        'Link in the Roblox Wallet ineligible banner that opens the eligibility question in the FAQ.',
        translationKey('Action.ViewWalletEligibility', TranslationNamespace.Wallet),
      ),
      contactSupport: tPendingTranslation(
        'Contact support',
        'Link in the rejected Roblox Wallet application banner that opens Roblox support.',
        translationKey('Action.ContactWalletSupport', TranslationNamespace.Wallet),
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
            '$5',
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
            'Every business day',
            'Roblox Wallet payout schedule in the wallet comparison.',
            translationKey('Value.WalletPayoutScheduleBusinessDay', TranslationNamespace.Wallet),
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
            'Get paid every day',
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
          key: EligibilityFaqKey,
          question: tPendingTranslation(
            'Who can open a Roblox Wallet today?',
            'Frequently asked question about Roblox Wallet eligibility.',
            translationKey('Faq.Eligibility.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            'Roblox Wallet is currently open to U.S. residents who are 18 or older and earn as independent creators (sole proprietors). Groups and incorporated businesses, like LLCs, can’t open one yet. We’re rolling out in waves, so you’ll get a notification when it’s your turn.',
            'Answer explaining who can open a Roblox Wallet today.',
            translationKey('Faq.Eligibility.SoleProprietorAnswer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'optional',
          question: tPendingTranslation(
            'Do I have to open a Roblox Wallet?',
            'Frequently asked question about whether opening a Roblox Wallet is required.',
            translationKey('Faq.Optional.OpenWalletQuestion', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            'No. If you don’t open a Wallet, you keep earning Robux the same way you do today. We do plan to retire DevEx in the U.S. in mid-2027, and after that, Earned Robux can’t be exchanged for USD. We’ll share the exact date well ahead of time. Once you open a Wallet, all new sales will be paid out in USD, every business day.',
            'Answer explaining that Roblox Wallet is optional and that DevEx will be retired in the U.S.',
            translationKey('Faq.Optional.DevExRetirementAnswer', TranslationNamespace.Wallet),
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
            'It stays in your account as Robux. You can keep exchanging it through DevEx under today’s rules, with the 30,000 Earned Robux minimum, until DevEx ends. Because you stop earning Robux once you open a Wallet, that balance won’t grow. The exception to this is sales already pending when you open your Wallet - these will be paid out in Robux. Only new sales after having a Wallet are paid out in USD.',
            'Answer explaining what happens to Robux earned before opening a Roblox Wallet.',
            translationKey('Faq.ExistingRobux.DevExBalanceAnswer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'groupEarnings',
          question: tPendingTranslation(
            'What if most of my earnings are in a group?',
            'Frequently asked question about creators whose earnings are mostly in a group.',
            translationKey('Faq.GroupEarnings.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            'Groups can’t open their own Wallet yet, so your group keeps earning Robux and paying people the same way it does today. When your group pays you after you open a Wallet, the money arrives in your Wallet as USD after a hold. The same goes for anyone on your team who has a Wallet, and everyone else still gets Robux. Wallets for groups and businesses are coming soon.',
            'Answer explaining how group earnings and payouts work with Roblox Wallet.',
            translationKey('Faq.GroupEarnings.Answer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'identityInfo',
          question: tPendingTranslation(
            'What information do I need to provide to apply for a Wallet?',
            'Frequently asked question about the identity information needed to apply for a Roblox Wallet.',
            translationKey('Faq.IdentityInfo.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            'Our financial partners require information to confirm your identity before you open a Wallet. This helps make sure the Wallet is set up in your name.',
            'First paragraph of the answer explaining why identity information is needed to apply for a Roblox Wallet.',
            translationKey('Faq.IdentityInfo.Answer', TranslationNamespace.Wallet),
          ),
          list: {
            intro: tPendingTranslation(
              'Depending on your situation, they may ask for:',
              'Introduces the bulleted list of identity information the financial partners may ask for in the Roblox Wallet FAQ.',
              translationKey('Faq.IdentityInfo.ListIntro', TranslationNamespace.Wallet),
            ),
            items: [
              {
                key: 'photoId',
                text: tPendingTranslation(
                  'A government-issued photo ID',
                  'Bulleted item in the Roblox Wallet FAQ listing identity information the financial partners may ask for.',
                  translationKey('Faq.IdentityInfo.PhotoId', TranslationNamespace.Wallet),
                ),
              },
              {
                key: 'personalDetails',
                text: tPendingTranslation(
                  'Your legal name, date of birth, address, and nationality',
                  'Bulleted item in the Roblox Wallet FAQ listing identity information the financial partners may ask for.',
                  translationKey('Faq.IdentityInfo.PersonalDetails', TranslationNamespace.Wallet),
                ),
              },
              {
                key: 'idNumber',
                text: tPendingTranslation(
                  'Your Social Security number (SSN) or another government-issued identification number',
                  'Bulleted item in the Roblox Wallet FAQ listing identity information the financial partners may ask for.',
                  translationKey('Faq.IdentityInfo.IdNumber', TranslationNamespace.Wallet),
                ),
              },
            ],
          },
          closing: tPendingTranslation(
            'Your information is handled by our financial partners in line with their privacy and security practices and used only for identity verification.',
            'Last paragraph of the answer explaining how identity information for a Roblox Wallet is handled.',
            translationKey('Faq.IdentityInfo.Privacy', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'closeWallet',
          question: tPendingTranslation(
            'Can I close my Wallet in the future?',
            'Frequently asked question about closing a Roblox Wallet.',
            translationKey('Faq.CloseWallet.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            'Yes. Just reach out to support, and we can initiate a Wallet closure. We will require identity verification, and for you to have moved your funds to another place. With your Wallet closed, you will go back to earning Robux. However, please note that this earned Robux is not DevExable anymore.',
            'Answer explaining how to close a Roblox Wallet and what happens to earnings afterwards.',
            translationKey('Faq.CloseWallet.Answer', TranslationNamespace.Wallet),
          ),
        },
        {
          key: 'moneySafety',
          question: tPendingTranslation(
            'Is my money safe?',
            'Frequently asked question about the safety of money in a Roblox Wallet.',
            translationKey('Faq.MoneySafety.Question', TranslationNamespace.Wallet),
          ),
          answer: tPendingTranslation(
            'Your Wallet is provided by our financial partner, Airwallex US, LLC, a licensed money transmitter. To protect your balance, 2-step verification has to be on before you can get paid or withdraw, and risky withdrawals trigger an extra security check. If your Roblox account is ever suspended or banned, money in your balances stays available for you to withdraw.',
            'Answer explaining how money in a Roblox Wallet is protected.',
            translationKey('Faq.MoneySafety.Answer', TranslationNamespace.Wallet),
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
            "We're bringing Roblox Wallets to more countries, and to creators 13+, over time.",
            'Description of the planned wallet availability expansion.',
            translationKey('Future.Availability.RobloxWalletBody', TranslationNamespace.Wallet),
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
            'Spend your earnings directly in the real world with a Roblox Wallet card.',
            'Description of the planned Roblox Wallet card feature.',
            translationKey('Future.Card.RobloxWalletCardBody', TranslationNamespace.Wallet),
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
  const [isEligibilityFaqOpen, setIsEligibilityFaqOpen] = useState(
    () => window.location.hash === ELIGIBILITY_FAQ_HASH,
  );
  const eligibilityFaqRef = useRef<HTMLDivElement>(null);
  const hasRevealedFromHashRef = useRef(false);
  const revealEligibilityFaq = useCallback(
    (wasOpen: boolean) => {
      eligibilityFaqRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (!wasOpen) {
        trackAttempt(logWalletFaqToggle, { faqKey: EligibilityFaqKey, isExpanded: true });
      }
    },
    [trackAttempt],
  );
  const faqToggleHandlers = useMemo(
    () =>
      Object.fromEntries(
        copy.faqItems.map(({ key }) => [
          key,
          (isExpanded: boolean) => {
            if (key === EligibilityFaqKey) {
              setIsEligibilityFaqOpen(isExpanded);
            }
            trackAttempt(logWalletFaqToggle, { faqKey: key, isExpanded });
          },
        ]),
      ),
    [copy.faqItems, trackAttempt],
  );
  const handleViewEligibility = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      window.history.replaceState(window.history.state, '', ELIGIBILITY_FAQ_HASH);
      setIsEligibilityFaqOpen(true);
      revealEligibilityFaq(isEligibilityFaqOpen);
      eligibilityFaqRef.current?.querySelector('button')?.focus({ preventScroll: true });
    },
    [isEligibilityFaqOpen, revealEligibilityFaq],
  );
  useEffect(() => {
    if (ready && !hasRevealedFromHashRef.current && window.location.hash === ELIGIBILITY_FAQ_HASH) {
      hasRevealedFromHashRef.current = true;
      revealEligibilityFaq(false);
    }
  }, [ready, revealEligibilityFaq]);
  // The hash only opens the question for the visit it was set in, not when the landing page remounts.
  useEffect(
    () => () => {
      if (window.location.hash === ELIGIBILITY_FAQ_HASH) {
        const { pathname, search } = window.location;
        window.history.replaceState(window.history.state, '', `${pathname}${search}`);
      }
    },
    [],
  );
  const handleSetUp = () => {
    onPrimaryActionClick?.();
    if (onReload) {
      onReload();
      return;
    }
    switch (ageGroup) {
      case 'adult':
        if (hasSavedDraft) {
          setIsContinueDialogOpen(true);
        } else {
          onStart();
        }
        break;
      case 'minor':
        trackAttempt(logWalletBlockerViewed, { reason: 'minor_parent_setup' });
        setIsMinorDialogOpen(true);
        break;
      case 'child':
        trackAttempt(logWalletBlockerViewed, { reason: 'under_18' });
        setIsChildDialogOpen(true);
        break;
      default:
        onStart();
    }
  };

  const primaryActionVariant: TButtonVariant = hasApplicationInProgress
    ? 'SoftEmphasis'
    : 'Emphasis';
  const callToActionBody = hasWallet ? copy.walletOpenBody : copy.heroBody;

  if (!ready) {
    return (
      <div className='flex justify-center padding-xlarge'>
        <ProgressCircle variant='Indeterminate' size='Large' ariaLabel={copy.loading} />
      </div>
    );
  }

  return (
    <div id='landing-page-root' className={styles.landingRoot}>
      {isRejected && (
        <ContextBanner
          variant='Emphasis'
          isAffixed
          className={styles.draftBanner}
          leading={<Icon name='icon-regular-circle-i' size='Medium' />}
          trailing={
            <FoundationLink
              href={getSupportFormUrl()}
              target='_blank'
              rel='noreferrer'
              size='Medium'
              color='Standard'
              underline='always'
              isExternal={false}
              onClick={handleContactSupport}>
              {copy.contactSupport}
            </FoundationLink>
          }>
          {copy.rejectedBanner}
        </ContextBanner>
      )}
      {(isGroupWallet || isIneligible) && (
        <ContextBanner
          variant='Emphasis'
          isAffixed
          className={styles.draftBanner}
          leading={<Icon name='icon-regular-circle-i' size='Medium' />}
          trailing={
            <FoundationLink
              href={ELIGIBILITY_FAQ_HASH}
              size='Medium'
              color='Standard'
              underline='always'
              isExternal={false}
              onClick={handleViewEligibility}>
              {copy.viewEligibility}
            </FoundationLink>
          }>
          {isGroupWallet ? copy.groupsIneligibleBanner : copy.creatorIneligibleBanner}
        </ContextBanner>
      )}
      {isUnderReview && (
        <ContextBanner
          variant='Emphasis'
          isAffixed
          className={styles.draftBanner}
          leading={<Icon name='icon-regular-circle-i' size='Medium' />}>
          {copy.underReviewBanner}
        </ContextBanner>
      )}
      {hasApplicationInProgress && (
        <OnboardingDraftBanner
          onContinue={onStart}
          className={styles.draftBanner}
          dialogOverlayClassName={styles.dialogOverlay}
        />
      )}
      <CallToActionPanel
        className={styles.heroPanel}
        orbClassName={styles.heroOrb}
        headingLevel='h1'
        heading={
          isGroupWallet ? (
            copy.groupWalletTitle
          ) : (
            <>
              <span>{copy.heroTitlePrefix}</span>
              <br />
              <span>{copy.walletName}</span>
            </>
          )
        }
        body={isGroupWallet ? undefined : callToActionBody}
        primaryActionLabel={primaryActionLabel}
        primaryActionDisabled={primaryActionDisabled}
        primaryActionLoading={primaryActionLoading}
        primaryActionVariant={primaryActionVariant}
        primaryActionHref={primaryActionHref}
        isPrimaryActionStatus={isPrimaryActionStatus}
        onPrimaryAction={handleSetUp}
        onPrimaryLinkClick={onPrimaryActionClick}
        announcementLabel={copy.viewAnnouncement}
      />

      <div className={styles.sections}>
        <section className={styles.narrowSection}>
          <h2 className={SectionHeadingClassName}>{copy.comparisonTitle}</h2>
          <div
            className={`width-full radius-large clip stroke-standard stroke-default ${styles.comparisonFrame}`}>
            <Table size='Medium' className={`[table-layout:fixed] ${styles.comparisonTable}`}>
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>
                    <VisuallyHidden>{copy.comparisonCategory}</VisuallyHidden>
                  </TableHeaderCell>
                  <TableHeaderCell align='center' aria-label={copy.devex}>
                    <span className='flex items-center gap-small'>
                      <span className='text-title-large content-default'>{copy.devex}</span>
                      <Badge label={copy.today} variant='Standard' size='Small' shape='Box' />
                    </span>
                  </TableHeaderCell>
                  <TableHeaderCell align='center' aria-label={copy.wallet} className='bg-shift-100'>
                    <span className='flex items-center gap-small'>
                      <span className='text-title-large content-emphasis'>{copy.wallet}</span>
                      <Badge label={copy.newLabel} variant='Emphasis' size='Small' shape='Box' />
                    </span>
                  </TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {copy.rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableHeaderCell scope='row'>
                      <span className='text-title-medium content-emphasis'>{row.title}</span>
                    </TableHeaderCell>
                    <TableCell align='center'>{row.devex}</TableCell>
                    <TableCell align='center' className='bg-shift-100'>
                      <span className='content-emphasis'>{row.wallet}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        <section className={styles.narrowSection}>
          <h2 className={SectionHeadingClassName}>{copy.earnSmarterTitle}</h2>
          <div className={`${CardGridClassName} [grid-template-columns:repeat(2,minmax(0,1fr))]`}>
            {copy.features.map((card) => (
              <div key={card.key} className={CardClassName}>
                <div className='flex items-center justify-center padding-large radius-medium bg-shift-100'>
                  <Icon name={card.icon} size='XLarge' className='content-emphasis' />
                </div>
                <h3 className='text-title-medium content-emphasis margin-none'>{card.title}</h3>
                <p className='text-body-medium content-default margin-none'>{card.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.narrowSection}>
          <h2 className={SectionHeadingClassName}>{copy.faqTitle}</h2>
          <Accordion
            size='Medium'
            isContained
            hasDivider
            className='radius-large clip stroke-standard stroke-emphasis'>
            {copy.faqItems.map((item) => (
              <AccordionItem
                key={item.key}
                ref={item.key === EligibilityFaqKey ? eligibilityFaqRef : undefined}
                isOpen={item.key === EligibilityFaqKey ? isEligibilityFaqOpen : undefined}
                onOpenChange={faqToggleHandlers[item.key]}>
                <AccordionItemTrigger className='!min-height-1500 !padding-x-xxlarge !padding-y-xlarge'>
                  {item.question}
                </AccordionItemTrigger>
                <AccordionItemContent className='padding-x-xxlarge'>
                  <div className='flex flex-col gap-large text-body-medium content-default'>
                    <p className='margin-none'>{item.answer}</p>
                    {item.list && (
                      <div>
                        <p className='margin-none'>{item.list.intro}</p>
                        <ul className='margin-none padding-left-xlarge [list-style-type:disc]'>
                          {item.list.items.map((listItem) => (
                            <li key={listItem.key}>{listItem.text}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {item.closing && <p className='margin-none'>{item.closing}</p>}
                  </div>
                </AccordionItemContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section className={styles.wideSection}>
          <h2 className={SectionHeadingClassName}>{copy.whatsNextTitle}</h2>
          <div className={`${CardGridClassName} [grid-template-columns:repeat(3,minmax(0,1fr))]`}>
            {copy.futureCards.map((card) => (
              <div key={card.key} className={`${CardClassName} justify-start min-height-[213px]`}>
                <Badge label={copy.comingSoon} variant='Standard' size='Small' shape='Box' />
                <div className='flex flex-col gap-medium'>
                  <h3 className='text-heading-small content-emphasis margin-none'>{card.title}</h3>
                  <p className='text-body-medium content-default margin-none'>{card.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {!isGroupWallet && (
        <CallToActionPanel
          className={styles.bottomCtaPanel}
          orbClassName={styles.bottomCtaOrb}
          headingLevel='h2'
          heading={copy.finalCtaTitle}
          body={callToActionBody}
          primaryActionLabel={primaryActionLabel}
          primaryActionDisabled={primaryActionDisabled}
          primaryActionLoading={primaryActionLoading}
          primaryActionVariant={primaryActionVariant}
          primaryActionHref={primaryActionHref}
          isPrimaryActionStatus={isPrimaryActionStatus}
          onPrimaryAction={handleSetUp}
          onPrimaryLinkClick={onPrimaryActionClick}
          announcementLabel={copy.viewAnnouncement}
        />
      )}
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
      <ContinueApplicationDialog
        open={isContinueDialogOpen}
        onOpenChange={setIsContinueDialogOpen}
        onContinue={onStart}
        onStartNewApplication={onStartNewApplication}
        draftSavedAt={draftSavedAt}
        overlayClassName={styles.dialogOverlay}
      />
    </div>
  );
};

export default OnboardingLandingPage;
