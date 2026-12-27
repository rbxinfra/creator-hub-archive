import type { TPublishingNotification } from '@rbx/creator-publishing/Publishing';
import { toast } from '@modules/monetization-shared/snackbar/actions';

/** Presents publishing and questionnaire feedback as a Creator Hub snackbar. */
const showPublishingNotification = ({ title, message, severity }: TPublishingNotification) => {
  toast({
    // An empty message (e.g. a translation that hasn't loaded) falls back to the title.
    title: message !== undefined && message !== '' ? message : title,
    icon: severity === 'error' ? 'icon-regular-circle-x' : 'icon-regular-circle-check',
  });
};

export default showPublishingNotification;
