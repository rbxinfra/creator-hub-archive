import { clsx as cx } from '@rbx/foundation-ui';
import Carousel from './Carousel';
import Section from './Section';
import layoutStyles from './Layout.module.css';

export type Testimonial = {
  id: string;
  quote: string;
  creator: string;
  studioAndGame: string;
};

type TestimonialsProps = {
  title: string;
  testimonials: readonly Testimonial[];
};

function QuotationIcon() {
  return (
    <svg width='32' height='32' viewBox='0 0 32 32' fill='currentColor' aria-hidden>
      <path d='M14 8L10 16H14V24H6V16L10 8H14ZM26 8L22 16H26V24H18V16L22 8H26Z' />
    </svg>
  );
}

function QuoteCard({ quote, creator, studioAndGame }: Omit<Testimonial, 'id'>) {
  return (
    <div
      className={cx(
        layoutStyles.card,
        'flex flex-col bg-surface-100 clip justify-center',
        'width-[240px] shrink-0 gap-medium padding-xlarge',
        'medium:width-[337px] medium:min-height-[306px] medium:padding-xxlarge',
      )}>
      <div className='content-default'>
        <QuotationIcon />
      </div>
      <span className='text-title-large medium:text-heading-small content-default'>{quote}</span>
      <div className='flex flex-col gap-xsmall padding-y-small'>
        <span className='text-body-medium medium:text-body-large content-default'>{creator}</span>
        <span className='text-body-medium medium:text-body-large content-default'>
          <strong>
            <em className='italic'>{studioAndGame}</em>
          </strong>
        </span>
      </div>
    </div>
  );
}

export default function Testimonials({ title, testimonials }: TestimonialsProps) {
  if (testimonials.length === 0) {
    return null;
  }

  return (
    <Section title={title} spacingClassName={layoutStyles.testimonialsSpacing}>
      <Carousel>
        {testimonials.map((testimonial) => (
          <QuoteCard key={testimonial.id} {...testimonial} />
        ))}
      </Carousel>
    </Section>
  );
}
