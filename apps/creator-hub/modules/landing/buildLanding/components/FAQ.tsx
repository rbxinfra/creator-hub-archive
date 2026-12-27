/* oxlint-disable rbx/no-hardcoded-translation-string -- Program owners confirmed this landing page is English-only. */
import React from 'react';
import {
  Accordion,
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  clsx as cx,
} from '@rbx/foundation-ui';
import styles from './FAQ.module.css';
import layoutStyles from './Layout.module.css';

type QA = {
  question: string;
  answer: React.ReactNode;
};

const allQA: QA[] = [
  {
    question: 'How do I apply?',
    answer: 'You can apply directly on this page for Jumpstart and Incubator.',
  },
  {
    question: 'Does participation guarantee promotion or a hit game?',
    answer:
      'No. All program benefits are discretionary, may depend on hitting performance milestones, and don’t guarantee commercial success or specific placement.',
  },
  {
    question: 'Do I have to be 18+ to participate in this program?',
    answer:
      'Yes. All participants must be 18 years or older by the start of the program to be eligible.',
  },
  {
    question: 'If I don’t speak English can I participate in the programs?',
    answer:
      'Participants should have English language skills sufficient to communicate and participate in Program activities including check-ins, milestone reviews, and cohort events. This ensures effective collaboration with Roblox staff and other participants.',
  },
  {
    question: 'If I am an experienced game developer outside of Roblox should I apply?',
    answer:
      'Yes! Both programs are designed for teams with existing game development experience who are looking to bring their skills to Roblox. If you’ve built games using other engines or platforms and are ready to apply that knowledge on Roblox, we encourage you to apply.',
  },
  {
    question: 'I submitted an application, but need to make changes. How can I do this?',
    answer:
      'We will use the most recent version you send as your official submission. Just submit a new one!',
  },
  {
    question: 'Does every member of our team need to submit an application?',
    answer:
      'No. Only one application is needed per team. It should be completed by a team lead who can represent the project and act as the primary point of contact.',
  },
  {
    question:
      'I am already building a novel game but don’t want to participate in the Incubator - what should I do?',
    answer: (
      <>
        <span>
          {
            'We’d love to hear from you and support you. Tell us what game you are building by filling out '
          }
        </span>
        <a
          href='https://survey.roblox.com/jfe/form/SV_b1QDMtBNrR0EUGG'
          target='_blank'
          rel='noopener noreferrer'
          className='content-link'>
          this survey
        </a>
        <span>.</span>
      </>
    ),
  },
];

export default function FAQ() {
  return (
    <div
      className={cx(
        layoutStyles.maxWidthContainer,
        layoutStyles.faqSpacing,
        'flex',
        'flex-col',
        'gap-xlarge',
        'large:flex-row',
        'large:justify-between',
        'large:gap-[64px]',
        'padding-x-[48px]',
      )}>
      <span className='text-heading-medium small:text-heading-large content-emphasis large:text-no-wrap'>
        General FAQ
      </span>
      <Accordion size='Large'>
        {allQA.map(({ question, answer }) => (
          <AccordionItem key={question}>
            <AccordionItemTrigger className={cx(styles.question, 'text-align-x-left gap-small')}>
              <span className='text-title-large text-wrap text-truncate-none no-clip'>
                {question}
              </span>
            </AccordionItemTrigger>
            <AccordionItemContent className='text-wrap text-align-x-left no-clip-x'>
              <div className='text-body-medium'>{answer}</div>
            </AccordionItemContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
