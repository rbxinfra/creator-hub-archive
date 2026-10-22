import { type FC, useState } from 'react';
import { Button, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ViolationAppealDialog from './ViolationAppealDialog';

const APPEAL_GUIDELINES_URL = 'https://en.help.roblox.com/hc/articles/360000245263';

type ViolationAppealSectionProps = {
  universeId: number;
  violationId: string;
};

const ViolationAppealSection: FC<ViolationAppealSectionProps> = ({ universeId, violationId }) => {
  const { translateWithNamespace } = useTranslation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <section className='flex flex-col gap-medium'>
      <h2 className='content-emphasis text-heading-small margin-none'>
        {translateWithNamespace(TranslationNamespace.SafetyControls, 'Heading.WhatYouCanDo')}
      </h2>
      <div>
        <Button variant='Standard' size='Medium' onClick={() => setIsDialogOpen(true)}>
          {translateWithNamespace(TranslationNamespace.SafetyControls, 'Label.SendAnAppeal')}
        </Button>
      </div>
      <Link
        href={APPEAL_GUIDELINES_URL}
        target='_blank'
        rel='noopener noreferrer'
        size='Medium'
        underline='always'>
        {translateWithNamespace(TranslationNamespace.NotApproved, 'Action.ViewAppealGuidelines')}
      </Link>
      {isDialogOpen && (
        <ViolationAppealDialog
          universeId={universeId}
          violationId={violationId}
          onClose={() => setIsDialogOpen(false)}
        />
      )}
    </section>
  );
};

export default ViolationAppealSection;
