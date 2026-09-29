import { type FC, useState } from 'react';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Icon, Media } from '@rbx/foundation-ui';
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

interface SourceThumbnailProps {
  source: TransactionSource;
  src?: string;
  alt: string;
}

const SourceThumbnail: FC<SourceThumbnailProps> = ({ source, src, alt }) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  const shapeClass = source.kind === 'user' ? 'radius-circle' : 'radius-small';
  if (source.kind === 'platform') {
    return <RobloxSourceLogo />;
  }
  if (src && failedSrc !== src) {
    return (
      <Media
        src={src}
        alt={alt}
        aspectRatio='1:1'
        containerClassName={`size-800 shrink-0 bg-shift-200 ${shapeClass}`}
        className='size-full'
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span
      className={`${shapeClass} flex size-800 shrink-0 items-center justify-center bg-shift-200`}>
      <Icon
        name={SourceIcons[source.kind]}
        size='Small'
        className='content-default'
        aria-hidden='true'
      />
    </span>
  );
};

export default SourceThumbnail;
