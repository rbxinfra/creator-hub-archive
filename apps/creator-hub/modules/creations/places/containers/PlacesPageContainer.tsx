import type { ChangeEvent, FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import Router, { useRouter } from 'next/router';
import { buildTitle, HubMeta } from '@rbx/creator-hub-history';
import { useFlag } from '@rbx/flags';
import { useTranslation } from '@rbx/intl';
import { Grid, Tab } from '@rbx/ui';
import { enablePlayerRouting } from '@generated/flags/matchmaking';
import PlayerRoutingTabLabel from '@modules/matchmaking/components/PlayerRouting/PlayerRoutingTabLabel';
import PlayerRoutingContainer from '@modules/matchmaking/container/PlayerRoutingContainer';
import { Item } from '@modules/miscellaneous/common';
import { HorizontalTabs } from '@modules/miscellaneous/components';
import CreatedPlacesContainer from '../../createdPlaces/containers/CreatedPlacesContainer';
import PlacesContainer from './PlacesContainer';

// Player Routing configures how players join, not a creation, so it stays out of the Item enum.
const PLAYER_ROUTING_TAB = 'PlayerRouting';

type PlacesPageTab = Item | typeof PLAYER_ROUTING_TAB;

const itemValues: readonly string[] = Object.values(Item);

const isItem = (value: unknown): value is Item =>
  typeof value === 'string' && itemValues.includes(value);

const getActiveItemType = (
  activeTab: unknown,
  isPlayerRoutingFlagReady: boolean,
  isPlayerRoutingEnabled: boolean,
): PlacesPageTab | null => {
  if (activeTab !== PLAYER_ROUTING_TAB) {
    return isItem(activeTab) ? activeTab : Item.Places;
  }
  // Wait for the flag instead of opening Places and then switching tabs.
  if (!isPlayerRoutingFlagReady) {
    return null;
  }
  return isPlayerRoutingEnabled ? PLAYER_ROUTING_TAB : Item.Places;
};

const PlacesPageContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const {
    query: { activeTab, id },
  } = useRouter();

  const universeId = Number(id);
  const { ready: isPlayerRoutingFlagReady, value: isPlayerRoutingFlagEnabled } = useFlag(
    enablePlayerRouting,
    { universeId: Number.isInteger(universeId) ? universeId : 0 },
  );
  const isPlayerRoutingEnabled = isPlayerRoutingFlagReady && isPlayerRoutingFlagEnabled;

  const menuItems = useMemo(() => {
    return [
      { type: Item.Places, nameKey: 'Heading.Places' },
      { type: Item.CreatedPlaces, nameKey: 'Heading.CreatedPlaces' },
    ];
  }, []);

  const activeItemType = getActiveItemType(
    activeTab,
    isPlayerRoutingFlagReady,
    isPlayerRoutingEnabled,
  );

  const handleMenuChange = useCallback(async (_: ChangeEvent<unknown>, value: unknown) => {
    await Router.push({
      pathname: Router.pathname,
      query: {
        ...Router.query,
        activeTab: String(value),
      },
    });
  }, []);

  const { translate } = useTranslation();

  return (
    <Grid container direction='column'>
      <Grid item XSmall={12}>
        <HorizontalTabs value={activeItemType ?? false} onChange={handleMenuChange}>
          {menuItems.map((menuItem) => (
            <Tab key={menuItem.type} value={menuItem.type} label={translate(menuItem.nameKey)} />
          ))}
          {isPlayerRoutingEnabled ? (
            <Tab value={PLAYER_ROUTING_TAB} label={<PlayerRoutingTabLabel />} />
          ) : null}
        </HorizontalTabs>
      </Grid>
      {activeItemType === Item.Places ? (
        <>
          <HubMeta hubOnly title={buildTitle(translate('Heading.Places'))} />
          <PlacesContainer />
        </>
      ) : null}
      {activeItemType === Item.CreatedPlaces ? (
        <>
          <HubMeta hubOnly title={buildTitle(translate('Heading.CreatedPlaces'))} />
          <CreatedPlacesContainer />
        </>
      ) : null}
      {activeItemType === PLAYER_ROUTING_TAB ? <PlayerRoutingContainer /> : null}
    </Grid>
  );
};

export default PlacesPageContainer;
