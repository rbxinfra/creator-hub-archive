import { type CSSProperties, type FunctionComponent, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { RobuxIcon, Skeleton } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useWorkspaceRobuxBalance } from '@modules/creator-wallets/hooks/useWorkspaceRobuxBalance';
import ThemedImage from '@modules/miscellaneous/components/ThemedImage';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import CashAnalyticsIllustrationDark from '../../images/cashanalytics_dark.svg';
import CashAnalyticsIllustrationLight from '../../images/cashanalytics_light.svg';
import WalletCardCarousel, { WalletCardSlot } from '../WalletCardCarousel';

const WalletCardHeight = 222;
const BuyRobuxHref = `https://${process.env.robloxSiteDomain}/upgrades/robux?ctx=nav`;

const BalanceNumberStyle: CSSProperties = {
  fontFamily: 'var(--font-family-display)',
  fontWeight: 700,
  fontSize: 28,
  lineHeight: '32px',
  letterSpacing: '-0.24px',
};

const RobuxIconStyle: CSSProperties = {
  fontSize: 35,
};

const RobuxSkeletonStyle: CSSProperties = {
  borderRadius: '4px/6.7px',
  display: 'inline-block',
  transform: 'scale(1, 0.6)',
  verticalAlign: 'middle',
};

const WalletDollarStyle: CSSProperties = {
  fontFamily: 'var(--font-family-display)',
  fontWeight: 700,
  fontSize: 31,
  lineHeight: '36px',
};

const WalletPlaceholderStyle: CSSProperties = {
  fontFamily: 'var(--font-family-display)',
  fontWeight: 400,
  fontSize: 34,
  lineHeight: '39px',
  opacity: 0.4,
};

const svgHref = (value: unknown): string => (typeof value === 'string' ? value : '');

