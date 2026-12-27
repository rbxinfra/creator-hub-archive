import type { FunctionComponent, MouseEventHandler } from 'react';

interface IpTableCellLinkProps {
  href: string;
  label?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}

/**
 * Native link overlay for one cell in a linked table row.
 *
 * Give exactly one link per row a label so it is keyboard-accessible. The remaining overlays are
 * hidden from assistive technology and the tab order while still exposing native browser link
 * behavior to pointer users across the full row.
 */
const IpTableCellLink: FunctionComponent<IpTableCellLinkProps> = ({ href, label, onClick }) => {
  const handleClick: MouseEventHandler<HTMLAnchorElement> = (event) => {
    event.stopPropagation();
    onClick?.(event);
  };

  return (
    <a
      href={href}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      tabIndex={label === undefined ? -1 : undefined}
      className='absolute inset-[0] [z-index:1] focus-visible:outline-focus'
      onClick={handleClick}
    />
  );
};

export default IpTableCellLink;
