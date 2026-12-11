import { IconButton } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type TableRowExpansionButtonProps = {
  isExpanded: boolean;
  onToggle: () => void;
  /** Uses a smaller chevron than the default one. */
  compact?: boolean;
};

const TableRowExpansionButton = ({
  isExpanded,
  onToggle,
  compact = false,
}: TableRowExpansionButtonProps) => {
  const { translate } = useTranslation();

  const upIcon = compact ? 'icon-regular-chevron-small-up' : 'icon-filled-chevron-large-up';
  const downIcon = compact ? 'icon-regular-chevron-small-down' : 'icon-filled-chevron-large-down';

  return (
    <IconButton
      ariaLabel={translate(isExpanded ? 'Action.SeeLess' : 'Action.SeeMore')}
      aria-expanded={isExpanded}
      icon={isExpanded ? upIcon : downIcon}
      size='Small'
      className='!size-700'
      variant='Utility'
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    />
  );
};

export default withTranslation(TableRowExpansionButton, [TranslationNamespace.CommonUIControls]);
