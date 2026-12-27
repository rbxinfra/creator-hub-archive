import { useTranslation } from '@rbx/intl';
import { MenuItem, TextField } from '@rbx/ui';
import { getAppCategoryTranslationKey } from '../utils/getTranslationKeysUtil';

interface AppCategorySelectProps {
  categories: string[];
  requestedCategory: string;
  setRequestedCategoryHandler: (category: string) => void;
  isEditActive?: boolean;
}

const AppCategorySelect = ({
  categories,
  requestedCategory,
  setRequestedCategoryHandler,
  isEditActive,
}: AppCategorySelectProps) => {
  const { translate } = useTranslation();

  const hasCategory = requestedCategory !== '';

  return (
    <TextField
      fullWidth
      id='requestedCategory'
      select
      label={translate('Label.AppCategory')}
      value={requestedCategory}
      onChange={(event) => setRequestedCategoryHandler(event.target.value)}
      disabled={!isEditActive}
      autoComplete='off'
      InputLabelProps={{ shrink: hasCategory }}
      InputProps={{ notched: hasCategory }}
      SelectProps={{ notched: hasCategory }}>
      {categories.map((category) => (
        <MenuItem key={category} value={category}>
          {translate(getAppCategoryTranslationKey(category))}
        </MenuItem>
      ))}
    </TextField>
  );
};

export default AppCategorySelect;
