import { makeStyles } from '@rbx/ui';

const useGenericTableHeaderCellStyles = makeStyles()((theme) => ({
  headerCell: {
    // NOTE(shumingxu, 03/25/2024): Needed to override MUI's default background
    background: 'transparent',
    position: 'relative',
    verticalAlign: 'top',
  },
  dragHandle: {
    cursor: 'grab',
    left: '50%',
    opacity: 0,
    pointerEvents: 'none',
    position: 'absolute',
    top: 0,
    transform: 'translate(-50%, -50%)',
    transition: 'opacity 120ms ease',
    zIndex: theme.zIndex.speedDial,
  },
  dragHandleVisible: {
    opacity: 1,
    pointerEvents: 'auto',
  },
  label: {
    alignItems: 'flex-start',
    display: 'flex',
  },
  labelIcon: {
    alignSelf: 'flex-start',
  },
  hiddenSortIcon: {
    display: 'none',
  },
}));

export default useGenericTableHeaderCellStyles;
