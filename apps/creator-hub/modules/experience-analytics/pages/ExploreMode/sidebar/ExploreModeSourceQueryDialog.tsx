import { useEffect, useRef, useState, type FC } from 'react';
import {
  Button as MuiButton,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FileCopyOutlinedIcon,
} from '@rbx/ui';
import CodeEditor from '@modules/charts-generic/components/CodeEditors/CodeEditor';
import CodeEditorSupportedLanguages from '@modules/charts-generic/components/CodeEditors/CodeEditorSupportedLanguages';

type ExploreModeSourceQueryDialogProps = {
  readonly open: boolean;
  readonly specJson: string;
  readonly viewSourceQueryLabel: string;
  readonly copyLabel: string;
  readonly copiedLabel: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
};

const ExploreModeSourceQueryDialog: FC<ExploreModeSourceQueryDialogProps> = ({
  open,
  specJson,
  viewSourceQueryLabel,
  copyLabel,
  copiedLabel,
  closeLabel,
  onClose,
}) => {
  const [isCopied, setIsCopied] = useState(false);
  const copiedResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedResetTimeoutRef.current) {
        clearTimeout(copiedResetTimeoutRef.current);
      }
    },
    [],
  );

  const handleCopySpec = async () => {
    try {
      await navigator.clipboard.writeText(specJson);
      setIsCopied(true);
      if (copiedResetTimeoutRef.current) {
        clearTimeout(copiedResetTimeoutRef.current);
      }
      copiedResetTimeoutRef.current = setTimeout(() => {
        setIsCopied(false);
      }, 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleClose = () => {
    setIsCopied(false);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth='Medium'
      fullWidth
      data-testid='explore-mode-source-query-dialog'>
      <DialogTitle>{viewSourceQueryLabel}</DialogTitle>
      <DialogContent>
        <CodeEditor
          value={specJson}
          readOnly
          language={CodeEditorSupportedLanguages.Json}
          height='400px'
        />
      </DialogContent>
      <DialogActions>
        <MuiButton
          onClick={handleCopySpec}
          variant='contained'
          color='primary'
          startIcon={<FileCopyOutlinedIcon />}
          data-testid='explore-mode-source-query-copy'>
          {isCopied ? copiedLabel : copyLabel}
        </MuiButton>
        <MuiButton onClick={handleClose} variant='contained' color='secondary'>
          {closeLabel}
        </MuiButton>
      </DialogActions>
    </Dialog>
  );
};

export default ExploreModeSourceQueryDialog;
