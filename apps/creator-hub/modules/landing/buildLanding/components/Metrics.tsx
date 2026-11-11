/* oxlint-disable rbx/no-hardcoded-translation-string -- Program owners confirmed this landing page is English-only. */
import { clsx as cx } from '@rbx/foundation-ui';
import { Flex } from '@modules/miscellaneous/components/Flex';
import Section from './Section';
import layoutStyles from './Layout.module.css';
import styles from './Metrics.module.css';

type Metrics = {
  name: string;
  value: string;
  unit: string;
};

const allMetrics: Metrics[] = [
  {
    name: 'Daily Active Users*',
    value: '138',
    unit: 'M',
  },
  {
    name: 'Earned by Creators in the last 12 months**',
    value: '$1.6',
    unit: 'B',
  },
  {
    name: 'Avg Earned Per Top 100 Creators in the last 12 months**',
    value: '$10',
    unit: 'M',
  },
];

export default function Metrics() {
  return (
    <Section title='Launch at Global Scale' spacingClassName={layoutStyles.metricsSpacing}>
      <div className={cx(styles.metricsContainer, 'small:gap-small', 'medium:gap-xxlarge')}>
        {allMetrics.map(({ name, value, unit }) => (
          <Flex
            key={name}
            className={cx(
              layoutStyles.card,
              'padding-x-medium',
              'padding-y-xlarge',
              'medium:padding-x-large',
              'medium:padding-y-xlarge',
              'large:padding-x-xxlarge',
              'large:padding-y-xxlarge',
              'bg-shift-100',
              'gap-medium',
            )}
            flexDirection='column'
            alignItems='flex-start'
            justifyContent='space-between'>
            <span className='text-title-small medium:text-title-medium large:text-title-large content-muted'>
              {name}
            </span>
            <div>
              <span className={cx(styles.metricsValue, 'text-display-small', 'content-emphasis')}>
                {value}
              </span>
              <span className={cx(styles.metricsUnit, 'text-display-small', 'content-emphasis')}>
                {unit}
              </span>
            </div>
          </Flex>
        ))}
      </div>
      <span className='text-caption-medium content-default'>
        *Q3 2026 **Reflects the 12 months ended September 30, 2026
      </span>
    </Section>
  );
}
