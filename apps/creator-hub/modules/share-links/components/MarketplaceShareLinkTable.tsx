import type { FunctionComponent } from 'react';
import { useState } from 'react';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import type { TTablePaginationProps } from '@rbx/ui';
import {
  DeleteOutlinedIcon,
  FileCopyOutlinedIcon,
  IconButton,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
} from '@rbx/ui';
import type { CreatorLink } from '@modules/clients/creatorLinks';
import { getBundleUrl, getCatalogUrl, getLookUrl } from '@modules/miscellaneous/urls/www';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import useCreatorLinkItemNames, { getCreatorLinkItemKey } from '../hooks/useCreatorLinkItemNames';
import useShareLinkTableStyles from './ShareLinkTable.styles';

type TMarketplaceShareLinkTableProps = {
  links: CreatorLink[];
  copyLink: (url: string) => void;
  deleteLink: (link: CreatorLink) => void;
} & Pick<
  TTablePaginationProps,
  'onPageChange' | 'onRowsPerPageChange' | 'rowsPerPage' | 'count' | 'page'
>;

const getItemUrl = (targetType: string, targetId: string) => {
  const id = Number(targetId);
  switch (targetType) {
    case 'asset':
      return getCatalogUrl(id);
    case 'bundle':
      return getBundleUrl(id);
    case 'look':
      return getLookUrl(id);
    default:
      return undefined;
  }
};

const MarketplaceShareLinkTable: FunctionComponent<TMarketplaceShareLinkTableProps> = ({
  links,
  copyLink,
  deleteLink,
  ...paginationProps
}) => {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const {
    classes: {
      tableContainer,
      shrinkingTableCell,
      actionColumn,
      actionColumnVisible,
      hoveredRowBackground,
    },
    cx,
  } = useShareLinkTableStyles();
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const itemNames = useCreatorLinkItemNames(links);

  return (
    <TableContainer classes={{ root: tableContainer }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>{translate('Label.LinkName')}</TableCell>
            <TableCell>{translate('Label.Target')}</TableCell>
            <TableCell>{translate('Label.DateCreated')}</TableCell>
            <TableCell classes={{ root: shrinkingTableCell }}>{translate('Label.Url')}</TableCell>
            <TableCell classes={{ root: actionColumn }} />
          </TableRow>
        </TableHead>
        <TableBody>
          {links.map((link, index) => {
            const itemUrl = getItemUrl(link.targetType, link.targetId);
            const itemName = itemNames.get(getCreatorLinkItemKey(link.targetType, link.targetId));
            const { shareUrl } = link;

            return (
              <TableRow
                key={link.linkId}
                classes={{
                  root: cx({ [hoveredRowBackground]: hoveredRow === index }),
                }}
                onMouseEnter={() => setHoveredRow(index)}
                onMouseLeave={() => setHoveredRow(null)}>
                <TableCell>
                  {link.linkName ?? (
                    <Typography color='disabled'>{translate('Label.None')}</Typography>
                  )}
                </TableCell>
                <TableCell>
                  {itemUrl ? (
                    <Link href={itemUrl} target='_blank'>
                      {itemName ?? link.targetId}
                    </Link>
                  ) : (
                    (itemName ?? link.targetId)
                  )}
                </TableCell>
                <TableCell>
                  {link.createdTime ? formatDate(link.createdTime, locale ?? Locale.English) : null}
                </TableCell>
                <TableCell classes={{ root: shrinkingTableCell }}>
                  {shareUrl && (
                    <Tooltip
                      title={shareUrl}
                      placement='top'
                      enterTouchDelay={0}
                      leaveTouchDelay={3000}>
                      <Typography variant='codeDense'>{shareUrl}</Typography>
                    </Tooltip>
                  )}
                </TableCell>
                <TableCell
                  classes={{
                    root: cx(actionColumn, { [actionColumnVisible]: hoveredRow === index }),
                  }}>
                  {shareUrl && (
                    <IconButton
                      color='default'
                      aria-label={translate('Action.CopyLink')}
                      onClick={() => copyLink(shareUrl)}>
                      <FileCopyOutlinedIcon fontSize='large' />
                    </IconButton>
                  )}
                  <IconButton
                    color='default'
                    aria-label={translate('Action.DeleteLink')}
                    onClick={() => deleteLink(link)}>
                    <DeleteOutlinedIcon fontSize='large' />
                  </IconButton>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TablePagination rowsPerPageOptions={[10, 25, 50, 100]} {...paginationProps} />
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>
  );
};

export default MarketplaceShareLinkTable;
