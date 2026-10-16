import type { FC, ReactNode } from 'react';

type AntiCheatPageHeaderProps = {
  description: string;
  /** Rendered on the right of the description. */
  trailing?: ReactNode;
};

/** The page description under the layout's "Anti-cheat" title, with an optional trailing control. */
const AntiCheatPageHeader: FC<AntiCheatPageHeaderProps> = ({ description, trailing }) => (
  <div className='width-full items-start justify-between gap-large flex'>
    <p className='content-default text-body-medium max-width-[824px]'>{description}</p>
    {trailing}
  </div>
);

export default AntiCheatPageHeader;
