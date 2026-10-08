import type { FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import { Link } from '@rbx/ui';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { GenericTablePaginationSpec } from '@modules/charts-generic/tables/GenericTablePagination';
import GenericTableV2 from '@modules/charts-generic/tables/GenericTableV2';
import type { TableColumnConfig } from '@modules/charts-generic/tables/types/GenericColumnType';
import { ColumnType } from '@modules/charts-generic/tables/types/GenericColumnType';
import type {
  ActionCellAction,
  CellDataType,
} from '@modules/charts-generic/tables/types/GenericTableType';
import type { CreatorLink } from '@modules/clients/creatorLinks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getBundleUrl, getCatalogUrl, getLookUrl } from '@modules/miscellaneous/urls/www';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import useCreatorLinkItemNames, { getCreatorLinkItemKey } from '../hooks/useCreatorLinkItemNames';
import { CopyLinkIcon, DeleteLinkIcon } from './ShareLinkTableIcons';
import ShareLinkUrlCell, { URL_COLUMN_WIDTH_WEIGHT } from './ShareLinkUrlCell';

enum MarketplaceShareLinkColumn {
  LinkName = 'linkName',
  Target = 'target',
  DateCreated = 'dateCreated',
  Url = 'url',
  Actions = 'actions',
}

enum MarketplaceShareLinkAction {
  Copy = 'copy',
  Delete = 'delete',
}

type TRow = Map<MarketplaceShareLinkColumn, CellDataType<MarketplaceShareLinkAction, CreatorLink>>;

const columnConfigs: TableColumnConfig<MarketplaceShareLinkColumn>[] = [
  {
    columnKey: MarketplaceShareLinkColumn.LinkName,
    columnType: ColumnType.Other,
    titleKey: translationKey('Label.LinkName', TranslationNamespace.ShareLinksManagement),
    endAdormentColumnKeyInCompactView: MarketplaceShareLinkColumn.Actions,
  },
  {
    columnKey: MarketplaceShareLinkColumn.Target,
    columnType: ColumnType.Other,
    titleKey: translationKey('Label.Target', TranslationNamespace.ShareLinksManagement),
  },
  {
    columnKey: MarketplaceShareLinkColumn.DateCreated,
    columnType: ColumnType.Text,
    titleKey: translationKey('Label.DateCreated', TranslationNamespace.ShareLinksManagement),
  },
  {
    columnKey: MarketplaceShareLinkColumn.Url,
    columnType: ColumnType.Other,
    titleKey: translationKey('Label.Url', TranslationNamespace.ShareLinksManagement),
    widthWeight: URL_COLUMN_WIDTH_WEIGHT,
  },
  {
    columnKey: MarketplaceShareLinkColumn.Actions,
    columnType: ColumnType.Actions,
    titleKey: translationKey('Title.Table.Actions', TranslationNamespace.Analytics),
    titleOverride: '',
    columnAlignment: 'right',
  },
];

type TMarketplaceShareLinkTableProps = {
  links: CreatorLink[];
  copyLink: (url: string) => void;
  deleteLink: (link: CreatorLink) => void;
  pagination: GenericTablePaginationSpec;
};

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
  pagination,
}) => {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const itemNames = useCreatorLinkItemNames(links);

  const rowData = useMemo(
    () =>
      links.map((link): TRow => {
        const itemUrl = getItemUrl(link.targetType, link.targetId);
        const itemName =
          itemNames.get(getCreatorLinkItemKey(link.targetType, link.targetId)) ?? link.targetId;
        const { shareUrl } = link;

        const actions: ActionCellAction<MarketplaceShareLinkAction, CreatorLink>[] = [];
        if (shareUrl) {
          actions.push({
            actionType: MarketplaceShareLinkAction.Copy,
            actionOn: link,
            onActionInvoked: () => copyLink(shareUrl),
            displayLabel: translate('Action.CopyLink'),
            renderedAsInNonCompactTable: 'dedicated-button',
            Icon: CopyLinkIcon,
          });
        }
        actions.push({
          actionType: MarketplaceShareLinkAction.Delete,
          actionOn: link,
          onActionInvoked: deleteLink,
          displayLabel: translate('Action.DeleteLink'),
          renderedAsInNonCompactTable: 'dedicated-button',
          Icon: DeleteLinkIcon,
          color: 'error',
        });

        return new Map<
          MarketplaceShareLinkColumn,
          CellDataType<MarketplaceShareLinkAction, CreatorLink>
        >([
          [
            MarketplaceShareLinkColumn.LinkName,
            {
              type: ColumnType.Other,
              value: link.linkName ?? (
                <span className='content-muted'>{translate('Label.None')}</span>
              ),
            },
          ],
          [
            MarketplaceShareLinkColumn.Target,
            {
              type: ColumnType.Other,
              value: itemUrl ? (
                <Link href={itemUrl} target='_blank'>
                  {itemName}
                </Link>
              ) : (
                itemName
              ),
            },
          ],
          [
            MarketplaceShareLinkColumn.DateCreated,
            {
              type: ColumnType.Text,
              value: link.createdTime ? formatDate(link.createdTime, locale ?? Locale.English) : '',
            },
          ],
          [
            MarketplaceShareLinkColumn.Url,
            {
              type: ColumnType.Other,
              value: <ShareLinkUrlCell url={shareUrl} />,
            },
          ],
          [MarketplaceShareLinkColumn.Actions, { type: ColumnType.Actions, actions }],
        ]);
      }),
    [copyLink, deleteLink, itemNames, links, locale, translate],
  );

  const getRowKey = useCallback(
    (_: TRow, index: number) => links[index]?.linkId ?? `${index}`,
    [links],
  );

  return (
    <GenericTableV2
      columnConfigs={columnConfigs}
      rowData={rowData}
      isDataLoading={false}
      isResponseFailed={false}
      isUserForbidden={false}
      showNoDataMessage={false}
      pagination={pagination}
      tableConfig={{ hover: true, tableBorder: true, stickyLastColumn: true }}
      getRowKey={getRowKey}
    />
  );
};

export default MarketplaceShareLinkTable;
