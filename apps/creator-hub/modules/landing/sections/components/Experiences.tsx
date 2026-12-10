import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getPrettifiedNumber } from '@rbx/core';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d, ThumbnailTypes } from '@rbx/thumbnails';
import { Grid, Typography, Card, CardHeader, Chip, PeopleIcon, Avatar, Link } from '@rbx/ui';
import gamesClient, { type GameDetailResponse } from '@modules/clients/games';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { www } from '@modules/miscellaneous/urls';
import {
  bloxFruitsPath,
  fischPath,
  adoptMePath,
  bedWarsPath,
  petSimulatorPath,
  doorsPath,
  murderMystery2Path,
  dressToImpressPath,
} from '../../constants/gameConstants';
import useHasIntersected from '../../developerLanding/utils/useHasIntersected';
import mockGameDetailsResponse from '../../landing/constants/mockGameDetailsResponse';
import { getCreatorUrl } from '../utils/urlUtils';
import useExperiencesStyles from './Experiences.styles';

// Start the game details and thumbnail requests shortly before the grid scrolls into view.
const experienceMediaRootMargin = '0px 0px 200px';
const featuredGamesId = 'featured-games';
const featuredGamesHeadingId = 'featured-games-heading';

const featuredExperiences = [
  { id: 994732206, imageUrl: bloxFruitsPath },
  { id: 5750914919, imageUrl: fischPath },
  { id: 383310974, imageUrl: adoptMePath },
  { id: 2619619496, imageUrl: bedWarsPath },
  { id: 3317771874, imageUrl: petSimulatorPath },
  { id: 2440500124, imageUrl: doorsPath },
  { id: 66654135, imageUrl: murderMystery2Path },
  { id: 5203828273, imageUrl: dressToImpressPath },
];

export const Experience: FunctionComponent<
  React.PropsWithChildren<{
    details?: GameDetailResponse;
    imageUrl?: string;
  }>
> = ({ details, imageUrl }) => {
  const { translateHTML } = useTranslation();
  const [hover, setHover] = useState(false);
  const placeId = details?.rootPlaceId;
  const name = details?.name?.trim();
  const hasGameLink = placeId !== undefined && placeId > 0 && !!name;
  const creator = details?.creator;
  const creatorUrl =
    creator?.id && creator.id > 0 ? getCreatorUrl(creator.type ?? '', creator.id) : '';
  const {
    classes: {
      link,
      experienceContainer,
      imageContainer,
      image,
      blur,
      card,
      hoverStat,
      hoverContainer,
      hoverText,
      show,
    },

    cx,
  } = useExperiencesStyles();
  const linkClasses = useMemo(() => ({ root: link }), [link]);
  const cardClasses = useMemo(
    () => ({ root: cx(card, { [show]: hover }) }),
    [card, cx, hover, show],
  );
  const headerClasses = useMemo(
    () => ({ content: hoverContainer, title: hoverText, subheader: hoverText, action: hoverStat }),
    [hoverContainer, hoverText, hoverStat],
  );

  return (
    <Grid
      onTouchStart={() => {
        setHover(true);
      }}
      onMouseEnter={() => {
        setHover(true);
      }}
      onTouchEnd={() => {
        setHover(false);
      }}
      onMouseLeave={() => {
        setHover(false);
      }}
      className={experienceContainer}
      container
      item
      id={details?.name}>
      <Grid className={imageContainer}>
        {process.env.targetEnvironment === 'production' ? (
          details?.id ? (
            <Thumbnail2d
              data-testid='landing-experience-thumbnail'
              containerClass={cx(image, { [blur]: hover && hasGameLink })}
              targetId={details.id}
              type={ThumbnailTypes.universeThumbnail}
              alt={name ?? ''}
            />
          ) : null
        ) : (
          imageUrl && (
            <img
              data-testid='landing-experience-thumbnail'
              className={cx(image, { [blur]: hover && hasGameLink })}
              src={imageUrl}
              loading='lazy'
              decoding='async'
              alt={name ?? ''}
            />
          )
        )}
        {hasGameLink && (
          <Card classes={cardClasses}>
            <CardHeader
              classes={headerClasses}
              avatar={
                <Avatar alt={name} variant='rounded'>
                  <Thumbnail2d targetId={placeId} type={ThumbnailTypes.placeIcon} alt={name} />
                </Avatar>
              }
              title={
                <Link target='_blank' classes={linkClasses} href={www.getGameDetailsUrl(placeId)}>
                  {name}
                </Link>
              }
              subheader={
                creatorUrl && creator?.name?.trim()
                  ? translateHTML('Label.CreatorLink1', [
                      {
                        opening: 'linkStart',
                        closing: 'linkEnd',
                        content() {
                          return (
                            <Link target='_blank' classes={linkClasses} href={creatorUrl}>
                              {creator.name}
                            </Link>
                          );
                        },
                      },
                    ])
                  : undefined
              }
              action={
                <Chip
                  size='small'
                  color='secondary'
                  icon={<PeopleIcon />}
                  label={getPrettifiedNumber(details?.playing ?? 0)}
                />
              }
            />
          </Card>
        )}
      </Grid>
    </Grid>
  );
};

