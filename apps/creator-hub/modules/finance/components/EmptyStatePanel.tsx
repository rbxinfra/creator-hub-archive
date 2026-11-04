import React from 'react';
import { Card } from '@rbx/foundation-ui';
import ThemedImage from '@modules/miscellaneous/components/ThemedImage';

/**
 * Next SVG imports are typed inconsistently (`string` vs `any`); normalize for img src.
 * SVG default-imports resolve to plain URL strings in this Next.js setup (PNG imports give
 * `StaticImageData` with `.src`, SVG imports do not), so pass the import value directly —
 * `.src` would resolve to `undefined`.
 */
export const svgHref = (value: unknown): string => (typeof value === 'string' ? value : '');

type EmptyStatePanelProps = {
  body: string;
  /*
    Light/dark illustration sources. Each Figma export bakes in the
    tilted 96×96 rounded-square frame + the icon glyph, so we don't
    construct the frame in JSX — `<ThemedImage>` just swaps the
    appropriate-theme source on a single `<img>`. Decorative
    illustrations, so callers pass `alt=''`.
  */
  illustrationLightSrc: string;
  illustrationDarkSrc: string;
  illustrationAlt: string;
};

/**
 * Bordered empty-state panel used by both the "Analytics in last 7 days" and
 * "Recent transactions" sections (Figma 29235:712072 / 29235:712082).
 *
 * Body: ALPHA body-medium (14/20/400/0).
 */
const EmptyStatePanel: React.FC<EmptyStatePanelProps> = ({
  body,
  illustrationLightSrc,
  illustrationDarkSrc,
  illustrationAlt,
}) => (
  <Card
    variant='Standard'
    className='!stroke-emphasis !radius-medium [&>div>div]:!padding-x-xxlarge [&>div>div]:![padding-block:var(--size-800)]'>
    <div className='flex flex-col items-center justify-center gap-large'>
      <ThemedImage
        lightSrc={illustrationLightSrc}
        darkSrc={illustrationDarkSrc}
        alt={illustrationAlt}
        className='block width-[220px] max-width-full [height:auto]'
      />
      <span className='max-width-[480px] text-align-x-center text-body-medium content-default'>
        {body}
      </span>
    </div>
  </Card>
);

export default EmptyStatePanel;
