/* oxlint-disable no-unused-vars -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';
import { POLICY_API_LINKS, EXPERIENCE_GUIDELINES_LINKS } from '../constants/questionnaireConstants';
import Link from './shared/Link';

export interface QuestionnairePreviewCommonTextProps {
  isContentMaturityEnabled: boolean;
  hasTopMargin?: boolean;
  isBodyLarge?: boolean;
}

const QuestionnairePreviewCommonText: FunctionComponent<
  React.PropsWithChildren<QuestionnairePreviewCommonTextProps>
> = ({ isContentMaturityEnabled, hasTopMargin = true, isBodyLarge = false }) => {
  const { translate, translateHTML } = useTranslation();
  const bodyTextClass = isBodyLarge
    ? 'text-body-large content-default'
    : 'text-body-medium content-default';

  return (
    <div className={hasTopMargin ? 'margin-top-medium' : undefined}>
      <p className={`${bodyTextClass} margin-none`}>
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
          <span className={bodyTextClass}>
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
          <span className={bodyTextClass}>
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
      <div className='margin-top-medium'>
        <p className={`${bodyTextClass} margin-none`}>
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
