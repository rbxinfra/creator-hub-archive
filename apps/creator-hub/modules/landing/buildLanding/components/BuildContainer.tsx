/* oxlint-disable rbx/no-hardcoded-translation-string -- Program owners confirmed this landing page is English-only. */
import { clsx as cx } from '@rbx/foundation-ui';
import { Flex } from '@modules/miscellaneous/components/Flex';
import Faq from './FAQ';
import Metrics from './Metrics';
import NovelGames from './NovelGames';
import Programs from './Programs';
import Testimonials, { type Testimonial } from './Testimonials';
import TopHero from './TopHero';
import WhyJoin from './WhyJoin';
import layoutStyles from './Layout.module.css';

// Preview copy supplied by Ceren on November 6; Brian is obtaining final approvals.
const testimonials: readonly Testimonial[] = [
  {
    id: 'drifters',
    quote:
      'Developing on Roblox brought me back to the creative mindset I had when I first started making games: getting a little magic on screen quickly and putting it in players’ hands. That loop is faster on Roblox than anywhere else I’ve worked.',
    creator: 'Alex Seropian',
    studioAndGame: 'Look North World / Drifters',
  },
  {
    id: 'starforged',
    quote:
      'We run one of the top-rated mobile games, but we had a lot to learn on Roblox. Feedback from the people running the platform was invaluable as we designed, built, and test-marketed Starforged.',
    creator: 'John Welch',
    studioAndGame: 'Making Fun / Starforged',
  },
  {
    id: 'hidden-portals',
    quote:
      'Dive into the games and the community, and become a Robloxian yourself before forcing an idea to work. The Incubator gave us the guidance and feedback to find a clearer direction for Hidden Portals and launch with more confidence.',
    creator: 'Michael Herriger',
    studioAndGame: 'Atlas Creative / Hidden Portals',
  },
  {
    id: 'divine',
    quote:
      'The Incubator pushed us out of our rhythm and into new tech like animation graphs and server authority. Divine became our playground, and soon there won’t be a game from our team we can’t trace back to something we tried there.',
    creator: 'Jonathan Courtney (WhoseTrade)',
    studioAndGame: 'Plaything / Divine',
  },
];

export default function BuildContainer() {
  return (
    <div lang='en' className={cx('max-width-[1500px]', 'margin-x-auto')}>
      {/* NOTE(@zwang, 02/18/26): this is to offset the 32px padding applied by default to page
          content, this page is the first "landing" page that uses the new layout */}
      <Flex className={cx('margin-x-[-32px]')} flexDirection='column' alignItems='stretch'>
        <TopHero />
        <Metrics />
        <WhyJoin />
        <NovelGames />
        <Programs />
        <Testimonials title='Testimonials' testimonials={testimonials} />
        <Faq />
        <Flex
          className={cx(layoutStyles.container, layoutStyles.maxWidthContainer, 'gap-small')}
          flexDirection='column'>
          <span className='text-caption-medium content-default'>
            *Q3 2026 **Reflects the 12 months ended September 30, 2026
          </span>
          <span className='text-caption-medium content-default'>
            Our creator ecosystem includes many hobbyists. Of the millions of creators monetizing on
            Roblox, over 45,000 are part of our Devex program, with the median creator receiving
            over $1,500 USD during the twelve months ended September 30, 2026.
          </span>
        </Flex>
      </Flex>
    </div>
  );
}
