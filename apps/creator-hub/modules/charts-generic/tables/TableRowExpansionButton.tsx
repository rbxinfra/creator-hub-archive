import { IconButton } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type TableRowExpansionButtonProps = {
  isExpanded: boolean;
  onToggle: () => void;
};

const TableRowExpansionButton = ({ isExpanded, onToggle }: TableRowExpansionButtonProps) => {
  const { translate } = useTranslation();

  return (
    <IconButton
      ariaLabel={translate(isExpanded ? 'Action.SeeLess' : 'Action.SeeMore')}
      aria-expanded={isExpanded}
      icon={isExpanded ? 'icon-filled-chevron-large-up' : 'icon-filled-chevron-large-down'}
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
