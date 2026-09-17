import type { ReactNode, CSSProperties } from 'react';
import styles from './Accordion.module.css';

export interface AccordionProps {
  /** AccordionItem children */
  children: ReactNode;
  /** Optional inline styles for the container */
  style?: CSSProperties;
}

/**
 * Accordion wrapper component that provides border and rounded corners.
 * Wrap AccordionItem components inside this.
 * Adds divider borders between child items.
 */
const Accordion = ({ children, style }: AccordionProps) => {
  return (
    <div
      className={`${styles.accordion} stroke-default radius-medium`}
      style={{
        width: '100%',
        borderWidth: 1,
        borderStyle: 'solid',
        ...style,
      }}>
      {children}
    </div>
  );
};

export default Accordion;
