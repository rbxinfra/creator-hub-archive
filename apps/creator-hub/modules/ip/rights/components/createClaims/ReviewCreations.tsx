import { useCallback, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { ClaimItemDiscoveredFromEnum, ClaimItemSourceEnum } from '@rbx/client-rights/v1';
import { uuidService } from '@rbx/core';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import { FormMode } from '@modules/miscellaneous/common';
import type { Doc } from '@modules/miscellaneous/components/uploaders/components/MultiDocumentUploader/MultiDocumentUploader';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getTrademarkContent } from '../../helpers/getTrademarkContent';
import { usePagination } from '../../hooks/usePagination';
import useParseLinks from '../../hooks/useParseLinks';
import type { ClaimRequest } from '../../types/types';
import { ReportType } from '../createRemovalRequest/ReportTypeSection';
import ApplyFooter from '../registration/ApplyFooter';
import ClaimCreationsTable from './ClaimCreationsTable';
import EditCreationModal from './EditCreationModal/EditCreationModal';
import type { SingleCreationFields } from './EditCreationModal/EditSingleCreationForm';

export interface ReviewCreationsModal {
  creationSource: ClaimItemSourceEnum;
  myCreationLink: string;
  description: string;
  documents: Doc[];
  infringingCreationsLinks: string[];
  discoveredFrom: ClaimItemDiscoveredFromEnum;
}

interface ReviewCreationsProps {
  claimRequests: ClaimRequest[];
  setClaimRequests: (takedownRequests: ClaimRequest[]) => void;
  onClickBack: () => void;
  onClickNext: () => void;
  setActiveStep: (activeStep: number) => void;
  /** The report type of the claim, which determines the original content shown when editing. */
  reportType?: ReportType;
}

/** Copies original content, including a selected trademark, so a duplicate shares no objects. */
const cloneOriginalContent = (content: ClaimRequest['myContent']): ClaimRequest['myContent'] => {
  if (!content) {
    return undefined;
  }
  if (content.myTrademarkContent) {
    return { ...content, myTrademarkContent: { ...content.myTrademarkContent } };
  }
  return { ...content };
};

const cloneTakedownRequest = (originalRequest: ClaimRequest): ClaimRequest => {
  return {
    creationSource: originalRequest.creationSource,
    infringingContent: { ...originalRequest.infringingContent },
    myContent: cloneOriginalContent(originalRequest.myContent),
    description: originalRequest.description,
    supportingFiles: originalRequest.supportingFiles.map((doc) => {
      const clonedFile = new File([doc.file ?? ''], doc.file?.name ?? '', { type: doc.file?.type });
      return {
        file: clonedFile,
        key: URL.createObjectURL(clonedFile),
        name: clonedFile.name,
      };
    }),
    key: uuidService.generateRandomUuid(),
    discoveredFrom: originalRequest.discoveredFrom,
  };
};

const convertClaimRequestToFormData = (claimRequest: ClaimRequest): SingleCreationFields => {
  return {
    creationSource: claimRequest.creationSource,
    myCreationLink: claimRequest.myContent?.originalLink || '',
    myTrademarkContent: claimRequest.myContent?.myTrademarkContent,
    description: claimRequest.description,
    documents: claimRequest.supportingFiles,
    infringingCreationsLink: claimRequest.infringingContent.originalLink,
    discoveredFrom: claimRequest.discoveredFrom,
  };
};

/**
 * ReviewCreations displays the Creations table, with an Edit modal Form for duplicating/editing.
 */
