import { type FC, useState } from 'react';
import { Icon, type TIconSize, Media } from '@rbx/foundation-ui';

export type ProductThumbnailSize = 'Medium' | 'Large';

const SizeStyles: Record<ProductThumbnailSize, { box: string; icon: TIconSize }> = {
  Medium: { box: 'size-800 radius-small bg-shift-200', icon: 'Small' },
  Large: { box: 'size-900 radius-medium bg-shift-300', icon: 'Medium' },
};

interface ProductThumbnailProps {
  src?: string;
  alt: string;
  size?: ProductThumbnailSize;
}

const ProductThumbnail: FC<ProductThumbnailProps> = ({ src, alt, size = 'Medium' }) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  const styles = SizeStyles[size];
  if (src && failedSrc !== src) {
    return (
      <Media
        src={src}
        alt={alt}
        aspectRatio='1:1'
        containerClassName={`${styles.box} shrink-0`}
        className='size-full'
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span className={`${styles.box} flex shrink-0 items-center justify-center`}>
      <Icon
        name='icon-regular-tshirt'
        size={styles.icon}
        className='content-default'
        aria-hidden='true'
      />
    </span>
  );
};

export default ProductThumbnail;
