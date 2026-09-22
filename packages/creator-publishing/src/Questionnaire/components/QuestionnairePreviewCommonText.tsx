/* oxlint-disable no-unused-vars -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import { POLICY_API_LINKS, EXPERIENCE_GUIDELINES_LINKS } from '../constants/questionnaireConstants';
import Link from './shared/Link';

export interface QuestionnairePreviewCommonTextProps {
  isContentMaturityEnabled: boolean;
}

const QuestionnairePreviewCommonText: FunctionComponent<
  React.PropsWithChildren<QuestionnairePreviewCommonTextProps>
> = (isContentMaturityEnabled) => {
  const { translate, translateHTML } = useTranslation();

  return (
    <div className='margin-top-[24px]'>
      <p className='text-body-medium content-default margin-none'>
        {translateHTML(
          isContentMaturityEnabled
            ? 'Message.ImpactOfContentMaturityPreview'
            : 'Message.ImpactOfGuidelinesPreview',
          [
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
          ],
        )}
      </p>
      <ul className='margin-none'>
        <li>
          <span className='text-body-medium content-default'>
            {translateHTML(
              isContentMaturityEnabled
                ? 'Message.ImpactOfContentMaturityLabelPreview'
                : 'Message.ImpactOfGuidelinesAgeRecommendationPreview',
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
                ? 'Message.ImpactOfMaturityRegionalCompliancePreview'
                : 'Message.ImpactOfGuidelinesRegionalCompliancePreview',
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
  );
};

export default QuestionnairePreviewCommonText;
