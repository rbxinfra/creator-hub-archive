import type { FunctionComponent, ReactNode } from 'react';
import styles from './DevelopmentItemsInventoryHeader.module.css';

export type DevelopmentItemsInventoryHeaderProps = {
  actionControl?: ReactNode;
  filterControl?: ReactNode;
  quickFilterControl?: ReactNode;
  searchControl: ReactNode;
  sortControl?: ReactNode;
  title: string;
  viewControl: ReactNode;
};

/** Page title, actions, and browse controls for the multi-asset search experience. */
const DevelopmentItemsInventoryHeader: FunctionComponent<DevelopmentItemsInventoryHeaderProps> = ({
  actionControl,
  filterControl,
  quickFilterControl,
  searchControl,
  sortControl,
  title,
  viewControl,
}) => (
  <div className={styles.container}>
    <div className='flex flex-col gap-large min-width-0 width-full'>
      <div className='flex justify-between items-center gap-medium min-width-0'>
        <h1 className='text-heading-large margin-none'>{title}</h1>
        {actionControl != null && (
          <div className='flex items-center gap-medium shrink-0'>{actionControl}</div>
        )}
      </div>
      <div className={styles.toolbar}>
        <div className={styles.primaryControls}>
          <div className={styles.search}>{searchControl}</div>
          {quickFilterControl != null && (
            <div className={styles.quickFilter}>{quickFilterControl}</div>
          )}
          {filterControl != null && <div className={styles.filter}>{filterControl}</div>}
        </div>
        <div className={styles.view}>
          {sortControl != null && <div className='flex min-width-0'>{sortControl}</div>}
          <div className='flex'>{viewControl}</div>
        </div>
      </div>
    </div>
  </div>
);

export default DevelopmentItemsInventoryHeader;
