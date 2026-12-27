/* oxlint-disable rbx/no-hardcoded-translation-string -- Program owners confirmed this landing page is English-only. */
import React from 'react';
import { clsx as cx } from '@rbx/foundation-ui';
import { discoveryImage, coachingImage, communityImage } from '../constants/assetConstants';
import Carousel from './Carousel';
import Section from './Section';
import layoutStyles from './Layout.module.css';
import styles from './WhyJoin.module.css';

type Advantage = {
  image: string;
  alt: string;
  title: string;
  body: string;
};

const allAdvantages: Advantage[] = [
  {
    image: coachingImage,
    alt: 'Game developer working at a computer',
    title: 'Direct access to Roblox',
    body: 'Get coaching from Roblox designers, engineers, artists and staff. A dedicated workspace at Roblox HQ (Incubator only), and access to a talented community of creators, top devs, and alumni.',
  },
  {
    image: communityImage,
    alt: 'Creators and Roblox staff gathering at Roblox HQ',
    title: 'Get to market faster',
    body: 'Spend your time on the game, not the infrastructure, and get to market fast. Hosting, multiplayer, and every device are handled for you. Plus early access to new tech.',
  },
  {
    image: discoveryImage,
    alt: 'Roblox homepage showing featured games',
    title: 'Reach Millions at launch for select novel games',
    body: "Accelerate your game's trajectory with promotional support to reach a global audience.",
  },
];

export default function WhyJoin() {
  return (
    <Section title='Why Join' spacingClassName={layoutStyles.whyJoinSpacing}>
      <Carousel>
        {allAdvantages.map(({ image, alt, title, body }) => (
          <div
            key={title}
            className={cx(
              layoutStyles.card,
              styles.card,
              'flex flex-col bg-shift-100 gap-xlarge clip',
            )}>
            <img
              className='width-full max-width-full aspect-16-9'
              style={{ objectFit: 'cover' }}
              src={image}
              alt={alt}
            />
            <div
              className={cx(
                'flex',
                'flex-col',
                'items-start',
                'padding-x-xlarge',
                'padding-top-xsmall',
                'padding-bottom-xlarge',
                'gap-small',
              )}>
              <div className='flex flex-col padding-y-small gap-small'>
                <span className='text-heading-medium content-emphasis'>{title}</span>
                <span className='text-body-large content-default'>{body}</span>
              </div>
            </div>
          </div>
        ))}
      </Carousel>
    </Section>
  );
}
