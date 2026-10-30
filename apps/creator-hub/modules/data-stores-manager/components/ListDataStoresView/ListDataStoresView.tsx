import type { FunctionComponent } from 'react';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { StatusCodes } from '@rbx/core';
import type { Locale } from '@rbx/intl';
import { withTranslation, useTranslation } from '@rbx/intl';
import {
  Card,
  CardContent,
  Grid,
  TextField,
  InputAdornment,
  SearchIcon,
  CancelIcon,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  CircularProgress,
  MoreVertIcon,
  RefreshIcon,
  DeleteOutlinedIcon,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  useDialog,
} from '@rbx/ui';
import { getResponseFromError } from '@modules/clients/utils';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MAX_PAGE_SIZE,
  formatBytes,
  formatNumberToKMB,
  formatDate,
  loadCursorPage,
} from '../../common';
import { getDataStoreStorage } from '../../openCloudStandardDataStoresRequests';
import type { DataStore, DataStoreList } from '../../types';
import { DataStoreState } from '../../types';
import useToast from '../../utils/useToast';
import DataStoresDeletionDialog from '../DataStoresDeletionDialog/DataStoresDeletionDialog';
import useListDataStoresViewStyles from './ListDataStoresView.styles';

interface DataStoresListProps {
  universeId: number;
  dataStores: DataStore[];
  useStorage: boolean;
  cursor?: string;
  userHasDeletePermission: boolean;
  locale: Locale;
  getDataStoreUrl: (dataStoreName: string) => string;
  loadEntryList: (dataStoreName: string) => void;
  resetView: () => void;
}

