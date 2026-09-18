import {
  type CSSProperties,
  type FunctionComponent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { IconButton } from '@rbx/foundation-ui';
import styles from './WalletCardCarousel.module.css';

type WalletCardCarouselProps = {
  /** Each child is wrapped in a snap-aligned card slot of the carousel. */
  children: ReactNode;
  previousLabel: string;
  nextLabel: string;
  /** Optional extra class for the container element. */
  className?: string;
};

type WalletCardSlotProps = {
  children: ReactNode;
  /** Additional classes applied to the slot wrapper (e.g. background). */
  className?: string;
  /** Inline style merged onto the slot wrapper. */
  style?: CSSProperties;
};

/**
 * Single carousel slot — applies the responsive card width / scroll-snap
 * behavior. Use as a direct child of `WalletCardCarousel`.
 */
export const WalletCardSlot: FunctionComponent<WalletCardSlotProps> = ({
  children,
  className,
  style,
}) => (
  <div className={`${styles.card}${className ? ` ${className}` : ''}`} style={style}>
    {children}
  </div>
);

/**
 * Horizontally scroll-snapped row of wallet cards with peek-of-next-card on
 * mobile and prev/next chevron buttons on non-touch devices when the row
 * overflows. The row never wraps to a second line — overflow always becomes
 * horizontal scroll, so cards are never clipped.
 *
 * Design alignment: Figma `Creator Wallets MVP` — `Avatar tab` (mobile,
 * 29579:312307) and the active overview header row (29235:712035).
 */
const WalletCardCarousel: FunctionComponent<WalletCardCarouselProps> = ({
  children,
  previousLabel,
  nextLabel,
  className,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = rowRef.current;
    if (!el) {
      return;
    }
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft < maxScrollLeft - 1);
  }, []);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) {
      return undefined;
    }
    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(el);
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      resizeObserver.disconnect();
    };
  }, [updateScrollState]);

  const scrollByOneCard = useCallback((direction: -1 | 1) => {
    const el = rowRef.current;
    if (!el) {
      return;
    }
    const firstChild = el.firstElementChild;
    const cardWidth = firstChild instanceof HTMLElement ? firstChild.offsetWidth : el.clientWidth;
    const gap = parseFloat(getComputedStyle(el).columnGap || '12') || 12;
    el.scrollBy({ left: direction * (cardWidth + gap), behavior: 'smooth' });
  }, []);

  return (
    <div className={`${styles.container}${className ? ` ${className}` : ''}`}>
      {canScrollLeft && (
        <IconButton
          className={`${styles.scrollButton} ${styles.scrollButtonLeft}`}
          variant='Standard'
          size='Medium'
          isCircular
          icon='icon-regular-chevron-large-left'
          ariaLabel={previousLabel}
          onClick={() => scrollByOneCard(-1)}
        />
      )}
      {canScrollRight && (
        <IconButton
          className={`${styles.scrollButton} ${styles.scrollButtonRight}`}
          variant='Standard'
          size='Medium'
          isCircular
          icon='icon-regular-chevron-large-right'
          ariaLabel={nextLabel}
          onClick={() => scrollByOneCard(1)}
        />
      )}
      <div ref={rowRef} className={styles.row}>
        {children}
      </div>
    </div>
  );
};

export default WalletCardCarousel;