const Experiences: FunctionComponent<{
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}> = ({ scrollContainerRef }) => {
  const { translate } = useTranslation();
  const [gameDetails, setGameDetails] = useState<Record<number, GameDetailResponse>>();
  const [hasFocusedHeading, setHasFocusedHeading] = useState(false);
  const gridRef = useRef<HTMLElement>(null);
  const hasIntersected = useHasIntersected(gridRef, {
    rootRef: scrollContainerRef,
    rootMargin: experienceMediaRootMargin,
  });
  const shouldLoadMedia =
    hasIntersected || hasFocusedHeading || typeof IntersectionObserver === 'undefined';
  const handleHeadingFocus = useCallback(() => setHasFocusedHeading(true), []);
  const fetchLiveGameDetails = process.env.bedev1BaseDomain === 'roblox.com';
  const detailsById = fetchLiveGameDetails ? gameDetails : mockGameDetailsResponse;
  const isLoadingDetails = shouldLoadMedia && fetchLiveGameDetails && gameDetails === undefined;
  const headingText = translate('Heading.LargestOnlineExperiences');
  const {
    classes: { root, heading, experiencesContainer },
  } = useExperiencesStyles();

  useEffect(() => {
    if (!shouldLoadMedia || !fetchLiveGameDetails) {
      return;
    }

    const getGameDetails = async () => {
      try {
        const { data = [] } = await gamesClient.getDetails(featuredExperiences.map(({ id }) => id));
        const parsedData = data.reduce<Record<number, GameDetailResponse>>((acc, curr) => {
          acc[curr.id ?? 0] = curr;
          return acc;
        }, {});
        setGameDetails(parsedData);
      } catch {
        setGameDetails({});
      }
    };
    void getGameDetails();
  }, [shouldLoadMedia, fetchLiveGameDetails]);

  return (
    <Grid className={root} container direction='column' alignItems='center' justifyContent='center'>
      <Grid className={heading} item>
        <Typography id={featuredGamesHeadingId} variant='h3' component='h3' align='center'>
          {headingText && (
            <Link
              color='inherit'
              href={`#${featuredGamesId}`}
              onFocus={handleHeadingFocus}
              underline='hover'>
              {headingText}
            </Link>
          )}
        </Typography>
      </Grid>
      <Grid
        ref={gridRef}
        id={featuredGamesId}
        component='section'
        aria-labelledby={featuredGamesHeadingId}
        aria-busy={isLoadingDetails || undefined}
        className={experiencesContainer}
        container
        direction='row'
        tabIndex={isLoadingDetails ? 0 : -1}>
        {featuredExperiences.map(({ id, imageUrl }) => (
          <Experience
            key={id}
            details={shouldLoadMedia ? detailsById?.[id] : undefined}
            imageUrl={shouldLoadMedia ? imageUrl : undefined}
          />
        ))}
      </Grid>
    </Grid>
  );
};

export default withTranslation(Experiences, [TranslationNamespace.Landing]);
