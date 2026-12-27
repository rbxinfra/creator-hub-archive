import type { FunctionComponent } from 'react';
import React from 'react';
import type { TGroup } from '@modules/authentication/types';
import { Asset } from '@modules/miscellaneous/common';
import TaxonomyAnnouncementBanner from '../../avatarItem/components/TaxonomyAnnouncementBanner';
import MomentsCreationsToolbar from '../../moments/components/MomentsCreationsToolbar';
import MomentsSubmenu from '../../moments/components/MomentsSubmenu';
import CreationAccessBlockedBannerContainer from '../../verification/components/CreationAccessBlockedBannerContainer';
import CreationsSubmenu from '../components/CreationsSubmenu';
import CreationsToolbar from '../components/CreationsToolbar';
import type MenuState from '../interfaces/MenuState';

export interface CreationsIANavigationControlsProps {
  menuState: MenuState;
  onMenuStateChange: (newState: MenuState) => void;
  group: TGroup | null;
}

const CreationsIANavigationControls: FunctionComponent<
  React.PropsWithChildren<CreationsIANavigationControlsProps>
> = ({ menuState, onMenuStateChange, group }) => {
  const eventItemTypes = [Asset.UpcomingEvent, Asset.PastEvent, Asset.DraftEvent];
  const isEventItem = menuState.submenuItem
    ? eventItemTypes.includes(menuState.submenuItem.type)
    : false;

  return (
    <>
      {menuState.menuItem.type === Asset.TShirt && <TaxonomyAnnouncementBanner />}
      <div className='flex justify-between padding-top-small'>
        {menuState.menuItem.type === Asset.TShirt && <CreationAccessBlockedBannerContainer />}
        {!isEventItem && (
          <div className='flex width-full padding-bottom-large [align-content:flex-start] [row-gap:12px] justify-between flex-row items-center wrap'>
            {menuState.menuItem.type === Asset.Moments ? (
              <>
                <MomentsSubmenu />
                <MomentsCreationsToolbar />
              </>
            ) : (
              <>
                {menuState.submenuItem && (
                  <CreationsSubmenu
                    menuState={menuState}
                    onMenuStateChange={onMenuStateChange}
                    group={group}
                  />
                )}
                <CreationsToolbar menuState={menuState} />
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default CreationsIANavigationControls;
