import React, { type FunctionComponent, type PropsWithChildren, useEffect, useState } from 'react';
import type { TPublishingViewTransition } from '../contexts/PublishingContext';

const ReducedMotionQuery = '(prefers-reduced-motion: reduce)';

export type TPublishingViewDestination =
  | 'status'
  | 'unpublished'
  | 'gameDetails'
  | 'invite'
  | 'configuring'
  | 'questionnaire'
  | 'ageVerification';

type TFadeInContentProps = PropsWithChildren<{
  shouldAnimate: boolean;
}>;

const FadeInContent: FunctionComponent<TFadeInContentProps> = ({ children, shouldAnimate }) => {
  const prefersReducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.(ReducedMotionQuery).matches;
  const [isVisible, setIsVisible] = useState(!shouldAnimate || prefersReducedMotion);

  useEffect(() => {
    if (isVisible) {
      return undefined;
    }

    const animationFrame = window.requestAnimationFrame(() => setIsVisible(true));
    return () => window.cancelAnimationFrame(animationFrame);
  }, [isVisible]);

  return (
    <div
      data-testid='publishing-view-transition'
      className={`[display:contents] [&>*]:min-height-0 [&>*]:max-height-full [&>*]:max-width-full [&_[data-publishing-transition-content]]:transition-opacity [&_[data-publishing-transition-content]]:duration-200 [&_[data-publishing-transition-content]]:ease-standard-out motion-reduce:[&_[data-publishing-transition-content]]:[transition-duration:0ms] ${
        isVisible
          ? '[&_[data-publishing-transition-content]]:[opacity:1]'
          : '[&_[data-publishing-transition-content]]:[opacity:0]'
      }`}>
      {children}
    </div>
  );
};

type TPublishingViewFadeInProps = PropsWithChildren<{
  destination: TPublishingViewDestination;
  transition: TPublishingViewTransition;
}>;

type TEnabledPublishingViewFadeInProps = Omit<TPublishingViewFadeInProps, 'transition'>;

const EnabledPublishingViewFadeIn: FunctionComponent<TEnabledPublishingViewFadeInProps> = ({
  children,
  destination,
}) => {
  const [transitionState, setTransitionState] = useState({
    destination,
    shouldAnimate: false,
  });

  if (transitionState.destination !== destination) {
    setTransitionState({ destination, shouldAnimate: true });
  }

  return (
    <FadeInContent key={transitionState.destination} shouldAnimate={transitionState.shouldAnimate}>
      {children}
    </FadeInContent>
  );
};

const PublishingViewFadeIn: FunctionComponent<TPublishingViewFadeInProps> = ({
  children,
  destination,
  transition,
}) => {
  if (transition === 'none') {
    return children;
  }

  return (
    <EnabledPublishingViewFadeIn destination={destination}>{children}</EnabledPublishingViewFadeIn>
  );
};

export default PublishingViewFadeIn;
