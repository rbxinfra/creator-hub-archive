/* oxlint-disable typescript/prefer-nullish-coalescing -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React, { useState } from 'react';
import { useTranslation } from '@rbx/intl';
import type { HelpInfo } from '../clients/experienceQuestionnaire';
import { useOpenQuestionnaireHelpInfo } from '../contexts/QuestionnaireHelpInfoContext';
import HelpDialog from './HelpDialog';

interface AnswerHelpButtonProps {
  helpInfo: HelpInfo;
}

const hasContent = (helpInfo: HelpInfo): boolean =>
  !!(helpInfo.title || helpInfo.text || (helpInfo.examples && helpInfo.examples.length > 0));

const AnswerHelpButton: FunctionComponent<AnswerHelpButtonProps> = ({ helpInfo }) => {
  const { translate } = useTranslation();
  const openHelpInfo = useOpenQuestionnaireHelpInfo();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // Once the panel takes over (e.g. the window widens), the dialog stays closed.
  if (openHelpInfo && isDialogOpen) {
    setIsDialogOpen(false);
  }

  if (!hasContent(helpInfo)) {
    return null;
  }

  return (
    <>
      <button
        className='text-body-medium content-default cursor-pointer padding-[0px]'
        style={{
          background: 'none',
          border: 'none',
          textDecoration: 'underline',
          marginLeft: 'calc(var(--size-600) + var(--gap-medium))',
        }}
        onClick={(event) => {
          event.preventDefault();
          if (openHelpInfo) {
            openHelpInfo(helpInfo);
          } else {
            setIsDialogOpen(true);
          }
        }}
        type='button'>
        {translate('Label.ViewDetails')}
      </button>
      {!openHelpInfo && (
        <HelpDialog
          open={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          helpInfo={helpInfo}
        />
      )}
    </>
  );
};

export default AnswerHelpButton;
