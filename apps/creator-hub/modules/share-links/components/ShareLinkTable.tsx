import type { FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import type { AffiliateLink } from '@rbx/client-affiliate-links-api/v1';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { Link, Tooltip } from '@rbx/ui';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { analyticsUserAcquisitionNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import type { GenericTablePaginationSpec } from '@modules/charts-generic/tables/GenericTablePagination';
import GenericTableV2 from '@modules/charts-generic/tables/GenericTableV2';
import type { TableColumnConfig } from '@modules/charts-generic/tables/types/GenericColumnType';
import { ColumnType } from '@modules/charts-generic/tables/types/GenericColumnType';
import type {
  ActionCellAction,
  CellDataType,
} from '@modules/charts-generic/tables/types/GenericTableType';
import buildExperienceAnalyticsUrlWithParams from '@modules/charts-generic/utils/analyticsUrlBuilder';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate } from '@modules/miscellaneous/utils/dateUtils';
import getShareLink from './getShareLink';
import {
  CopyLinkIcon,
  EditLinkIcon,
  VanityLinkMarkerIcon,
  ViewAcquisitionIcon,
} from './ShareLinkTableIcons';
import ShareLinkUrlCell, { URL_COLUMN_WIDTH_WEIGHT } from './ShareLinkUrlCell';

enum ShareLinkColumn {
  CampaignName = 'campaignName',
  Target = 'target',
  DateCreated = 'dateCreated',
  LaunchData = 'launchData',
  Url = 'url',
  Actions = 'actions',
}

enum ShareLinkAction {
  Copy = 'copy',
  Edit = 'edit',
  ViewAcquisition = 'viewAcquisition',
}

type TRow = Map<ShareLinkColumn, CellDataType<ShareLinkAction, AffiliateLink>>;

const columnConfigs: TableColumnConfig<ShareLinkColumn>[] = [
  {
    columnKey: ShareLinkColumn.CampaignName,
    columnType: ColumnType.Other,
    titleKey: translationKey('Label.CampaignName', TranslationNamespace.ShareLinksManagement),
    endAdormentColumnKeyInCompactView: ShareLinkColumn.Actions,
  },
  {
    columnKey: ShareLinkColumn.Target,
    columnType: ColumnType.Other,
    titleKey: translationKey('Label.Target', TranslationNamespace.ShareLinksManagement),
  },
  {
    columnKey: ShareLinkColumn.DateCreated,
    columnType: ColumnType.Text,
    titleKey: translationKey('Label.DateCreated', TranslationNamespace.ShareLinksManagement),
  },
  {
    columnKey: ShareLinkColumn.LaunchData,
    columnType: ColumnType.Other,
    titleKey: translationKey('Label.LaunchData', TranslationNamespace.ShareLinksManagement),
  },
  {
    columnKey: ShareLinkColumn.Url,
    columnType: ColumnType.Other,
    titleKey: translationKey('Label.Url', TranslationNamespace.ShareLinksManagement),
    widthWeight: URL_COLUMN_WIDTH_WEIGHT,
  },
  {
    columnKey: ShareLinkColumn.Actions,
    columnType: ColumnType.Actions,
    titleKey: translationKey('Title.Table.Actions', TranslationNamespace.Analytics),
    titleOverride: '',
    columnAlignment: 'right',
  },
];

type TShareLinkTableProps = {
  shareLinks: AffiliateLink[];
  copyLink: (url: string) => void;
  editLink: (affiliateLink: AffiliateLink) => void;
  pagination: GenericTablePaginationSpec;
};

const ShareLinkTable: FunctionComponent<TShareLinkTableProps> = ({
  shareLinks,
  copyLink,
  editLink,
  pagination,
}) => {
  const { translate, translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
  const { group, permissions, isPermissionsLoading: isGroupLoading } = useCurrentGroup();
  const router = useRouter();

  // User can view analytics if they are in a user context or group context with canViewUniverseAnalytics eligibility
  const canViewAnalytics = isGroupLoading
    ? undefined
    : group == null || permissions?.canViewUniverseAnalytics === true;

  const onClickViewAcquisition = useCallback(
    (affiliateLink: AffiliateLink) => {
      if (!affiliateLink.universe?.universeId) {
        return;
      }
      const url = buildExperienceAnalyticsUrlWithParams(
        analyticsUserAcquisitionNavigationItem,
        {},
        affiliateLink.universe.universeId,
      );
      void router.push(url);
    },
    [router],
  );

  const rowData = useMemo(
    () =>
      shareLinks.map((shareLink): TRow => {
        const { campaignName, createdUtc, universe, referralCodeType, launchData } = shareLink;
        const link = getShareLink(shareLink);

        const actions: ActionCellAction<ShareLinkAction, AffiliateLink>[] = [
          {
            actionType: ShareLinkAction.Copy,
            actionOn: shareLink,
            onActionInvoked: () => copyLink(link),
            displayLabel: translate('Action.CopyLink'),
            renderedAsInNonCompactTable: 'dedicated-button',
            Icon: CopyLinkIcon,
          },
          {
            actionType: ShareLinkAction.Edit,
            actionOn: shareLink,
            onActionInvoked: editLink,
            displayLabel: translateWithNamespace(TranslationNamespace.Controls, 'Action.Edit'),
            renderedAsInNonCompactTable: 'dedicated-button',
            Icon: EditLinkIcon,
          },
        ];
        if (universe?.universeId && canViewAnalytics === true) {
          actions.push({
            actionType: ShareLinkAction.ViewAcquisition,
            actionOn: shareLink,
            onActionInvoked: onClickViewAcquisition,
            displayLabel: translate('Label.ViewAcquisition'),
            renderedAsInNonCompactTable: 'dedicated-button',
            Icon: ViewAcquisitionIcon,
          });
        }

        return new Map<ShareLinkColumn, CellDataType<ShareLinkAction, AffiliateLink>>([
          [
            ShareLinkColumn.CampaignName,
            {
              type: ColumnType.Other,
              value: (
                <span className='flex items-center gap-small'>
                  <span>{campaignName}</span>
                  {referralCodeType === 'Custom' && (
                    <Tooltip
                      title={translate('Label.VanityLinkTooltip')}
                      placement='top'
                      arrow
                      enterTouchDelay={0}>
                      <span className='inline-flex'>
                        <VanityLinkMarkerIcon />
                      </span>
                    </Tooltip>
                  )}
                </span>
              ),
            },
          ],
          [
            ShareLinkColumn.Target,
            {
              type: ColumnType.Other,
              value:
                universe?.rootPlaceId && universe.universeName ? (
                  <Link
                    href={`https://www.${process.env.robloxSiteDomain}/games/${universe.rootPlaceId}`}
                    target='_blank'>
                    {universe.universeName}
                  </Link>
                ) : (
                  translate('Label.EmptyExperienceLink')
                ),
            },
          ],
          [
            ShareLinkColumn.DateCreated,
            { type: ColumnType.Text, value: formatDate(createdUtc, locale ?? Locale.English) },
          ],
          [
            ShareLinkColumn.LaunchData,
            {
              type: ColumnType.Other,
              value: launchData ? (
                decodeURI(launchData)
              ) : (
                <span className='content-muted'>{translate('Label.None')}</span>
              ),
            },
          ],
          [
            ShareLinkColumn.Url,
            {
              type: ColumnType.Other,
              value: <ShareLinkUrlCell url={link} />,
            },
          ],
          [ShareLinkColumn.Actions, { type: ColumnType.Actions, actions }],
        ]);
      }),
    [
      canViewAnalytics,
      copyLink,
      editLink,
      locale,
      onClickViewAcquisition,
      shareLinks,
      translate,
      translateWithNamespace,
    ],
  );

  const getRowKey = useCallback(
    (_: TRow, index: number) => shareLinks[index]?.linkId ?? `${index}`,
    [shareLinks],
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

export default withTranslation(ShareLinkTable, [
  TranslationNamespace.Controls,
  TranslationNamespace.ShareLinksManagement,
]);
