import { useCallback } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import type { RobloxGamesApiModelsResponsePlaceDetails } from '@rbx/client-games/v1';
import type { Account } from '@rbx/client-rights/v1';
import {
  ClaimContentContentTypeEnum,
  ClaimItemDiscoveredFromEnum,
  ClaimItemSourceEnum,
  SearchContentContentTypeEnum,
} from '@rbx/client-rights/v1';
import { uuidService } from '@rbx/core';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import { FormMode } from '@modules/miscellaneous/common';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getTrademarkContent } from '../../../helpers/getTrademarkContent';
import parseOriginalContent from '../../../helpers/parseOriginalContent';
import type { ClaimRequest } from '../../../types/types';
import type { AddCreationsFields } from '../../createClaims/AddCreationsForm/types';
import { ReportType } from '../../createRemovalRequest/ReportTypeSection';
import ApplyFooter from '../../registration/ApplyFooter';
import type Match from '../Match';
import type useCart from '../useCart';
import ReviewCartForm from './ReviewCartForm';
import useParseCart from './useParseCart';

export type AddSearchCreationsFormProps = {
  onNext: () => void;
  onBack: () => void;
  cart: ReturnType<typeof useCart>;
  setClaimRequests: (claimRequest: ClaimRequest[]) => void;
  originalContent: RobloxGamesApiModelsResponsePlaceDetails | null;
  isExperienceSearch: boolean;
  account: Account;
  /** Always copyright for experience searches. */
  reportType: ReportType;
  /** Renders the report type selector when provided. Undefined for experience searches. */
  setReportType?: (reportType: ReportType) => void;
};

/**
 * AddSearchCreationsForm displays a form to add creations to takedown requests.
 * It's the first step in Creating Claims, letting you review your cart
 */
const AddSearchCreationsForm = ({
  onNext,
  onBack,
  cart,
  setClaimRequests,
  originalContent,
  isExperienceSearch,
  account,
  reportType,
  setReportType,
}: AddSearchCreationsFormProps) => {
  const { ready, translate } = useTranslation();
  const isTrademarkReport = reportType === ReportType.TrademarkInfringement;

  const defaultValues: AddCreationsFields = {
    creationSource: ClaimItemSourceEnum.OnRoblox,
    myCreationLink: '',
    myTrademarkContent: undefined,
    description: '',
    documents: [],
    infringingCreationsLinks: [''],
    discoveredFrom: ClaimItemDiscoveredFromEnum.Unknown,
  };

  const formMethods = useForm<AddCreationsFields>({
    mode: FormMode.OnChange,
    reValidateMode: FormMode.OnChange,
    defaultValues,
  });

  const myLink = useWatch({ control: formMethods.control, name: 'myCreationLink' });
  const selectedTrademark = useWatch({ control: formMethods.control, name: 'myTrademarkContent' });
  const { infringingContents } = useParseCart(myLink, cart.items);

  /**
   * createClaimRequests is called when submitting the form.
   * We take the cart and construct claimRequest objects from it to prepare for
   * submission to the backend.
   */
  const createClaimRequests = useCallback(
    (formData: AddCreationsFields) => {
      const trademark = formData.myTrademarkContent;
      if (isTrademarkReport && !trademark) {
        return;
      }
      const myOriginalContent = isTrademarkReport
        ? null
        : parseOriginalContent(formData.myCreationLink);
      const newClaimRequests = cart.items.flatMap((match: Match) => {
        const infringingContent = infringingContents.find((content) => {
          const matchID = parseInt(match.searchContent.contentId || '-1', 10);
          const contentType =
            match.searchContent.contentType === SearchContentContentTypeEnum.Asset
              ? ClaimContentContentTypeEnum.Asset
              : ClaimContentContentTypeEnum.Bundle;
          return content.contentId === matchID && content.contentType === contentType;
        });
        if (!infringingContent) {
          return [];
        }
        let originalCreation: ClaimRequest['myContent'];
        if (isTrademarkReport && trademark) {
          originalCreation = getTrademarkContent(trademark);
        } else if (isExperienceSearch && originalContent) {
          originalCreation = {
            contentId: originalContent.universeRootPlaceId ?? -1,
            contentType: ClaimContentContentTypeEnum.Asset,
            originalLink: originalContent.url ?? '',
          };
        } else if (myOriginalContent) {
          originalCreation = myOriginalContent;
        }
        const claimRequest: ClaimRequest = {
          creationSource: isTrademarkReport
            ? ClaimItemSourceEnum.OnRoblox
            : formData.creationSource,
          infringingContent: {
            contentId: infringingContent.contentId,
            contentType: infringingContent.contentType,
            originalLink: infringingContent.originalLink || '',
          },
          description: formData.description,
          supportingFiles: formData.documents,
          key: uuidService.generateRandomUuid(),
          discoveredFrom: match.discoveredFrom,
          ...(originalCreation && { myContent: originalCreation }),
        };
        return [claimRequest];
      });
      setClaimRequests(newClaimRequests);
      onNext();
    },
    [
      cart.items,
      setClaimRequests,
      onNext,
      infringingContents,
      isExperienceSearch,
      originalContent,
      isTrademarkReport,
    ],
  );

  const onClickNext = useCallback(() => {
    void formMethods.handleSubmit(createClaimRequests)();
  }, [createClaimRequests, formMethods]);

  if (!ready) {
    return null;
  }

  const isNextButtonEnabled =
    infringingContents.length > 0 && (!isTrademarkReport || !!selectedTrademark);
  return (
    <FormProvider {...formMethods}>
      <Grid container direction='column' width='70%' spacing={4}>
        <Grid item>
          <ReviewCartForm
            cart={cart}
            originalContent={originalContent}
            isExperienceSearch={isExperienceSearch}
            account={account}
            reportType={reportType}
            setReportType={setReportType}
          />
        </Grid>
        <Grid item>
          <ApplyFooter
            primaryLabel={translate('Label.Next')}
            primaryEnabled={isNextButtonEnabled}
            secondaryLabel={translate('Label.Cancel')}
            onNext={onClickNext}
            onBack={onBack}
          />
        </Grid>
      </Grid>
    </FormProvider>
  );
};

export default withTranslation(AddSearchCreationsForm, [TranslationNamespace.RightsPortal]);
