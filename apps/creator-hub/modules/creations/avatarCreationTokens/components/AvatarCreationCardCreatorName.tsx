import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { Link, Skeleton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

export interface AvatarCreationCardCreatorNameProps {
  creatorUserId: number;
  creatorName: string;
  isLoading: boolean;
}

const AvatarCreationCardCreatorName: FunctionComponent<
  React.PropsWithChildren<AvatarCreationCardCreatorNameProps>
> = ({ creatorUserId, creatorName, isLoading }) => {
  const { translateHTML } = useTranslation();

  const getProfileUrl = useMemo(() => {
    return new URL(`/users/${creatorUserId}/profile`, `https://${process.env.robloxSiteDomain}`)
      .href;
  }, [creatorUserId]);

  return (
    <div className='text-body-small content-muted text-truncate-end text-no-wrap'>
      {translateHTML(
        'Label.AvatarCreationsCreatorName',
        [
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content(chunks) {
              return (
                <>
                  <span>&nbsp;</span>
                  <Link href={getProfileUrl} target='_blank' underline='hover'>
                    {chunks}
                  </Link>
                </>
              );
            },
          },
        ],
        {
          creatorName: isLoading ? (
            <Skeleton width={80} data-testid='loading-skeleton' />
          ) : (
            <span>{creatorName}</span>
          ),
        },
      )}
    </div>
  );
};

export default AvatarCreationCardCreatorName;
