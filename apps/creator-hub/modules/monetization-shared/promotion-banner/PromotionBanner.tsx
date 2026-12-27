import { IconButton, clsx } from '@rbx/foundation-ui';
import { useThemeMode } from '@rbx/settings';
import emptyStateIllustrations from '@modules/miscellaneous/components/EmptyState/emptyStateIllustrations';

export type PromotionBannerIllustration =
  | { src: string }
  | {
      pictogram: keyof typeof emptyStateIllustrations;
      /**
       * Size multiplier around the pictogram's center. Scaled on the smallest and defaults to `1`.
       * Foundation pictograms don't share a consistent artwork size, so this evens out ones that render larger.
       */
      scale?: number;
    };

export type PromotionBannerProps = {
  /** Banner heading. */
  title: React.ReactNode;
  /** Optional supporting copy. */
  description?: React.ReactNode;
  /** Primary CTA. Caller-rendered so each consumer controls variant/size/href/onClick. */
  primary: React.ReactElement;
  /** Optional secondary CTA. Caller-rendered. */
  secondary?: React.ReactElement;
  /**
   * Optional illustration on the right side: either a custom image `src`, or an
   * pictogram key, which picks the light/dark variant for the current theme.
   */
  illustration?: PromotionBannerIllustration;
  /** When provided, renders a close `IconButton` in the top-right that fires this callback. */
  onClose?: () => void;
  /** Aria-label for the internal close icon. Defaults to `"close"`. */
  closeLabel?: string;
  /** Class name applied to the root element. */
  className?: string;
  /** Ref to the root element. */
  ref?: React.Ref<HTMLDivElement>;
};

function PromotionBannerIllustrationImage({
  illustration,
}: {
  illustration: PromotionBannerIllustration;
}) {
  const { themeMode } = useThemeMode();

  if ('src' in illustration) {
    return (
      <img
        src={illustration.src}
        alt=''
        aria-hidden='true'
        className='hidden [@container(min-width:900px)]:block absolute top-[0] right-[0] bottom-[0] height-full max-width-[50%] pointer-events-none'
      />
    );
  }

  const { pictogram, scale = 1 } = illustration;
  const { light, dark } = emptyStateIllustrations[pictogram];

  // Pictograms center a tilted card in a wide transparent canvas; oversize and shift it so the
  // card fills most of the banner height and sits near the right edge (overflow is clipped).
  return (
    <img
      src={themeMode === 'dark' ? dark : light}
      alt=''
      aria-hidden='true'
      className='hidden [@container(min-width:900px)]:block absolute top-[50%] right-[0] height-[114%] pointer-events-none'
      style={{ transform: `translate(21%, -50%) scale(${scale})` }}
    />
  );
}

function PromotionBanner({
  title,
  description,
  primary,
  secondary,
  illustration,
  onClose,
  closeLabel = 'close',
  className,
  ref,
}: PromotionBannerProps) {
  return (
    <div
      ref={ref}
      className={clsx(
        'relative flex bg-surface-200 stroke-standard stroke-default dark:stroke-none clip radius-large width-full [container-type:inline-size]',
        className,
      )}>
      <div
        className={clsx(
          'flex flex-col gap-xlarge medium:gap-xxlarge grow-1 min-width-0',
          'padding-y-[32px] padding-left-[32px]',
          illustration
            ? 'padding-right-medium [@container(min-width:900px)]:padding-right-[max(22%,300px)]'
            : 'padding-right-none [@container(min-width:900px)]:padding-right-[32px]',
        )}>
        <div className='flex flex-col gap-small medium:gap-xsmall'>
          <h2 className='content-emphasis margin-none text-heading-small medium:text-heading-medium'>
            {title}
          </h2>
          {description && (
            <span className='content-emphasis text-body-medium medium:text-body-large'>
              {description}
            </span>
          )}
        </div>

        <div className='flex flex-col small:flex-row gap-medium'>
          {primary}
          {secondary}
        </div>
      </div>

      {illustration && <PromotionBannerIllustrationImage illustration={illustration} />}

      {onClose && (
        <IconButton
          className='absolute top-[16px] right-[16px] shrink-0 max-width-800 max-height-800'
          variant='Utility'
          size='Large'
          icon='icon-filled-x'
          ariaLabel={closeLabel}
          onClick={onClose}
        />
      )}
    </div>
  );
}

PromotionBanner.displayName = 'PromotionBanner';

export default PromotionBanner;
