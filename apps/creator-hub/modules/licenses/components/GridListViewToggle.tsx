import type { FunctionComponent } from 'react';
import { clsx, IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import styles from './GridListViewToggle.module.css';

const BUTTON_CHROME_RESET = {
  boxShadow: 'none',
  WebkitAppearance: 'none' as const,
  MozAppearance: 'none' as const,
};

const TOGGLE_BUTTON_CLASS =
  'inline-flex items-center justify-center margin-none border-none stroke-none cursor-pointer radius-large padding-medium transition-colors content-emphasis outline-none focus-visible:outline-focus';

export type GridListView = 'grid' | 'list';

export interface GridListViewToggleProps {
  value: GridListView;
  onChange: (value: GridListView) => void;
  testId?: string;
}

const GridListViewToggle: FunctionComponent<GridListViewToggleProps> = ({
  value,
  onChange,
  testId = 'grid-list-view-toggle',
}) => {
  const { translate } = useTranslation();

  const browseLayoutGroupLabel = `${translate('Label.Grid')}, ${translate('Label.List')}`;

  return (
    <div
      role='radiogroup'
      aria-label={browseLayoutGroupLabel}
      className='items-center gap-small inline-flex'
      data-testid={testId}>
      <IconButton
        variant='Utility'
        size='Medium'
        type='button'
        icon='icon-regular-grid'
        // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Icon toggle buttons need radio selection semantics.
        role='radio'
        aria-checked={value === 'grid'}
        ariaLabel={translate('Label.Grid')}
        className={clsx(
          TOGGLE_BUTTON_CLASS,
          '!size-1100 !radius-large !padding-medium',
          value === 'grid' ? styles.toggleButtonActive : styles.toggleButtonInactive,
        )}
        style={BUTTON_CHROME_RESET}
        onClick={() => onChange('grid')}
      />
      <IconButton
        variant='Utility'
        size='Medium'
        type='button'
        icon='icon-regular-list-bulleted'
        // eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- Icon toggle buttons need radio selection semantics.
        role='radio'
        aria-checked={value === 'list'}
        ariaLabel={translate('Label.List')}
        className={clsx(
          TOGGLE_BUTTON_CLASS,
          '!size-1100 !radius-large !padding-medium',
          value === 'list' ? styles.toggleButtonActive : styles.toggleButtonInactive,
        )}
        style={BUTTON_CHROME_RESET}
        onClick={() => onChange('list')}
      />
    </div>
  );
};

export default GridListViewToggle;
