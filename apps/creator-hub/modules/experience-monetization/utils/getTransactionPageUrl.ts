import Creator from '@modules/miscellaneous/common/enums/Creator';
import { www } from '@modules/miscellaneous/urls';

type ExperienceCreator = { type?: string; id?: number };

// Sales are recorded against the experience's owner, so route on the experience's creator rather
// than the account selected in the Creator Hub context switcher.
export default function getTransactionPageUrl(creator: ExperienceCreator | undefined): string {
  if (creator?.type === Creator.Group && creator.id) {
    return www.getConfigureGroupRevenueSalesUrl(creator.id);
  }
  return www.getTransactionsUrl();
}
