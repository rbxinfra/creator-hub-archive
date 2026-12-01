import Link from 'next/link';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Button, Icon } from '@rbx/foundation-ui';

interface WalletStatusScreenProps {
  title: string;
  body: string;
  icon: TTailwindIconClass;
  actionLabel: string;
  actionHref: string;
  actionVariant?: 'Emphasis' | 'Standard';
  /** Opens `actionHref` in a new tab, for pages outside Creator Hub such as Roblox support. */
  isActionExternal?: boolean;
  actionWidth?: 'Default' | 'Wide';
  onAction?: () => void;
}

const WalletStatusScreen = ({
  title,
  body,
  icon,
  actionLabel,
  actionHref,
  actionVariant = 'Standard',
  isActionExternal = false,
  actionWidth = 'Default',
  onAction,
}: WalletStatusScreenProps) => (
  <div className='flex width-full flex-col items-center'>
    <div className='flex width-full justify-center padding-x-[var(--size-800)] padding-y-[160px]'>
      <div className='flex width-full max-width-[536px] flex-col items-center gap-xxlarge text-align-x-center'>
        <Icon name={icon} className='content-emphasis !size-[48px]' />
        <div className='flex flex-col gap-medium'>
          <h1 className='text-heading-medium content-emphasis margin-none'>{title}</h1>
          <p className='text-body-large content-default margin-none'>{body}</p>
        </div>
        <Button
          asChild
          variant={actionVariant}
          size='Large'
          className={actionWidth === 'Wide' ? 'min-width-[200px]' : 'min-width-[168px]'}>
          {isActionExternal ? (
            <a
              href={actionHref}
              target='_blank'
              rel='noopener noreferrer'
              className='[text-decoration:none]'
              onClick={onAction}>
              {actionLabel}
            </a>
          ) : (
            <Link href={actionHref} className='[text-decoration:none]' onClick={onAction}>
              {actionLabel}
            </Link>
          )}
        </Button>
      </div>
    </div>
  </div>
);

export default WalletStatusScreen;