const ListDataStoresView: FunctionComponent<DataStoresListProps> = ({
  universeId,
  dataStores,
  useStorage,
  cursor,
  userHasDeletePermission,
  locale,
  getDataStoreUrl,
  loadEntryList,
  resetView,
}) => {
  const {
    classes: {
      searchInputAdornment,
      cancelInputAdornment,
      dsCard,
      actionMenuCell,
      tableCellContainer,
      dataStoreNameCell,
      listDataStoresTable,
      dataStoresListRow,
      dataStoresListRowDeleted,
      dataStoresListCell,
      dataStoresListCellDeleted,
      dataStoreLinkCell,
      dataStoreCellLink,
      dataStoreNameLink,
      dataStoreActionMenuButton,
      listIcon,
    },
  } = useListDataStoresViewStyles();

  // State management variables
  const { translate } = useTranslation();
  const [showDeleted, setShowDeleted] = useState<boolean>(true);
  const [dataStoreToAction, setDataStoreToAction] = useState<string | null>(null);
  const [selectedDataStore, setSelectedDataStore] = useState<string>('');
  const [listData, setListData] = useState<DataStore[]>(dataStores);
  const [loadList, setLoadList] = useState<boolean>(
    dataStores.length < MAX_PAGE_SIZE && Boolean(cursor),
  );
  // Pagination variables
  const [dataStoresPage, setDataStoresPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(MAX_PAGE_SIZE);
  const [dataStoresPagination, setDataStoresPagination] = useState<Map<number, string | undefined>>( // This is a map of the pageNumber and cursor
    new Map<number, string | undefined>([
      [0, undefined],
      ...(cursor ? ([[1, cursor]] as const) : []),
    ]),
  );

  // Prefix search variables
  const [currentPrefix, setCurrentPrefix] = useState<string>('');
  const [dataStoresSearchBoxValue, setDataStoresSearchBoxValue] = useState<string>('');
  const isSearchingDataStores = dataStoresSearchBoxValue.trim() !== '';

  // Component handling variables
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const { open, close, configure } = useDialog();
  const showToast = useToast();

  const setupPagination = useCallback((listDataStores: DataStore[], startCursor?: string) => {
    const newPagination = new Map<number, string | undefined>([[0, undefined]]);
    if (startCursor) {
      newPagination.set(1, startCursor);
    }
    setListData(listDataStores);
    setDataStoresPage(0);
    setDataStoresPagination(newPagination);
    setLoadList(false);
  }, []);

  const loadPageWithAutomaticPagination = useCallback(
    async (
      initialResponse: DataStoreList,
      prefix: string,
      showDeletedParam: boolean,
      pageSize: number,
    ) =>
      loadCursorPage(
        initialResponse,
        pageSize,
        (response) => response.dataStores,
        (response) => response.cursor,
        (pageToken, requestedPageSize) =>
          getDataStoreStorage(
            universeId,
            useStorage,
            requestedPageSize,
            pageToken,
            prefix,
            showDeletedParam,
          ),
      ),
    [universeId, useStorage],
  );

  // Occurs once during page load to initialize pagination map
  useEffect(() => {
    if (dataStores.length >= MAX_PAGE_SIZE || !cursor) {
      // oxlint-disable-next-line react/set-state-in-effect -- initialize local pagination from the loaded page.
      setupPagination(dataStores, cursor);
      return;
    }

    void (async () => {
      try {
        const result = await loadPageWithAutomaticPagination(
          {
            dataStores,
            cursor: cursor ?? null,
            storageTracking: useStorage,
          },
          '',
          true,
          MAX_PAGE_SIZE,
        );
        setupPagination(result.items, result.cursor ?? undefined);
      } finally {
        setLoadList(false);
      }
    })().catch(() => undefined);
  }, [cursor, dataStores, loadPageWithAutomaticPagination, setupPagination, useStorage]);

  const resetListDataStoresState = useCallback(
    async (
      prefix: string,
      showDeletedParam: boolean,
      pageNumber: number,
      resetPagination: boolean,
      pageToken?: string,
      numItems?: number,
    ) => {
      const effectiveShowDeleted = showDeletedParam;
      setLoadList(true);
      setCurrentPrefix(prefix);
      try {
        const response = await getDataStoreStorage(
          universeId,
          useStorage,
          numItems ?? rowsPerPage,
          pageToken,
          prefix,
          effectiveShowDeleted,
        );

        const result = await loadPageWithAutomaticPagination(
          response,
          prefix,
          effectiveShowDeleted,
          numItems ?? rowsPerPage,
        );
        setListData(result.items);
        setDataStoresPage(pageNumber);
        setDataStoresPagination((previousPagination) => {
          const nextPagination = resetPagination
            ? new Map<number, string | undefined>([[0, undefined]])
            : new Map(previousPagination);
          for (const knownPage of nextPagination.keys()) {
            if (knownPage > pageNumber) {
              nextPagination.delete(knownPage);
            }
          }
          if (result.cursor !== null) {
            nextPagination.set(pageNumber + 1, result.cursor);
          }
          return nextPagination;
        });
      } finally {
        setLoadList(false);
      }
    },
    [loadPageWithAutomaticPagination, rowsPerPage, universeId, useStorage],
  );

  // Handle pagination (fetch the next page of data stores)
  const handleDataStoresPageChange = async (page: number) => {
    setLoadList(true);
    try {
      const pageToken = dataStoresPagination.get(page);
      const response = await getDataStoreStorage(
        universeId,
        useStorage,
        rowsPerPage,
        pageToken,
        currentPrefix,
        showDeleted,
      );

      const result = await loadPageWithAutomaticPagination(
        response,
        currentPrefix,
        showDeleted,
        rowsPerPage,
      );
      setListData(result.items);
      setDataStoresPagination((previousPagination) => {
        const nextPagination = new Map(previousPagination);
        for (const knownPage of nextPagination.keys()) {
          if (knownPage > page) {
            nextPagination.delete(knownPage);
          }
        }
        if (result.cursor !== null) {
          nextPagination.set(page + 1, result.cursor);
        }
        return nextPagination;
      });
      setDataStoresPage(page);
    } catch {
      setListData([]);
    } finally {
      setLoadList(false);
    }
  };

  // Handle opening the kebab menu
  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, dataStoreName: string) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
    setDataStoreToAction(dataStoreName);
  };

  const handleDataStoreLinkClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>, dataStoreName: string) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
        return;
      }

      event.preventDefault();
      loadEntryList(dataStoreName);
      setSelectedDataStore(dataStoreName);
    },
    [loadEntryList],
  );

  // Handle changes in the search box value
  const searchBoxValueChanged = useCallback(
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.currentTarget;
      setDataStoresSearchBoxValue(value);
    },
    [],
  );

  // Handle pressing "Enter" to trigger search
  const searchBoxKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Enter') {
        void resetListDataStoresState(
          dataStoresSearchBoxValue,
          showDeleted,
          0,
          true,
          undefined,
          rowsPerPage,
        );
      }
    },
    [dataStoresSearchBoxValue, resetListDataStoresState, showDeleted, rowsPerPage],
  );

  const showSuccessMessage = useCallback(
    (success: boolean) => {
      if (success) {
        showToast('Operation successful', false);
        void resetListDataStoresState(
          currentPrefix,
          showDeleted,
          dataStoresPage,
          false,
          dataStoresPagination.get(dataStoresPage),
          rowsPerPage,
        );
      } else {
        showToast('Operation failed', true);
      }

      resetView();
      setAnchorEl(null);
      close();
    },
    [
      resetView,
      close,
      showToast,
      resetListDataStoresState,
      currentPrefix,
      showDeleted,
      dataStoresPage,
      dataStoresPagination,
      rowsPerPage,
    ],
  );

  // Reset search when canceling, and fetch the original (unfiltered) data
  const handleSearchCancel = () => {
    setDataStoresSearchBoxValue('');

    // If our current prefix is not empty, we need to reset the view
    if (currentPrefix && currentPrefix !== '') {
      void resetListDataStoresState('', showDeleted, 0, true, '');
    }

    setCurrentPrefix('');
  };

  const handleToggleShowDeleted = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const isChecked = event.target.checked;
    setShowDeleted(isChecked);

    // Reset pagination to the first page
    try {
      await resetListDataStoresState(currentPrefix, isChecked, 0, true, '');
    } catch (error) {
      if (!isChecked && getResponseFromError(error)?.status === StatusCodes.GATEWAY_TIMEOUT) {
        setShowDeleted(true);
        showToast(translate('Message.HideDeletedTimeout'), true);
        return;
      }

      setListData([]);
    } finally {
      setLoadList(false);
    }
  };

  const openDataStoresDialog = useCallback(
    (dataStoreName: string, deletion: boolean) => (
      <DataStoresDeletionDialog
        universeId={universeId}
        dataStore={dataStoreName ?? ''}
        deletion={deletion}
        closeDialog={() => {
          close();
          setAnchorEl(null);
        }}
        showSuccessToast={showSuccessMessage}
      />
    ),
    [universeId, close, showSuccessMessage],
  );

  const menuOptions = useMemo(() => {
    return (
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}>
        {listData.find((ds) => ds.name === dataStoreToAction)?.state === DataStoreState.DELETED ? (
          <MenuItem
            onClick={() => {
              configure(openDataStoresDialog(dataStoreToAction ?? '', false));
              open();
            }}
            data-testid={`${dataStoreToAction}-undelete-menu-item`}>
            <ListItemIcon className={listIcon}>
              <RefreshIcon />
            </ListItemIcon>
            <Typography>{translate('Label.Restore')}</Typography>
          </MenuItem>
        ) : (
          <MenuItem
            onClick={() => {
              configure(openDataStoresDialog(dataStoreToAction ?? '', true));
              open();
            }}
            data-testid={`${dataStoreToAction}-delete-menu-item`}>
            <ListItemIcon className={listIcon}>
              <DeleteOutlinedIcon />
            </ListItemIcon>
            <Typography>{translate('Label.MarkForDeletion')}</Typography>
          </MenuItem>
        )}
      </Menu>
    );
  }, [
    anchorEl,
    configure,
    dataStoreToAction,
    listData,
    open,
    openDataStoresDialog,
    translate,
    listIcon,
  ]);

  let content;

  if (loadList) {
    content = (
      <Grid container justifyContent='center' alignItems='center'>
        <CircularProgress color='secondary' />
      </Grid>
    );
  }
  // Entries available
  else {
    content = (
      <TableContainer className={listDataStoresTable}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell className={dataStoreNameCell} align='left'>
                {translate('Label.DataStoreName')}
              </TableCell>
              <TableCell className={tableCellContainer} align='right'>
                {translate('Label.NumKeys')}
              </TableCell>
              <TableCell className={tableCellContainer} align='right'>
                {translate('Label.DataStoreSize')}
              </TableCell>
              {userHasDeletePermission && (
                <TableCell className={tableCellContainer} align='right'>
                  {translate('Label.Action')}
                </TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {listData.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={userHasDeletePermission ? 4 : 3}
                  align='center'
                  style={{
                    textAlign: 'center',
                    padding: '40px 16px',
                    borderBottom: 'none',
                  }}>
                  <Typography color='secondary' variant='body1'>
                    {translate('Description.NoDataStoreFound')}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              listData.map((dataStore) => (
                <TableRow
                  key={dataStore.name}
                  hover={dataStore.state !== DataStoreState.DELETED}
                  selected={
                    dataStore.name === selectedDataStore &&
                    dataStore.state !== DataStoreState.DELETED
                  }
                  className={
                    dataStore.state === DataStoreState.DELETED
                      ? dataStoresListRowDeleted
                      : dataStoresListRow
                  }>
                  <TableCell
                    align='left'
                    className={`${
                      dataStore.state === DataStoreState.DELETED
                        ? dataStoresListCellDeleted
                        : dataStoresListCell
                    } ${dataStore.state !== DataStoreState.DELETED ? dataStoreLinkCell : ''}`}>
                    {dataStore.state === DataStoreState.DELETED ? (
                      <Typography variant='caption' component='p'>
                        {dataStore.name}
                        {dataStore.expireTime ? (
                          <span>
                            {
                              // oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing warning text; translation registration is outside this navigation fix
                              `\n⚠️Permanent deletion begins after ${formatDate(dataStore.expireTime, locale)}`
                            }
                          </span>
                        ) : null}
                      </Typography>
                    ) : (
                      <>
                        <a
                          aria-hidden
                          className={dataStoreCellLink}
                          href={getDataStoreUrl(dataStore.name)}
                          onClick={(event) => handleDataStoreLinkClick(event, dataStore.name)}
                          tabIndex={-1}
                        />
                        <a
                          className={dataStoreNameLink}
                          href={getDataStoreUrl(dataStore.name)}
                          onClick={(event) => handleDataStoreLinkClick(event, dataStore.name)}>
                          <Typography variant='caption' component='p'>
                            {dataStore.name}
                          </Typography>
                        </a>
                      </>
                    )}
                  </TableCell>
                  <TableCell
                    data-testid={`${dataStore.name}-num-keys`}
                    align='right'
                    className={`${
                      dataStore.state === DataStoreState.DELETED
                        ? dataStoresListCellDeleted
                        : dataStoresListCell
                    } ${dataStore.state !== DataStoreState.DELETED ? dataStoreLinkCell : ''}`}>
                    {dataStore.state !== DataStoreState.DELETED && (
                      <a
                        aria-hidden
                        className={dataStoreCellLink}
                        href={getDataStoreUrl(dataStore.name)}
                        onClick={(event) => handleDataStoreLinkClick(event, dataStore.name)}
                        tabIndex={-1}
                      />
                    )}
                    <Typography variant='body2'>{formatNumberToKMB(dataStore.numKeys)}</Typography>
                  </TableCell>
                  <TableCell
                    data-testid={`${dataStore.name}-total-size`}
                    align='right'
                    className={`${
                      dataStore.state === DataStoreState.DELETED
                        ? dataStoresListCellDeleted
                        : dataStoresListCell
                    } ${dataStore.state !== DataStoreState.DELETED ? dataStoreLinkCell : ''}`}>
                    {dataStore.state !== DataStoreState.DELETED && (
                      <a
                        aria-hidden
                        className={dataStoreCellLink}
                        href={getDataStoreUrl(dataStore.name)}
                        onClick={(event) => handleDataStoreLinkClick(event, dataStore.name)}
                        tabIndex={-1}
                      />
                    )}
                    <Typography variant='body2'>{formatBytes(dataStore.totalSizeBytes)}</Typography>
                  </TableCell>
                  {userHasDeletePermission && (
                    <TableCell
                      data-testid={`${dataStore.name}-actions`}
                      className={`${actionMenuCell} ${
                        dataStore.state !== DataStoreState.DELETED ? dataStoreLinkCell : ''
                      }`}
                      align='right'>
                      {dataStore.state !== DataStoreState.DELETED && (
                        <a
                          aria-hidden
                          className={dataStoreCellLink}
                          href={getDataStoreUrl(dataStore.name)}
                          onClick={(event) => handleDataStoreLinkClick(event, dataStore.name)}
                          tabIndex={-1}
                        />
                      )}
                      <IconButton
                        className={dataStoreActionMenuButton}
                        onClick={(event) => handleMenuOpen(event, dataStore.name ?? '')}
                        data-testid={`${dataStore.name}-action-menu`}
                        size='small'
                        color='secondary'
                        aria-label={`Action for ${dataStore.name}`}>
                        <MoreVertIcon />
                      </IconButton>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
          <TableFooter>
            <TableRow data-testid='pagination-row'>
              <TablePagination
                count={-1} // Use -1 for cursor-based pagination to show next/prev buttons only
                page={dataStoresPage}
                rowsPerPageOptions={[10, 15, 25]}
                rowsPerPage={rowsPerPage}
                onPageChange={(e, newPageNumber) => {
                  // Only allow navigation if we have a cursor for the target page or going backwards
                  const targetPageCursor = dataStoresPagination.get(newPageNumber);
                  if (newPageNumber < dataStoresPage || targetPageCursor !== undefined) {
                    void handleDataStoresPageChange(newPageNumber);
                  }
                }}
                onRowsPerPageChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                  const numItems = parseInt(event.target.value, 10);
                  void resetListDataStoresState(
                    currentPrefix,
                    showDeleted,
                    0,
                    true,
                    undefined,
                    numItems,
                  );
                  setRowsPerPage(numItems);
                }}
                labelRowsPerPage='Rows per page:'
                labelDisplayedRows={() =>
                  `${dataStoresPage * rowsPerPage + 1} - ${(dataStoresPage + 1) * rowsPerPage + 1}`
                }
                slotProps={{
                  actions: {
                    nextButton: {
                      disabled:
                        !dataStoresPagination.has(dataStoresPage + 1) ||
                        dataStoresPagination.get(dataStoresPage + 1) === undefined,
                    },
                    previousButton: {
                      disabled: dataStoresPage === 0,
                    },
                  },
                }}
              />
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
    );
  }

  return (
    <Grid container XSmall={12}>
      <div className='flex width-full flex-col gap-medium padding-bottom-medium medium:flex-row medium:items-center'>
        <div className='grow-1 min-width-0'>
          <TextField
            fullWidth
            size='small'
            onChange={(event) => searchBoxValueChanged(event)}
            onKeyDown={(event) => searchBoxKeyDown(event)}
            InputProps={{
              startAdornment: (
                <InputAdornment className={searchInputAdornment} position='start'>
                  <SearchIcon fontSize='small' />
                </InputAdornment>
              ),
              endAdornment: isSearchingDataStores && (
                <InputAdornment className={cancelInputAdornment} position='end'>
                  <CancelIcon onClick={handleSearchCancel} fontSize='small' />
                </InputAdornment>
              ),
              inputProps: { 'data-testid': 'searchDataStoresTextField' },
            }}
            // oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing search label; translation migration is out of scope.
            label='Prefix search Data Stores'
            id='search-data-stores'
            value={dataStoresSearchBoxValue}
          />
        </div>
        <div className='flex shrink-0 items-center gap-xsmall text-no-wrap self-start medium:self-auto'>
          <Switch
            aria-label={translate('Label.ShowDeleted')}
            checked={showDeleted}
            onChange={(e) => handleToggleShowDeleted(e)}
            size='small'
          />
          <Typography variant='smallLabel1' color='secondary'>
            {translate('Label.ShowDeleted')}
          </Typography>
        </div>
      </div>
      <Grid container item XSmall={12}>
        <Card variant='outlined' className={dsCard}>
          <CardContent>{content}</CardContent>
        </Card>
      </Grid>
      {menuOptions}
    </Grid>
  );
};

export default withTranslation(ListDataStoresView, [TranslationNamespace.DataStoresManager]);
