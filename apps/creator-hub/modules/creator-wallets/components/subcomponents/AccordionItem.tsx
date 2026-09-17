import type { ReactNode, CSSProperties } from 'react';
import { useState } from 'react';

export interface AccordionItemProps {
  /** Title text displayed in the accordion header */
  title: string;
  /** Content to show/hide when accordion is expanded/collapsed */
  children: ReactNode;
  /** Whether the accordion is initially expanded */
  defaultExpanded?: boolean;
  /** Optional inline styles for the container */
  style?: CSSProperties;
}

/**
 * A simple accordion item component for the Wallets onboarding flow.
 * Clicking the title row toggles the visibility of the body content.
 */
const AccordionItem = ({ title, children, defaultExpanded, style }: AccordionItemProps) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const handleToggle = () => {
    setIsExpanded((prev) => !prev);
  };

  return (
    <div
      style={{
        width: '100%',
        ...style,
      }}>
      {/* Accordion Header / Trigger */}
      {/* oxlint-disable-next-line react/forbid-elements -- Preserve the original onboarding accordion DOM and dimensions. */}
      <button
        type='button'
        onClick={handleToggle}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          height: 48,
          padding: '0 12px',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
        }}>
        {/* Title */}
        <span className='text-title-large'>{title}</span>

        {/* Chevron icon - rotates based on expanded state */}
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            transition: 'transform 0.2s ease',
            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
          }}>
          {/* Simple chevron SVG */}
          <svg
            width='10'
            height='6'
            viewBox='0 0 10 6'
            fill='none'
            xmlns='http://www.w3.org/2000/svg'>
            <path
              d='M1 1L5 5L9 1'
              stroke='#f7f7f8'
              strokeWidth='1.5'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
          </svg>
        </span>
      </button>

      {/* Accordion Content */}
      <div
        style={{
          overflow: 'hidden',
          maxHeight: isExpanded ? 1000 : 0,
          transition: 'max-height 0.3s ease',
        }}>
        <div style={{ padding: '4px 12px 20px 12px' }}>{children}</div>
      </div>
    </div>
  );
};

export default AccordionItem;
