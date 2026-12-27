import type { FC } from 'react';
import { useCallback, useRef } from 'react';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import { useCreateMomentShareLink } from '@modules/react-query/momentsCreations/momentsCreationsQueries';
import useMomentsShareLinkEnabled from '../hooks/useMomentsShareLinkEnabled';
import {
  logMomentsCreationsError,
  MomentsCreationsErrorOperation,
} from '../logging/momentsCreationsErrorLogging';
import {
  logMomentsCreationsAttempt,
  logMomentsCreationsSuccess,
  MomentsCreationsOperation,
} from '../logging/momentsCreationsEventLogging';
import type { MomentCreation } from '../types/MomentCreation';
import { MomentCreationStatus } from '../types/MomentCreation';

type MomentShareLinkButtonProps = {
  moment: MomentCreation;
};

const PLAIN_TEXT_MIME_TYPE = 'text/plain';

/**
 * Starts the clipboard write synchronously within the click, handing it the pending link.
 *
 * Safari only allows clipboard writes inside a user gesture, and that gesture is gone once the
 * share-link request resolves, so `writeText` after an `await` fails there. A `ClipboardItem` backed
 * by a promise claims the clipboard immediately and fills it when the link arrives.
 *
 * `async` turns a synchronous throw (e.g. a `ClipboardItem` that rejects promise values) into a
 * rejection, so `Promise.all` still observes `linkPromise`. The body runs synchronously until its
 * first `await`, so the write still happens within the gesture.
 */
const writeLinkToClipboard = async (linkPromise: Promise<string>): Promise<void> => {
  if (typeof ClipboardItem === 'undefined' || typeof navigator.clipboard.write !== 'function') {
    return linkPromise.then((link) => navigator.clipboard.writeText(link));
  }

  const blobPromise = linkPromise.then((link) => new Blob([link], { type: PLAIN_TEXT_MIME_TYPE }));
  // A request failure is reported through `linkPromise`; keep this copy from going unhandled when
  // the write throws before consuming it.
  blobPromise.catch(() => {});

  return navigator.clipboard.write([new ClipboardItem({ [PLAIN_TEXT_MIME_TYPE]: blobPromise })]);
};

const MomentShareLinkButton: FC<MomentShareLinkButtonProps> = ({ moment }) => {
  const isEnabled = useMomentsShareLinkEnabled();
  const { translate } = useTranslation();
  const { createMomentShareLink, isCreatingMomentShareLink } = useCreateMomentShareLink();
  const clickLockRef = useRef(false);

  const copyLinkLabel = translate('Action.CopyMomentLink' /* TranslationNamespace.Creations */);
  const linkCopiedMessage = translate(
    'Message.MomentLinkCopied' /* TranslationNamespace.Creations */,
  );
  const linkCopyFailedMessage = translate(
    'Message.MomentLinkCopyFailed' /* TranslationNamespace.Creations */,
  );

  const handleCopyLink = useCallback(async () => {
    if (
      clickLockRef.current ||
      moment.status !== MomentCreationStatus.ACTIVE ||
      !moment.feedItemId
    ) {
      return;
    }

    clickLockRef.current = true;
    const context = { momentId: moment.momentId, feedItemId: moment.feedItemId };
    logMomentsCreationsAttempt(MomentsCreationsOperation.CopyShareLink, context);

    try {
      // Fail before requesting a link that could never be copied (insecure origins, some webviews).
      if (!('clipboard' in navigator)) {
        throw new Error('Clipboard API is unavailable');
      }

      const linkPromise = createMomentShareLink({
        momentId: moment.momentId,
        feedItemId: moment.feedItemId,
      });
      // The clipboard write settles after the request, so a request failure rejects first and is
      // the error logged. Awaiting both also keeps the clipboard rejection from going unhandled.
      await Promise.all([linkPromise, writeLinkToClipboard(linkPromise)]);
      logMomentsCreationsSuccess(MomentsCreationsOperation.CopyShareLink, context);
      toast({ title: linkCopiedMessage });
    } catch (error) {
      logMomentsCreationsError(MomentsCreationsErrorOperation.CopyShareLink, error, context);
      toast({ title: linkCopyFailedMessage });
    } finally {
      clickLockRef.current = false;
    }
  }, [createMomentShareLink, linkCopiedMessage, linkCopyFailedMessage, moment]);

  if (!isEnabled || moment.status !== MomentCreationStatus.ACTIVE || !moment.feedItemId) {
    return null;
  }

  return (
    <Tooltip position='top-center' title={copyLinkLabel}>
      <TooltipTrigger asChild>
        <IconButton
          ariaLabel={copyLinkLabel}
          icon='icon-regular-chain-link'
          isDisabled={isCreatingMomentShareLink}
          size='Small'
          type='button'
          variant='Utility'
          onClick={handleCopyLink}
        />
      </TooltipTrigger>
    </Tooltip>
  );
};

export default MomentShareLinkButton;
