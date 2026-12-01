import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Router from 'next/router';
import { Divider, Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  BuilderChatSideFillIcon,
  BuilderChatSideIcon,
  BuilderHomeFillIcon,
  BuilderHomeIcon,
  Grid,
  RobloxIcon,
  StudioIcon,
  useMediaQuery,
} from '@rbx/ui';
import WorkplaceSelector from '../../components/WorkplaceSelector';
import {
  clickNavPrimaryRailCollapseEventModel,
  clickRailEventModel,
} from '../../event/eventConstants';
import useNavigationConfigs from '../../hooks/useNavigationConfigs';
import useScrollStyles from '../../hooks/useScrollStyles';
import { LABEL_SWAP_DELAY, RAIL_ICON_ONLY_STORAGE_KEY } from '../../layout/constants';
import { useRailContext } from '../../layout/providers/RailProvider';
import type { TSendEvent } from '../../providers/EventProvider';
import { useWorkspaces, CreatorType } from '../../providers/WorkspaceProvider';
import type { TProductKey } from '../../types';
import { ProductKey } from '../../types';
import useProductUrls from '../../utils/useProductUrls';
import { FinanceFillIcon, FinanceIcon } from '../icons/FinanceIcon';
import { CURRENT_PRIMARY_RAIL_ORDER, REORDERED_PRIMARY_RAIL_ORDER } from '../primaryRailOrder';
import useRailStyles from './Rail.styles';
import RailHeader from './RailHeader';
import RailItem from './RailItem';
import UnauthSignInTransition from './UnauthSignInTransition';

const FINANCES_PATHS = [
  '/dashboard/devex',
  '/dashboard/transactions',
  '/dashboard/account-information',
  '/dashboard/billing',
  '/dashboard/payments',
  '/dashboard/revenue-share-agreements',
  '/dashboard/group/payouts',
  '/dashboard/group/revenue-share-agreements',
];

const CREATOR_WALLETS_FINANCES_PATHS = [
  '/dashboard/finance/analytics',
  '/dashboard/finance/overview',
  '/dashboard/roblox-wallet',
];