const ReviewCreations = ({
  claimRequests,
  setClaimRequests,
  onClickNext,
  onClickBack,
  setActiveStep,
  reportType = ReportType.CopyrightInfringement,
}: ReviewCreationsProps) => {
  const isTrademarkReport = reportType === ReportType.TrademarkInfringement;
  const [isOpen, setIsOpen] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [editIndex, setEditIndex] = useState<undefined | number>();
  const { ready, translate } = useTranslation();
  const pagination = usePagination({ initialRowsPerPage: 10 });
  const { rowsPerPage, setPage } = pagination;

  const onDeleteRequest = useCallback(
    (index: number) => {
      const newTakedownRequests = [...claimRequests];
      newTakedownRequests.splice(index, 1);
      setClaimRequests(newTakedownRequests);

      if (newTakedownRequests.length === 0) {
        setActiveStep(0);
      }
      // switch to the last page so if we just deleted the only item on the last page
      // we won't show the user empty page
      setPage(Math.floor(Math.abs((newTakedownRequests.length - 1) / rowsPerPage)));
    },
    [claimRequests, setClaimRequests, setPage, rowsPerPage, setActiveStep],
  );

  const isNextButtonEnabled = claimRequests && claimRequests.length > 0;

  const defaultValues: SingleCreationFields = {
    creationSource: ClaimItemSourceEnum.OnRoblox,
    myCreationLink: '',
    description: '',
    documents: [],
    infringingCreationsLink: '',
    discoveredFrom: ClaimItemDiscoveredFromEnum.BulkEntry,
  };

  const formMethods = useForm<SingleCreationFields>({
    mode: FormMode.OnChange,
    reValidateMode: FormMode.OnChange,
    defaultValues,
  });

  const { handleSubmit, control, reset: resetModal } = formMethods;
  // watching edit modal
  const myLink = useWatch({ control, name: 'myCreationLink' });
  const infringingLink = useWatch({ control, name: 'infringingCreationsLink' });
  const { myContent, infringingContents } = useParseLinks(myLink, [infringingLink]);

  const onEditRequest = useCallback(
    (index: number) => {
      const claimRequest = claimRequests[index];
      resetModal(convertClaimRequestToFormData(claimRequest));
      setIsDuplicating(false);
      setIsOpen(true);
      setEditIndex(index);
    },
    [claimRequests, resetModal],
  );

  const onDuplicateRequest = useCallback(
    (index: number) => {
      const duplicatedRequest = cloneTakedownRequest(claimRequests[index]);
      resetModal(convertClaimRequestToFormData(duplicatedRequest));
      setIsDuplicating(true);
      setIsOpen(true);
    },
    [claimRequests, resetModal],
  );

  const closeModal = useCallback(() => {
    setIsOpen(false);
    setEditIndex(undefined);
  }, []);

  const submitEditClaimRequest = useCallback(
    (formData: SingleCreationFields) => {
      // infringingContents contains the singular content being edited
      if (infringingContents.length !== 1) {
        closeModal();
        return;
      }
      if (isTrademarkReport && !formData.myTrademarkContent) {
        return;
      }
      const infringingContent = infringingContents[0];
      let originalContent: ClaimRequest['myContent'];
      if (isTrademarkReport && formData.myTrademarkContent) {
        originalContent = getTrademarkContent(formData.myTrademarkContent);
      } else if (!isTrademarkReport && !!formData.myCreationLink?.trim() && myContent) {
        originalContent = {
          contentId: myContent.contentId,
          contentType: myContent.contentType,
          originalLink: formData.myCreationLink,
          assetVersion: myContent.assetVersion,
        };
      }
      const newClaimRequest = {
        creationSource: isTrademarkReport
          ? ClaimItemSourceEnum.OnRoblox
          : formData.creationSource || '',
        infringingContent: {
          contentId: infringingContent.contentId,
          contentType: infringingContent.contentType,
          originalLink: infringingContent.originalLink || '',
          assetVersion: infringingContent.assetVersion,
        },
        description: formData.description,
        supportingFiles: formData.documents,
        key: uuidService.generateRandomUuid(),
        discoveredFrom: formData.discoveredFrom,
        ...(originalContent && { myContent: originalContent }),
      } as ClaimRequest;

      let newClaimRequests = [...claimRequests];
      if (!isDuplicating && editIndex !== undefined) {
        // When editing, bulk component is disabled and array length is always 1
        newClaimRequests[editIndex] = newClaimRequest;
      } else {
        newClaimRequests = [...claimRequests, newClaimRequest];
      }
      setClaimRequests(newClaimRequests);
      closeModal();
    },
    [
      infringingContents,
      isTrademarkReport,
      myContent,
      claimRequests,
      isDuplicating,
      editIndex,
      setClaimRequests,
      closeModal,
    ],
  );

  if (!ready) {
    return null;
  }

  return (
    <FormProvider {...formMethods}>
      <Grid container direction='column' spacing={2}>
        <EditCreationModal
          claimRequests={claimRequests}
          isDuplicating={isDuplicating}
          isOpen={isOpen}
          reportType={reportType}
          onClose={closeModal}
          onSubmit={handleSubmit(submitEditClaimRequest)}
        />
        <Grid item>
          <ClaimCreationsTable
            creations={claimRequests}
            onDelete={onDeleteRequest}
            onDuplicate={onDuplicateRequest}
            onEdit={onEditRequest}
            pagination={pagination}
          />
        </Grid>
        <Grid item>
          <ApplyFooter
            primaryLabel={translate('Label.Next')}
            primaryEnabled={isNextButtonEnabled}
            secondaryLabel={translate('Label.Back')}
            onNext={onClickNext}
            onBack={onClickBack}
          />
        </Grid>
      </Grid>
    </FormProvider>
  );
};

export default withTranslation(ReviewCreations, [TranslationNamespace.RightsPortal]);
