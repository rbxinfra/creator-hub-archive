import { useCallback, type FC } from 'react';
import { IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useSnackbarAlert from '@modules/miscellaneous/hooks/useSnackbarAlert';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { saveBlobAsFile } from '@modules/universe-observability-data-captures/utils/downloadCaptureFile';

type Props = {
  readonly label: string;
  readonly tooltip: string;
  readonly fileName?: string;
  readonly getCsv: () => string;
};

/** Leave fileName unset until the currently displayed data can be exported. */
const SessionCsvDownloadButton: FC<Props> = ({ label, tooltip, fileName, getCsv }) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const showSnackbar = useSnackbarAlert();
  const download = useCallback(() => {
    if (!fileName) {
      return;
    }
    try {
      const bytes = new TextEncoder().encode(getCsv());
      saveBlobAsFile(new Blob([bytes], { type: 'text/csv;charset=utf-8' }), fileName);
    } catch {
      showSnackbar(
        'error',
        translate(translationKey('Description.ChartExportError', TranslationNamespace.Analytics)),
      );
    }
  }, [fileName, getCsv, showSnackbar, translate]);

  return (
    <Tooltip position='top-center' title={tooltip}>
      <TooltipTrigger asChild>
        <span className='self-end'>
          <IconButton
            ariaLabel={label}
            icon='icon-regular-arrow-down-to-line'
            isDisabled={!fileName}
            onClick={download}
            size='Medium'
            variant='Utility'
          />
        </span>
      </TooltipTrigger>
    </Tooltip>
  );
};

export default withNamespaceSwitchedTranslation(SessionCsvDownloadButton, [
  TranslationNamespace.Analytics,
]);