const UnverifiedOverviewView: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const workspaceRobuxBalance = useWorkspaceRobuxBalance();
  const formattedRobux = useMemo(
    () =>
      workspaceRobuxBalance.robux === null
        ? null
        : new Intl.NumberFormat().format(workspaceRobuxBalance.robux),
    [workspaceRobuxBalance.robux],
  );
  const retryRobuxBalance = useCallback(() => {
    workspaceRobuxBalance.refetch().catch(() => undefined);
  }, [workspaceRobuxBalance]);
  const previousCardLabel = tPendingTranslation(
    'Show previous wallet card',
    'Accessible label for the previous wallet summary card button.',
    translationKey('Action.PreviousWalletCard', TranslationNamespace.Wallet),
  );
  const nextCardLabel = tPendingTranslation(
    'Show next wallet card',
    'Accessible label for the next wallet summary card button.',
    translationKey('Action.NextWalletCard', TranslationNamespace.Wallet),
  );

  if (workspaceRobuxBalance.isError) {
    return <LoadError onReload={retryRobuxBalance} />;
  }

  return (
    <div className='flex width-full flex-col' style={{ gap: 32 }}>
      <WalletCardCarousel previousLabel={previousCardLabel} nextLabel={nextCardLabel}>
        <WalletCardSlot
          className='flex flex-col justify-between bg-shift-200 radius-large clip'
          style={{ height: WalletCardHeight, padding: 20 }}>
          <div className='flex flex-col gap-xsmall'>
            <span className='text-title-medium content-muted'>
              {tPendingTranslation(
                'Roblox Wallet',
                'Heading for the Roblox Wallet summary card.',
                translationKey('Heading.WalletSummaryCard', TranslationNamespace.Wallet),
              )}
            </span>
            <div className='flex items-center gap-xsmall'>
              <span className='content-emphasis' style={WalletDollarStyle}>
                $
              </span>
              <span className='content-emphasis' style={WalletPlaceholderStyle}>
                —
              </span>
            </div>
          </div>
          <div className='flex flex-col gap-medium'>
            <span className='text-body-medium content-default'>
              {tPendingTranslation(
                'Your earnings, deposited directly as USD',
                'Description of the Roblox Wallet shown before setup.',
                translationKey('Description.WalletEarningsUsd', TranslationNamespace.Wallet),
              )}
            </span>
            <Button asChild variant='Emphasis' size='Medium' className='width-full'>
              <Link href='/dashboard/roblox-cash'>
                {tPendingTranslation(
                  'Set up',
                  'Button that starts Roblox Wallet setup.',
                  translationKey('Action.OpenWalletSetup', TranslationNamespace.Wallet),
                )}
              </Link>
            </Button>
          </div>
        </WalletCardSlot>

        <WalletCardSlot
          className='flex flex-col justify-between bg-shift-200 radius-large clip'
          style={{ gap: 12, height: WalletCardHeight, padding: 20 }}>
          <div className='flex flex-col gap-small'>
            <span className='text-title-medium content-muted'>
              {tPendingTranslation(
                'Robux balance',
                'Heading for the current workspace Robux balance.',
                translationKey('Heading.RobuxBalance', TranslationNamespace.Wallet),
              )}
            </span>
            <div className='flex items-center gap-xsmall'>
              <RobuxIcon fontSize='large' style={RobuxIconStyle} />
              {workspaceRobuxBalance.isLoading ? (
                <Skeleton
                  animate
                  variant='text'
                  width={96}
                  height={28}
                  style={RobuxSkeletonStyle}
                />
              ) : (
                <span className='content-emphasis' style={BalanceNumberStyle}>
                  {formattedRobux ??
                    tPendingTranslation(
                      'Unavailable',
                      'Fallback shown when the Robux balance is unavailable.',
                      translationKey('Label.RobuxBalanceUnavailable', TranslationNamespace.Wallet),
                    )}
                </span>
              )}
            </div>
          </div>
          <div className='grid gap-small [grid-template-columns:repeat(2,minmax(0,1fr))]'>
            <Button asChild variant='Standard' size='Medium'>
              <Link href='/dashboard/devex'>
                {tPendingTranslation(
                  'Cash out',
                  'Button that opens DevEx cash out.',
                  translationKey('Action.CashOut', TranslationNamespace.Wallet),
                )}
              </Link>
            </Button>
            <Button asChild variant='Standard' size='Medium'>
              <Link href={BuyRobuxHref} target='_blank' rel='noopener noreferrer'>
                {tPendingTranslation(
                  'Buy Robux',
                  'Button that opens the Robux purchase page.',
                  translationKey('Action.BuyRobux', TranslationNamespace.Wallet),
                )}
              </Link>
            </Button>
          </div>
        </WalletCardSlot>
      </WalletCardCarousel>

      <div
        className='flex width-full flex-col items-center justify-center text-align-x-center stroke-standard stroke-emphasis radius-medium'
        style={{ boxSizing: 'border-box', gap: 24, padding: '32px 24px' }}>
        <ThemedImage
          lightSrc={svgHref(CashAnalyticsIllustrationLight)}
          darkSrc={svgHref(CashAnalyticsIllustrationDark)}
          alt=''
          style={{ height: 'auto', maxWidth: 266, opacity: 0.9, width: '100%' }}
        />
        <div className='flex width-full max-width-[548px] flex-col items-center gap-small'>
          <span className='text-heading-small content-emphasis'>
            {tPendingTranslation(
              'Access to business analytics and cash transactions',
              'Heading for the Roblox Wallet benefits panel.',
              translationKey('Heading.WalletBusinessBenefits', TranslationNamespace.Wallet),
            )}
          </span>
          <span className='text-body-medium content-emphasis'>
            {tPendingTranslation(
              'With Roblox Wallet, you can earn directly in USD and unlock automated payouts.',
              'Description of the Roblox Wallet benefits.',
              translationKey('Description.WalletBusinessBenefits', TranslationNamespace.Wallet),
            )}
          </span>
        </div>
        <Button asChild variant='Standard' size='Medium'>
          <Link href='/dashboard/roblox-cash'>
            {tPendingTranslation(
              'Learn more',
              'Button that opens more information about Roblox Wallet.',
              translationKey('Action.LearnMoreWalletOverview', TranslationNamespace.Wallet),
            )}
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default UnverifiedOverviewView;
