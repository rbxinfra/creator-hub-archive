import type { ForwardedRef } from 'react';
import React, { forwardRef } from 'react';
import { useQuestionnaireHost } from '../contexts/QuestionnaireHostContext';

export interface QuestionnaireQuestionSectionProps {
  isSubQuestion?: boolean;
  children: React.ReactNode;
}

const QuestionnaireQuestionSection = (
  { isSubQuestion, children }: QuestionnaireQuestionSectionProps,
  ref: ForwardedRef<HTMLElement>,
) => {
  const { useStudioV2Layout } = useQuestionnaireHost();
  let className = isSubQuestion ? 'margin-top-small' : 'margin-top-[var(--gap-small)]';
  if (useStudioV2Layout) {
    className = 'margin-top-[var(--gap-medium)]';
  }
  return (
    // Sub-questions sit 20px below their parent question; top-level questions 8px. Studio V2
    // uses 12px for both.
    <section ref={ref} className={className}>
      {children}
    </section>
  );
};

export default forwardRef(QuestionnaireQuestionSection);
