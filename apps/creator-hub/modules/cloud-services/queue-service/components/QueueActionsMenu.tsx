import type { FunctionComponent } from 'react';
import { useState } from 'react';
import type { LinkProps } from 'next/link';
import NextLink from 'next/link';
import {
  IconButton,
  Menu,
  MenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type QueueActionsMenuProps = {
  queueName: string;
  manageHref: LinkProps['href'];
  insightsHref: LinkProps['href'];
  onNavigate: () => void;
  onDelete: () => void;
};

const QueueActionsMenu: FunctionComponent<QueueActionsMenuProps> = ({
  queueName,
  manageHref,
  insightsHref,
  onNavigate,
  onDelete,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isOpen, setIsOpen] = useState(false);
  const menuLabel = tPendingTranslation(
    'Actions for {name}',
    'Actions for {name}',
    translationKey('Label.QueueServiceQueueActions', TranslationNamespace.CloudServices),
    { name: queueName },
  );
  const viewInsightsLabel = tPendingTranslation(
    'View insights',
    'View insights',
    translationKey('Action.QueueServiceViewInsights', TranslationNamespace.CloudServices),
  );
  const manageLabel = translate(translationKey('Label.Manage', TranslationNamespace.CloudServices));

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <IconButton
          ariaLabel={menuLabel}
          variant='Utility'
          size='Small'
          icon='icon-regular-three-dots-horizontal'
        />
      </PopoverTrigger>
      <PopoverContent side='bottom' align='end' ariaLabel={menuLabel}>
        <Menu>
          <MenuItem value='insights' asChild title={viewInsightsLabel} onSelect={onNavigate}>
            <NextLink href={insightsHref} className='[text-decoration:none]'>
              {viewInsightsLabel}
            </NextLink>
          </MenuItem>
          <MenuItem value='manage' asChild title={manageLabel} onSelect={onNavigate}>
            <NextLink href={manageHref} className='[text-decoration:none]'>
              {manageLabel}
            </NextLink>
          </MenuItem>
          <MenuItem
            value='delete'
            title={translate(translationKey('Action.Delete', TranslationNamespace.Controls))}
            onSelect={() => {
              setIsOpen(false);
              onDelete();
            }}
          />
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

export default QueueActionsMenu;
