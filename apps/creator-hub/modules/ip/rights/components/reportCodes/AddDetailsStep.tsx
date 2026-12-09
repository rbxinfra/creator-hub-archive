import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { ClaimItemSourceEnum, type IPContent } from '@rbx/client-rights/v1';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid, Typography } from '@rbx/ui';
import type { Doc } from '@modules/miscellaneous/components/uploaders/components/MultiDocumentUploader/MultiDocumentUploader';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getTrademarkContent } from '../../helpers/getTrademarkContent';
import parseOriginalContent from '../../helpers/parseOriginalContent';
import type { TakedownRequest } from '../../types/types';
import ControlledDescription from '../common/ControlledDescription';
import MyCreationSection from '../common/MyCreationSection';
import OriginalContentSection from '../common/OriginalContentSection';
import { ReportType } from '../createRemovalRequest/ReportTypeSection';
import { DocumentUploader } from '../documents/DocumentForm';
import ApplyFooter from '../registration/ApplyFooter';

export interface AddDetailsResult {
  creationSource: ClaimItemSourceEnum;
  /** Copyright content parsed from the creation link, or the selected trademark content. */
  originalContent: NonNullable<TakedownRequest['myContent']> | null;
  description: string;
  documents: Doc[];
}

interface AddDetailsFormValues {
  creationSource: ClaimItemSourceEnum;
  description: string;
  documents: Doc[];
  myCreationLink: string;
  myTrademarkContent?: IPContent;
}

export interface AddDetailsStepProps {
  reportType: ReportType;
  /** Renders the report type selector when provided. Undefined when `enableTrademark` is off. */
  setReportType?: (reportType: ReportType) => void;
  onNext: (result: AddDetailsResult) => void;
  onBack: () => void;
}

const AddDetailsStep: FunctionComponent<AddDetailsStepProps> = ({
  reportType,
  setReportType,
  onNext,
  onBack,
}) => {
  const { ready, translate } = useTranslation();
  const isTrademarkReport = reportType === ReportType.TrademarkInfringement;

  const formMethods = useForm<AddDetailsFormValues>({
    defaultValues: {
      creationSource: ClaimItemSourceEnum.OnRoblox,
      description: '',
      documents: [],
      myCreationLink: '',
      myTrademarkContent: undefined,
    },
    mode: 'onChange',
  });
  const { control, setValue } = formMethods;
  const selectedTrademark = useWatch({ control, name: 'myTrademarkContent' });
  const description = useWatch({ control, name: 'description' });

  const handleSelectTrademark = useCallback(
    (trademark: IPContent) => {
      setValue('myTrademarkContent', trademark, { shouldDirty: true });
    },
    [setValue],
  );

  const handleRemoveTrademark = useCallback(() => {
    setValue('myTrademarkContent', undefined, { shouldDirty: true });
  }, [setValue]);

  const handleNext = useCallback(
    (formData: AddDetailsFormValues) => {
      if (isTrademarkReport) {
        if (!formData.myTrademarkContent) {
          return;
        }
        onNext({
          creationSource: ClaimItemSourceEnum.OnRoblox,
          originalContent: getTrademarkContent(formData.myTrademarkContent),
          description: formData.description,
          documents: formData.documents,
        });
        return;
      }
      onNext({
        creationSource: formData.creationSource,
        originalContent: parseOriginalContent(formData.myCreationLink),
        description: formData.description,
        documents: formData.documents,
      });
    },
    [isTrademarkReport, onNext],
  );

  if (!ready) {
    return null;
  }

  const { isValid, errors } = formMethods.formState;
  // The copyright fields are unmounted for trademark reports, so `isValid` may still reflect
  // them. A trademark report only needs a selected trademark and a valid description.
  const isNextEnabled = isTrademarkReport ? !!selectedTrademark && !errors.description : isValid;

  return (
    <FormProvider {...formMethods}>
      <Grid container direction='column' width='70%' spacing={2}>
        <OriginalContentSection
          reportType={reportType}
          setReportType={setReportType}
          selectedTrademark={selectedTrademark}
          onSelectTrademark={handleSelectTrademark}
          onRemoveTrademark={handleRemoveTrademark}>
          <MyCreationSection />
        </OriginalContentSection>
        <Grid item>
          <Typography variant='h5'>{translate('Heading.AdditionalDetails')}</Typography>
        </Grid>
        <Grid item>
          <ControlledDescription
            description={description}
            control={control}
            error={formMethods.formState.errors.description}
            placeholderKey='Description.Description'
          />
        </Grid>
        <Grid item>
          <DocumentUploader
            translate={translate}
            maxCount={6}
            placeholder={translate('Label.DragHereToUpload')}
            acceptedMIMETypes={['application/pdf', 'image/jpeg', 'image/png']}
            required={false}
          />
        </Grid>
        <Grid item>
          <ApplyFooter
            primaryLabel={translate('Label.Next')}
            primaryEnabled={isNextEnabled}
            secondaryLabel={translate('Label.Back')}
            onNext={formMethods.handleSubmit(handleNext)}
            onBack={onBack}
          />
        </Grid>
      </Grid>
    </FormProvider>
  );
};

export default withTranslation(AddDetailsStep, [TranslationNamespace.RightsPortal]);
