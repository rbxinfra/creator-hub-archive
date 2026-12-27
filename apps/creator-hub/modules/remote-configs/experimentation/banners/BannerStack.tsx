import { clsx } from '@rbx/foundation-ui';
import type { BannerContext } from './bannerRegistry';
import type { BannerSpec } from './bannerRules';
import ExperimentationBanner from './ExperimentationBanner';

type BannerStackProps = {
  banners: BannerSpec[];
  context: BannerContext;
  className?: string;
};

// Renders `evaluateBannerRules` output in order. Renders nothing when no banner matched, so the
// page layout doesn't reserve space for it.
const BannerStack = ({ banners, context, className }: BannerStackProps) => {
  if (banners.length === 0) {
    return null;
  }

  return (
    <div className={clsx('flex flex-col gap-medium width-full', className)}>
      {banners.map((banner) => (
        <ExperimentationBanner key={banner.id} banner={banner} context={context} />
      ))}
    </div>
  );
};

export default BannerStack;
