import type { ForwardedRef } from 'react';
import React, { forwardRef } from 'react';

export interface QuestionnaireQuestionSectionProps {
  isSubQuestion?: boolean;
  children: React.ReactNode;
}

const QuestionnaireQuestionSection = (
  { isSubQuestion, children }: QuestionnaireQuestionSectionProps,
  ref: ForwardedRef<HTMLElement>,
) => {
  return (
    // Sub-questions sit 20px below their parent question; top-level questions 8px.
    <section
      ref={ref}
      className={isSubQuestion ? 'margin-top-small' : 'margin-top-[var(--gap-small)]'}>
      {children}
    </section>
  );
};

export default forwardRef(QuestionnaireQuestionSection);
