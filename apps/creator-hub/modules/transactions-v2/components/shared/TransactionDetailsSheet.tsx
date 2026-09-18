import type { FC, ReactNode } from 'react';
import {
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import styles from './TransactionSheet.module.css';

export interface TransactionDetailsSheetProps {
  open: boolean;
  title: string;
  description: string;
  closeLabel: string;
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
}

const TransactionDetailsSheet: FC<TransactionDetailsSheetProps> = ({
  open,
  title,
  description,
  closeLabel,
  children,
  onOpenChange,
}) => (
  <SheetRoot open={open} onOpenChange={onOpenChange}>
    <SheetContent
      largeScreenVariant='side'
      className={styles.dimmedSheet}
      largeScreenClassName={`${styles.sideSheet} !width-[400px] margin-[var(--padding-medium)] !margin-left-auto max-height-[calc(100vh-var(--padding-medium)*2)] self-start height-fit radius-large`}
      closeLabel={closeLabel}>
      <SheetTitle className='[&_.text-heading-small]:!text-title-large'>{title}</SheetTitle>
      <SheetDescription>
        <VisuallyHidden>{description}</VisuallyHidden>
      </SheetDescription>
      <SheetBody className='flex flex-col gap-medium padding-bottom-medium'>{children}</SheetBody>
    </SheetContent>
  </SheetRoot>
);

export default TransactionDetailsSheet;
