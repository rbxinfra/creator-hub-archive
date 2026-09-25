import { makeStyles } from '@rbx/ui';

const useListDataStoresViewStyles = makeStyles()(() => {
  return {
    dsCard: {
      padding: -100,
      marginTop: 4,
      height: '100%',
      width: '100%',
    },
    listManagerContainer: {
      paddingBottom: 16,
    },
    loadingProgress: {
      paddingTop: 96,
      height: '50%',
    },
    dataStoresListRow: {
      whiteSpace: 'pre-line',
    },
    dataStoresListRowDeleted: {
      whiteSpace: 'pre-line',
      filter: 'grayscale(100%)',
    },
    dataStoresListCell: {
      opacity: 1,
    },
    dataStoresListCellDeleted: {
      opacity: 0.3,
    },
    dataStoreLinkCell: {
      position: 'relative',
    },
    dataStoreCellLink: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      zIndex: 1,
    },
    dataStoreNameLink: {
      position: 'relative',
      zIndex: 2,
      color: 'inherit',
      textDecoration: 'none',
    },
    dataStoreActionMenuButton: {
      position: 'relative',
      zIndex: 2,
    },
    searchInputAdornment: {
      paddingLeft: 8,
    },
    cancelInputAdornment: {
      paddingRight: 8,
    },
    tableCellContainer: {
      fontWeight: 400,
      width: '15%',
    },
    dataStoreNameCell: {
      fontWeight: 400,
      width: '50%',
    },
    actionMenuCell: {
      paddingRight: 20,
    },
    listDataStoresTable: {
      margin: -8,
      tableLayout: 'fixed',
    },
    listIcon: {
      marginRight: -10,
    },
  };
});
export default useListDataStoresViewStyles;
