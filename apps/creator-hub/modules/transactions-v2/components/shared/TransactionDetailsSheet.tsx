import type { FC, ReactNode } from 'react';
import {
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import useMobileSheetClassName from './useMobileSheetClassName';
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
}) => {
  const mobileSheetClassName = useMobileSheetClassName();
  return (
    <SheetRoot open={open} onOpenChange={onOpenChange}>
      <SheetContent
        largeScreenVariant='side'
        className={styles.dimmedSheet}
        mobilePortraitClassName={mobileSheetClassName}
        largeScreenClassName={`${styles.sideSheet} !stroke-default`}
        closeLabel={closeLabel}>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>
          <VisuallyHidden>{description}</VisuallyHidden>
        </SheetDescription>
        <SheetBody className='flex min-height-0 flex-col gap-medium padding-y-large'>
          {children}
        </SheetBody>
      </SheetContent>
    </SheetRoot>
  );
};

export default TransactionDetailsSheet;
