import type { ReactNode } from 'react';
import React, { useCallback, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Checkbox,
  CloseIcon,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  TextField,
  Typography,
} from '@rbx/ui';
import useAssetPrivacyOpenUseFollowUpDialogStyles from './AssetPrivacyOpenUseFollowUpDialog.styles';

const MAX_FREE_FORM_CHARACTERS = 1000;

function clampToMaxLength(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.slice(0, maxLength);
}

export type OptOutSurveyReason<TReasonId extends string> = {
  id: TReasonId;
  label: ReactNode;
};

export type OptOutSurveyPayload<TReasonId extends string> = {
  reasonIds: TReasonId[];
  additionalFeedback: string;
};

export type OptOutSurveyDialogProps<TReasonId extends string> = {
  open: boolean;
  /** Prefix for element ids, so that each survey's free-form field has unique ids. */
  idPrefix: string;
  heading: ReactNode;
  subtitle: ReactNode;
  /** Checkboxes, in display order. */
  reasons: readonly OptOutSurveyReason<TReasonId>[];
  /** Close (X) / dismiss survey and continue */
  onClose: () => void;
  /** Submit survey responses and complete opt-out */
  onSubmit: (payload: OptOutSurveyPayload<TReasonId>) => void;
};

/**
 * Optional survey shown after a creator opts out of a creator setting (e.g. Asset Privacy, Asset Draft Status):
 * a "select all that apply" list of reasons plus a free-form field. Callers must load the
 * TranslationNamespace.AssetPrivacy and TranslationNamespace.CommonUIControls namespaces.
 */
const OptOutSurveyDialog = <TReasonId extends string>({
  open,
  onClose,
  ...contentProps
}: OptOutSurveyDialogProps<TReasonId>) => (
  <Dialog fullWidth maxWidth='Medium' open={open} onClose={onClose}>
    {/* The dialog unmounts its content once closed, which resets the survey for the next opt-out. */}
    <OptOutSurveyDialogContent onClose={onClose} {...contentProps} />
  </Dialog>
);

const OptOutSurveyDialogContent = <TReasonId extends string>({
  idPrefix,
  heading,
  subtitle,
  reasons,
  onClose,
  onSubmit,
}: Omit<OptOutSurveyDialogProps<TReasonId>, 'open'>) => {
  const { classes } = useAssetPrivacyOpenUseFollowUpDialogStyles();
  const { translate } = useTranslation();
  const [selectedReasons, setSelectedReasons] = useState<Set<TReasonId>>(new Set());
  const [additionalFeedback, setAdditionalFeedback] = useState('');
  const freeFormInstructionId = `${idPrefix}-free-form-instruction`;

  const toggleReason = useCallback((reasonId: TReasonId, checked: boolean) => {
    setSelectedReasons((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(reasonId);
      } else {
        next.delete(reasonId);
      }
      return next;
    });
  }, []);

  const handleSubmit = useCallback(() => {
    onSubmit({
      reasonIds: reasons.map(({ id }) => id).filter((id) => selectedReasons.has(id)),
      additionalFeedback,
    });
  }, [additionalFeedback, onSubmit, reasons, selectedReasons]);

  const freeFormCharacterCount = additionalFeedback.length;

  const handleFreeFormChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setAdditionalFeedback(clampToMaxLength(event.target.value, MAX_FREE_FORM_CHARACTERS));
  }, []);

  return (
    <>
      <DialogTitle>
        <Grid
          container
          alignItems='flex-start'
          justifyContent='space-between'
          wrap='nowrap'
          columnGap={2}>
          <Grid item style={{ flex: 1, minWidth: 0 }}>
            <Typography component='h2' variant='h3'>
              {heading}
            </Typography>
            <Typography
              component='p'
              variant='body2'
              color='secondary'
              style={{ marginTop: 8, marginBottom: 16 }}>
              {subtitle}
            </Typography>
          </Grid>
          <IconButton
            aria-label={translate('Action.Close' /* TranslationNamespace.CommonUIControls */)}
            color='inherit'
            edge='end'
            onClick={onClose}
            size='large'
            style={{ color: '#FFFFFF', flexShrink: 0 }}>
            <CloseIcon fontSize='large' />
          </IconButton>
        </Grid>
      </DialogTitle>
      <DialogContent>
        <Typography variant='subtitle2' component='p' className={classes.sectionHeading}>
          {translate('Label.SelectAllThatApply' /* TranslationNamespace.AssetPrivacy */)}
        </Typography>
        <Grid container direction='column' className={classes.reasonList}>
          {reasons.map(({ id, label }) => (
            <FormControlLabel
              key={id}
              className={classes.reasonRow}
              control={
                <Checkbox
                  checked={selectedReasons.has(id)}
                  color='secondary'
                  name={id}
                  onChange={(event) => toggleReason(id, event.target.checked)}
                />
              }
              label={
                <Typography variant='body1' component='span'>
                  {label}
                </Typography>
              }
            />
          ))}
        </Grid>
        <Typography
          id={freeFormInstructionId}
          variant='subtitle2'
          component='p'
          className={classes.freeFormHeading}>
          {translate('Label.FreeFormMoreContext' /* TranslationNamespace.AssetPrivacy */)}
        </Typography>
        <TextField
          id={`${idPrefix}-feedback`}
          fullWidth
          multiline
          minRows={4}
          label={translate('Label.TypeYourMessageHere' /* TranslationNamespace.AssetPrivacy */)}
          placeholder={translate(
            'Label.TypeYourMessageHere' /* TranslationNamespace.AssetPrivacy */,
          )}
          value={additionalFeedback}
          onChange={handleFreeFormChange}
          margin='none'
          variant='outlined'
          helperText={`${freeFormCharacterCount} / ${MAX_FREE_FORM_CHARACTERS}`}
          FormHelperTextProps={{
            style: { marginLeft: 0 },
          }}
          InputProps={{
            notched: false,
            inputProps: {
              maxLength: MAX_FREE_FORM_CHARACTERS,
              'aria-describedby': freeFormInstructionId,
              'aria-label': translate(
                'Label.TypeYourMessageHere' /* TranslationNamespace.AssetPrivacy */,
              ),
            },
          }}
          InputLabelProps={{
            shrink: true,
            style: { display: 'none' },
          }}
        />
      </DialogContent>
      <Divider />
      <DialogActions className={classes.dialogActions}>
        <Button
          color='primaryBrand'
          size='large'
          variant='contained'
          className={classes.submitButton}
          onClick={handleSubmit}>
          {translate('Action.Submit' /* TranslationNamespace.AssetPrivacy */)}
        </Button>
      </DialogActions>
    </>
  );
};

export default OptOutSurveyDialog;
