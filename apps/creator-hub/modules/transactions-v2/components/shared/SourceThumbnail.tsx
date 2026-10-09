import { type FC, useState } from 'react';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Icon, type TIconSize, Media } from '@rbx/foundation-ui';
import type { TransactionSource, TransactionSourceKind } from '../../types';
import RobloxSourceLogo from './RobloxSourceLogo';

const SourceIcons: Record<TransactionSourceKind, TTailwindIconClass> = {
  user: 'icon-regular-circle-person',
  group: 'icon-regular-circle-person',
  experience: 'icon-regular-controller',
  platform: 'icon-filled-tilt',
  beneficiary: 'icon-regular-building-bank',
  unknown: 'icon-regular-circle-question',
};

export type SourceThumbnailSize = 'Small' | 'Medium';

const SizeStyles: Record<
  SourceThumbnailSize,
  { box: string; background: string; icon: TIconSize; logo: string }
> = {
  Small: { box: 'size-500', background: 'bg-shift-300', icon: 'XSmall', logo: '!size-500' },
  Medium: { box: 'size-800', background: 'bg-shift-200', icon: 'Small', logo: '!size-800' },
};

interface SourceThumbnailProps {
  source: TransactionSource;
  src?: string;
  alt: string;
  size?: SourceThumbnailSize;
}

const SourceThumbnail: FC<SourceThumbnailProps> = ({ source, src, alt, size = 'Medium' }) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  const styles = SizeStyles[size];
  const shapeClass = source.kind === 'user' ? 'radius-circle' : 'radius-small';
  if (source.kind === 'platform') {
    return <RobloxSourceLogo sizeClassName={styles.logo} />;
  }
  if (src && failedSrc !== src) {
    return (
      <Media
        src={src}
        alt={alt}
        aspectRatio='1:1'
        containerClassName={`${styles.box} shrink-0 ${styles.background} ${shapeClass}`}
        className='size-full'
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span
      className={`${shapeClass} flex ${styles.box} shrink-0 items-center justify-center ${styles.background}`}>
      <Icon
        name={SourceIcons[source.kind]}
        size={styles.icon}
        className='content-default'
        aria-hidden='true'
      />
    </span>
  );
};

export default SourceThumbnail;
