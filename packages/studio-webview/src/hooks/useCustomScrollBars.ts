import { useCallback, useEffect, useRef } from 'react';
import { debounce } from '@rbx/core';

export const scrollBarSize = 12;

const SCROLLBAR_RESIZE_DEBOUNCE_MS = 100;

export const scrollBarCssProperties = {
  '--scrollbar-height': `${scrollBarSize}px`,
  '--scrollbar-margin': '3px',
  '--scrollbar-width': `${scrollBarSize}px`,
};

export type TUseCustomScrollBarsOptions = {
  forceScrollHandling?: boolean;
  measureScrollbarSize?: boolean;
};

export default function useCustomScrollBars(
  container: HTMLElement | null,
  options: TUseCustomScrollBarsOptions = {},
) {
  const { forceScrollHandling, measureScrollbarSize = true } = options;
  const animationFrameRef = useRef<number | undefined>(undefined);

  const updateScrollbarSize = useCallback(() => {
    if (container) {
      const newWidth =
        container.scrollHeight > container.clientHeight ? `${scrollBarSize}px` : '0px';
      const newHeight =
        container.scrollWidth > container.clientWidth ? `${scrollBarSize}px` : '0px';
      const currentWidth = container.style.getPropertyValue('--scrollbar-width');
      const currentHeight = container.style.getPropertyValue('--scrollbar-height');

      if (animationFrameRef.current !== undefined) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      animationFrameRef.current = requestAnimationFrame(() => {
        if (currentWidth !== newWidth) {
          container.style.setProperty('--scrollbar-width', newWidth);
        }

        if (currentHeight !== newHeight) {
          container.style.setProperty('--scrollbar-height', newHeight);
        }
      });
    }
  }, [container]);

  // Reduce rubber-banding (overscroll) on macOS. CSS handles pointer scrolling, but keyboard
  // scrolling can still move the element outside its bounds on older WebKit versions.
  useEffect(() => {
    if (!container || !(forceScrollHandling || 'safari' in window || 'webkit' in window)) {
      return () => {};
    }

    const scrollHandler = () => {
      const maxScrollX = container.scrollWidth - container.clientWidth;
      const maxScrollY = container.scrollHeight - container.clientHeight;

      if (container.scrollLeft < 0) {
        container.scrollTo({ behavior: 'instant', left: 0 });
      } else if (container.scrollLeft > maxScrollX) {
        container.scrollTo({ behavior: 'instant', left: maxScrollX });
      }

      if (container.scrollTop < 0) {
        container.scrollTo({ behavior: 'instant', top: 0 });
      } else if (container.scrollTop > maxScrollY) {
        container.scrollTo({ behavior: 'instant', top: maxScrollY });
      }
    };

    const scrollEventTarget =
      container === container.ownerDocument.documentElement ? container.ownerDocument : container;

    scrollEventTarget.addEventListener('scroll', scrollHandler);
    return () => {
      scrollEventTarget.removeEventListener('scroll', scrollHandler);
    };
  }, [forceScrollHandling, container]);

  useEffect(() => {
    if (container && measureScrollbarSize) {
      const [debounced, cancelUpdate] = debounce(updateScrollbarSize, SCROLLBAR_RESIZE_DEBOUNCE_MS);
      let resizeObserver: ResizeObserver | undefined;

      if (typeof window.ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(updateScrollbarSize);
        resizeObserver.observe(container);
      }

      const mutationObserver = new MutationObserver(debounced);
      mutationObserver.observe(container, { childList: true, subtree: true });
      window.addEventListener('resize', debounced);

      updateScrollbarSize();
      return () => {
        mutationObserver.disconnect();
        window.removeEventListener('resize', debounced);

        resizeObserver?.disconnect();
        container.style.removeProperty('--scrollbar-width');
        container.style.removeProperty('--scrollbar-height');
        cancelUpdate();

        if (animationFrameRef.current !== undefined) {
          cancelAnimationFrame(animationFrameRef.current);
          animationFrameRef.current = undefined;
        }
      };
    }
    return () => {};
  }, [container, measureScrollbarSize, updateScrollbarSize]);
}