export const isFinancesPath = (pathname: string, showCreatorWallets: boolean): boolean =>
  FINANCES_PATHS.includes(pathname) ||
  (showCreatorWallets &&
    CREATOR_WALLETS_FINANCES_PATHS.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`),
    ));

type TPrimaryRailContentProps = {
  sendEvent: TSendEvent;
  openStudio: VoidFunction;
  login: VoidFunction;
  pathname: string;
  isAuth: boolean;
  isLoading: boolean;
  stickyFooter?: boolean;
  stickyHeader?: boolean;
  onWorkspaceMenuOpenChange?: (open: boolean) => void;
};

export const PrimaryRailContent: React.FC<TPrimaryRailContentProps> = ({
  pathname,
  isAuth,
  isLoading,
  stickyFooter = false,
  stickyHeader = false,
  openStudio,
  sendEvent,
  login,
  onWorkspaceMenuOpenChange,
}) => {
  const {
    cx,
    classes: {
      railBody,
      railContainer,
      railHeader,
      railContainerIconOnly,
      railContainerLabeledCollapse,
      railContainerLabels,
      railContainerSticky,
      railContainerTransition,
      railFooter,
    },
  } = useRailStyles();
  const {
    classes: { scroll },
  } = useScrollStyles();

  const {
    iconOnly,
    primaryRailCompact: compact,
    drawerVariant,
    enableCollapsedLabels,
    allToolsOpen,
    learnOpen,
    isReady,
    shouldAnimate,
    setIconOnly,
    setLearnOpen,
    setAllToolsOpen,
    setPrimaryRailOpen,
  } = useRailContext();

  const { creatorWalletsNavigation, currentProduct, disableProducts, enableNavigationReorder } =
    useNavigationConfigs();
  const {
    currentWorkspace: { creatorType },
  } = useWorkspaces();

  const { translate } = useTranslation();
  const hideStudio = useMediaQuery((theme) => theme.breakpoints.down('Medium'));
  const [showCollapsedToggleLabel, setShowCollapsedToggleLabel] = useState(iconOnly);

  useEffect(() => {
    if (iconOnly === showCollapsedToggleLabel) {
      return undefined;
    }
    const timeout = setTimeout(
      () => setShowCollapsedToggleLabel(iconOnly),
      shouldAnimate ? LABEL_SWAP_DELAY : 0,
    );
    return () => clearTimeout(timeout);
  }, [iconOnly, shouldAnimate, showCollapsedToggleLabel]);

  const { Dashboard, Store, Forum, Ads, Roblox, Documentation } = useProductUrls();

  const isOnDocsite = ['Documentation', 'Assistant'].includes(currentProduct);

  const [pendingActive, setPendingActive] = useState<string | null>(null);

  const selectItem = useCallback(
    (event: string, activeKey?: string) => {
      sendEvent(clickRailEventModel(event));
      if (activeKey != null) {
        setPendingActive(activeKey);
      }
      if (drawerVariant === 'temporary' && event !== 'Learn') {
        setPrimaryRailOpen(false);
      }

      if (event === 'Learn') {
        if (isOnDocsite) {
          setLearnOpen(true);
        }
      } else {
        setLearnOpen(false);
      }
    },
    [drawerVariant, sendEvent, setLearnOpen, setPrimaryRailOpen, isOnDocsite],
  );

  const routeActive = useMemo(() => {
    if (learnOpen) {
      return 'Documentation';
    }

    if (pathname.startsWith(Dashboard.updates)) {
      return ProductKey.Updates;
    }

    if (currentProduct === ProductKey.CreatorDashboard) {
      if (pathname.startsWith(Dashboard.creations)) {
        return 'Creations';
      }

      if (pathname.startsWith(Dashboard.analytics)) {
        return 'Analytics';
      }

      if (isFinancesPath(pathname, creatorWalletsNavigation?.visible === true)) {
        return 'Finances';
      }

      if (pathname.startsWith(Dashboard.collaborations)) {
        return 'Collaboration';
      }
    }

    const productPaths: TProductKey[] = [
      ProductKey.Home,
      ProductKey.Documentation,
      ProductKey.Store,
      ProductKey.Forum,
      ProductKey.Advertise,
      ProductKey.Updates,
      ProductKey.Talent,
    ];

    if (productPaths.includes(currentProduct)) {
      return currentProduct;
    }

    return null;
  }, [
    learnOpen,
    currentProduct,
    pathname,
    Dashboard.creations,
    Dashboard.analytics,
    Dashboard.collaborations,
    Dashboard.updates,
    creatorWalletsNavigation?.visible,
  ]);

  if (pendingActive != null && routeActive === pendingActive) {
    setPendingActive(null);
  }
  const active = pendingActive ?? routeActive;

  useEffect(() => {
    const events = Router.events;
    if (!events) {
      return undefined;
    }
    const revertPending = () => {
      setPendingActive(null);
    };
    events.on('routeChangeError', revertPending);
    return () => {
      events.off('routeChangeError', revertPending);
    };
  }, []);

  if (isLoading) {
    return (
      <Grid
        classes={{
          root: cx(scroll, railContainer, {
            [railContainerTransition]: isReady,
            [railContainerIconOnly]: compact || iconOnly,
            [railContainerLabeledCollapse]: enableCollapsedLabels && (compact || iconOnly),
          }),
        }}>
        <RailHeader
          compact={compact}
          icon={<RobloxIcon />}
          label={translate('Label.Creator')}
          onClick={() => selectItem('Header')}
          href={Dashboard.home}
        />
      </Grid>
    );
  }

  const onSidebarToggleClick = () => {
    const next = !iconOnly;
    sendEvent(clickNavPrimaryRailCollapseEventModel(next ? 'collapse' : 'expand'));
    setIconOnly(next);
    try {
      localStorage.setItem(RAIL_ICON_ONLY_STORAGE_KEY, String(next));
    } catch {
      // Keep the sidebar usable when its preference cannot be persisted.
    }
  };

  const primaryItems = {
    Home: (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<BuilderHomeIcon />}
        active={active === 'Home'}
        activeIcon={<BuilderHomeFillIcon />}
        label={translate('Heading.Home')}
        onClick={() => selectItem('Home', 'Home')}
        href={Dashboard.home}
      />
    ),
    Creations: isAuth && (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<Icon name='icon-regular-folder' size='Medium' />}
        activeIcon={<Icon name='icon-filled-folder' size='Medium' />}
        active={active === 'Creations'}
        label={translate('Heading.Creations')}
        onClick={() => selectItem('Creations', 'Creations')}
        href={Dashboard.creations}
      />
    ),
    Learn: (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<Icon name='icon-regular-book-open' size='Medium' />}
        activeIcon={<Icon name='icon-filled-book-open' size='Medium' />}
        active={active === 'Documentation'}
        label={translate('Heading.Learn')}
        onClick={() => selectItem('Learn', 'Documentation')}
        href={Documentation.home}
      />
    ),
    Store: !disableProducts?.includes(ProductKey.Store) && (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<Icon name='icon-regular-shopping-basket' size='Medium' />}
        activeIcon={<Icon name='icon-filled-shopping-basket' size='Medium' />}
        active={active === 'Store'}
        label={translate('Heading.Store')}
        onClick={() => selectItem('Store', 'Store')}
        href={Store.home}
      />
    ),
    Forum: (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<BuilderChatSideIcon />}
        activeIcon={<BuilderChatSideFillIcon />}
        active={active === 'Forum'}
        label={translate('Heading.Forums')}
        onClick={() => selectItem('Forum', 'Forum')}
        href={Forum.home}
      />
    ),
    Updates: (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<Icon name='icon-regular-megaphone-cheer' size='Medium' />}
        activeIcon={<Icon name='icon-filled-megaphone-cheer' size='Medium' />}
        active={active === ProductKey.Updates}
        label={translate('Heading.Updates')}
        onClick={() => selectItem(ProductKey.Updates, ProductKey.Updates)}
        href={Dashboard.updates}
      />
    ),
    Finances: isAuth && (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<FinanceIcon />}
        activeIcon={<FinanceFillIcon />}
        active={active === 'Finances'}
        label={translate('Heading.Finances')}
        onClick={() => selectItem('Finances', 'Finances')}
        href={creatorType === CreatorType.Group ? Dashboard.groupPayouts : Dashboard.finances}
      />
    ),
    Analytics: isAuth && (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<Icon name='icon-regular-chart-three-vertical-bars' size='Medium' />}
        activeIcon={<Icon name='icon-filled-chart-three-vertical-bars' size='Medium' />}
        active={active === 'Analytics'}
        label={translate('Title.Analytics')}
        onClick={() => selectItem('Analytics', 'Analytics')}
        href={Dashboard.analytics}
      />
    ),
    Collaboration: isAuth && creatorType === CreatorType.Group && (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        icon={<Icon name='icon-regular-two-people' size='Medium' />}
        activeIcon={<Icon name='icon-filled-two-people' size='Medium' />}
        active={active === 'Collaboration'}
        label={translate('Heading.Collaboration')}
        onClick={() => selectItem('Collaboration', 'Collaboration')}
        href={Dashboard.groupProfile}
      />
    ),
    Ads: isAuth && (
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        compact={compact}
        active={active === ProductKey.Advertise}
        icon={<Icon name='icon-regular-circle-line-target-cursor' size='Medium' />}
        activeIcon={<Icon name='icon-filled-circle-line-target-cursor' size='Medium' />}
        label={translate('Heading.Ads')}
        onClick={() => selectItem('Ads', ProductKey.Advertise)}
        href={Ads.home}
      />
    ),
    MainDivider: isAuth && drawerVariant !== 'temporary' && (
      <div className='padding-y-small width-full'>
        <Divider />
      </div>
    ),
    ToolsDivider: isAuth && drawerVariant !== 'temporary' && (
      <div className='padding-y-small width-full'>
        <Divider />
      </div>
    ),
  };
  const primaryOrder = enableNavigationReorder
    ? REORDERED_PRIMARY_RAIL_ORDER
    : CURRENT_PRIMARY_RAIL_ORDER;

  const workspace = isAuth ? (
    <WorkplaceSelector collapsed={compact} onMenuOpenChange={onWorkspaceMenuOpenChange} />
  ) : null;

  const headerContent = (
    <>
      <RailHeader
        compact={compact}
        enableAnimation={isReady}
        icon={<RobloxIcon />}
        label={translate('Label.Creator')}
        onClick={() => selectItem('Header')}
        href={Dashboard.home}
      />
      {stickyHeader && workspace}
    </>
  );

  const bodyContent = (
    <>
      {!stickyHeader && workspace}
      {primaryOrder.map((key) => (
        // oxlint-disable-next-line rbx/no-unwrapped-react-text -- Every record value is a React element or false; none can render bare text.
        <React.Fragment key={key}>{primaryItems[key]}</React.Fragment>
      ))}
      {isAuth ? (
        <RailItem
          enableAnimation={isReady && shouldAnimate}
          compact={compact}
          icon={<Icon name='icon-regular-three-dots-horizontal' size='Medium' />}
          label={translate('Heading.AllTools')}
          onClick={() => {
            sendEvent(clickRailEventModel('AllTools'));
            setAllToolsOpen(!allToolsOpen);
          }}
        />
      ) : enableCollapsedLabels ? (
        <RailItem
          enableAnimation={isReady && shouldAnimate}
          compact={compact}
          icon={<Icon name='icon-regular-arrow-right-to-portrait-rectangle' size='Medium' />}
          label={translate('Action.LogIn')}
          onClick={() => {
            sendEvent(clickRailEventModel('AllToolsLogin'));
            login();
          }}
        />
      ) : (
        <UnauthSignInTransition
          enableAnimation={isReady && shouldAnimate}
          onClick={() => {
            sendEvent(clickRailEventModel('AllToolsLogin'));
            login();
          }}
        />
      )}
    </>
  );

  const footerContent = (
    <>
      <RailItem
        enableAnimation={isReady && shouldAnimate}
        bottom
        compact={compact}
        icon={<RobloxIcon />}
        label={translate('Label.RobloxWebsite')}
        onClick={() => selectItem('RobloxWebsite')}
        href={Roblox.home}
      />
      {!hideStudio && (
        <RailItem
          enableAnimation={isReady && shouldAnimate}
          compact={compact}
          icon={<StudioIcon />}
          label={translate('Heading.Studio')}
          onClick={() => {
            selectItem('studio');
            openStudio();
          }}
        />
      )}
      {drawerVariant === 'persistent' && (
        <RailItem
          enableAnimation={isReady && shouldAnimate}
          compact={compact}
          icon={
            <Icon name={iconOnly ? 'icon-regular-sidebar' : 'icon-filled-sidebar'} size='Medium' />
          }
          label={translate(showCollapsedToggleLabel ? 'Label.Show' : 'Label.HideSidebar')}
          tooltip={showCollapsedToggleLabel ? translate('Label.ShowSidebar') : undefined}
          onClick={onSidebarToggleClick}
        />
      )}
    </>
  );

  const sticky = stickyHeader || stickyFooter;
  const scrollingContent = (
    <>
      {!stickyHeader && headerContent}
      {bodyContent}
      {!stickyFooter && footerContent}
    </>
  );

  return (
    <Grid
      classes={{
        root: cx({ [scroll]: !sticky }, railContainer, {
          [railContainerSticky]: sticky,
          [railContainerTransition]: isReady,
          [railContainerIconOnly]: compact || iconOnly,
          [railContainerLabeledCollapse]: enableCollapsedLabels && (compact || iconOnly),
          [railContainerLabels]: enableCollapsedLabels,
        }),
      }}>
      {stickyHeader && (
        <div data-testid='primary-rail-header' className={railHeader}>
          {headerContent}
        </div>
      )}
      {sticky ? (
        <div
          data-testid='primary-rail-body'
          className={cx(railBody, { [railContainerLabels]: enableCollapsedLabels })}>
          {scrollingContent}
        </div>
      ) : (
        scrollingContent
      )}
      {stickyFooter && (
        <div
          data-testid='primary-rail-footer'
          className={cx(railFooter, { [railContainerLabels]: enableCollapsedLabels })}>
          {footerContent}
        </div>
      )}
    </Grid>
  );
};

export default PrimaryRailContent;
