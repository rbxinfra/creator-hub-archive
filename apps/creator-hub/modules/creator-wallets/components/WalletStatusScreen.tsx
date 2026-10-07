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
}

const WalletStatusScreen = ({
  title,
  body,
  icon,
  actionLabel,
  actionHref,
  actionVariant = 'Standard',
}: WalletStatusScreenProps) => (
  <div className='flex width-full justify-center padding-xxlarge'>
    <div className='flex width-full max-width-[536px] flex-col items-center gap-xlarge padding-top-[128px] text-align-x-center'>
      <Icon name={icon} className='content-emphasis size-[48px]' />
      <div className='flex flex-col gap-medium'>
        <h1 className='text-heading-medium content-emphasis margin-none'>{title}</h1>
        <p className='text-body-large content-default margin-none'>{body}</p>
      </div>
      <Button asChild variant={actionVariant} size='Large' className='min-width-[168px]'>
        <Link href={actionHref} className='[text-decoration:none]'>
          {actionLabel}
        </Link>
      </Button>
    </div>
  </div>
);

export default WalletStatusScreen;
