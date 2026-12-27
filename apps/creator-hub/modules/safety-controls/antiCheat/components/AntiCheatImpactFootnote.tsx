import type { FC } from 'react';

type AntiCheatImpactFootnoteProps = {
  message: string;
};

/** A note about the impact data, shown under the chart. */
const AntiCheatImpactFootnote: FC<AntiCheatImpactFootnoteProps> = ({ message }) => (
  <span className='content-muted text-caption-medium'>{message}</span>
);

export default AntiCheatImpactFootnote;
