/* oxlint-disable no-unused-vars -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import { POLICY_API_LINKS, EXPERIENCE_GUIDELINES_LINKS } from '../constants/questionnaireConstants';
import Link from './shared/Link';

export interface QuestionnaireProgressCommonTextProps {
  messageKey: string;
  isContentMaturityEnabled: boolean;
}

const QuestionnaireProgressCommonText: FunctionComponent<
  React.PropsWithChildren<QuestionnaireProgressCommonTextProps>
> = ({ messageKey, isContentMaturityEnabled }) => {
  const { translate, translateHTML } = useTranslation();

  return (
    <>
      <p className='text-body-medium content-default margin-none'>
        {translateHTML(messageKey, [
          {
            opening: 'experienceGuidelinesLinkStart',
            closing: 'experienceGuidelinesLinkEnd',
            content(chunks) {
              return (
                <Link href={EXPERIENCE_GUIDELINES_LINKS} target='_blank' underline='always'>
                  {chunks}
                </Link>
              );
            },
          },
        ])}
      </p>
      <div className='margin-top-medium'>
        <p className='text-body-medium content-default margin-none [font-weight:450]'>
          {translate('Title.ImportantNote')}
        </p>
        <ul className='margin-none'>
          <li>
            <span className='text-body-medium content-default'>
              {translateHTML('Message.ImportantNoteRegenerateGuidelines', [
                {
                  opening: 'boldStart',
                  closing: 'boldEnd',
                  content(chunks) {
                    return <span className='[font-weight:450]'>{chunks}</span>;
                  },
                },
              ])}
            </span>
          </li>
          <li>
            <span className='text-body-medium content-default'>
              {translateHTML('Message.ImportantNoteAnswersChanged', [
                {
                  opening: 'boldStart',
                  closing: 'boldEnd',
                  content(chunks) {
                    return <span className='[font-weight:450]'>{chunks}</span>;
                  },
                },
              ])}
            </span>
          </li>
        </ul>
        <div className='margin-top-large'>
          <p className='text-body-medium content-default margin-none [font-weight:450]'>
            {translate('Title.ImpactOfGuidelines')}
          </p>
          <br />
          <p className='text-body-medium content-default margin-none'>
            {isContentMaturityEnabled
              ? translate('Message.ImpactOfContentMaturity')
              : translate('Message.ImpactOfGuidelines')}
          </p>
          <ul className='margin-none'>
            <li>
              <span className='text-body-medium content-default'>
                {translateHTML(
                  isContentMaturityEnabled
                    ? 'Message.ImpactOfContentMaturityLabel'
                    : 'Message.ImpactOfGuidelinesAgeRecommendation',
                  [
                    {
                      opening: 'boldStart',
                      closing: 'boldEnd',
                      content(chunks) {
                        return <span className='[font-weight:450]'>{chunks}</span>;
                      },
                    },
                  ],
                )}
              </span>
            </li>
            <li>
              <span className='text-body-medium content-default'>
                {translateHTML(
                  isContentMaturityEnabled
                    ? 'Message.ImpactOfContentMaturityRegionalCompliance'
                    : 'Message.ImpactOfGuidelinesRegionalCompliance',
                  [
                    {
                      opening: 'boldStart',
                      closing: 'boldEnd',
                      content(chunks) {
                        return <span className='[font-weight:450]'>{chunks}</span>;
                      },
                    },
                  ],
                )}
              </span>
            </li>
          </ul>
        </div>
        <div className='margin-top-large'>
          <p className='text-body-medium content-default margin-none'>
            {translateHTML('Message.LearnMoreAboutExperienceGuideline', [
              {
                opening: 'linkStart',
                closing: 'linkEnd',
                content(chunks) {
                  return (
                    <Link href={POLICY_API_LINKS} target='_blank' underline='always'>
                      {chunks}
                    </Link>
                  );
                },
              },
            ])}
          </p>
        </div>
      </div>
    </>
  );
};

export default QuestionnaireProgressCommonText;
