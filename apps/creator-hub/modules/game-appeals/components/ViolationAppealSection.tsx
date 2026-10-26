import { type FC, useEffect, useRef, useState } from 'react';
import { clsx, Link, List, ListItem, ListItemTrailingIcon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useGameViolationDetails from '../hooks/useGameViolationDetails';
import useViolationText from '../hooks/useViolationText';
import ViolationAppealDialog from './ViolationAppealDialog';

const APPEAL_GUIDELINES_URL = 'https://en.help.roblox.com/hc/articles/360000245263';

type ViolationAppealSectionProps = {
  universeId: number;
  violationId: string;
};

const ViolationAppealSection: FC<ViolationAppealSectionProps> = ({ universeId, violationId }) => {
  const { translateWithNamespace } = useTranslation();
  const { formatDate } = useViolationText();
  // ViolationActivity shows this query's loading and error states. If it fails to load, Send an
  // appeal stays usable, and the dialog tells the viewer if the appeal can't be sent.
  const { data: details, isLoadingError } = useGameViolationDetails(universeId, violationId);
  const canSend = details?.canAppeal === true || isLoadingError;
  const [now] = useState(() => Date.now());
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const wasDialogOpen = useRef(false);
  useEffect(() => {
    // The dialog leaves focus on the page body when it unmounts. Radix moves focus in a timeout
    // after unmount, so this focuses Send an appeal in a later one, or the guidelines link while
    // Send an appeal is unavailable.
    if (wasDialogOpen.current && !isDialogOpen) {
      setTimeout(() => sectionRef.current?.querySelector<HTMLElement>('button, a')?.focus());
    }
    wasDialogOpen.current = isDialogOpen;
  }, [isDialogOpen]);

  return (
    <section ref={sectionRef} className='flex flex-col gap-medium'>
      <h2 className='content-emphasis text-heading-small margin-none'>
        {translateWithNamespace(TranslationNamespace.SafetyControls, 'Heading.WhatYouCanDo')}
      </h2>
      <List
        className={clsx(
          'stroke-standard stroke-default radius-medium clip',
          !canSend && 'opacity-[0.5]',
        )}>
        <ListItem
          isContained={false}
          size='Medium'
          divider='None'
          title={translateWithNamespace(TranslationNamespace.SafetyControls, 'Label.SendAnAppeal')}
          description={
            details?.appealBy &&
            details.appealBy.getTime() > now &&
            !details.appeals.some((appeal) => appeal.state === 'accepted')
              ? translateWithNamespace(TranslationNamespace.AppealsPortal, 'Label.AppealByDate', {
                  date: formatDate(details.appealBy),
                })
              : undefined
          }
          trailing={<ListItemTrailingIcon name='icon-regular-arrow-large-right' />}
          onSelect={canSend ? () => setIsDialogOpen(true) : undefined}
        />
      </List>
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
