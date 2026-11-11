/** `Embedded` has no browser chrome, so every loading and error state keeps an exit. */
export type TQuestionnaireStepperLayout = 'Page' | 'Embedded';

/**
 * The embedded steps' scroll body. Studio's 12px scrollbar takes layout width, so it always shows
 * inside the right padding, keeping the steps as wide whether or not they scroll.
 */
export const EMBEDDED_SCROLL_BODY_CLASS_NAME =
  'flex flex-col fill min-height-0 scroll-y [scrollbar-gutter:stable] [.studio-webview_&]:[overflow-y:scroll] [.studio-webview_&]:padding-left-xxlarge [.studio-webview_&]:padding-right-[calc(var(--padding-xxlarge)-var(--studio-scrollbar-size,12px))]';
