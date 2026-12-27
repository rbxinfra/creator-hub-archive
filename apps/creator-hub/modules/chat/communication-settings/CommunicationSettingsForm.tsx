import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import type { SubmitHandler } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { useTranslation, withTranslation } from '@rbx/intl';
import experienceGuidelinesServiceApiClient from '@modules/clients/experienceGuidelinesService';
import { CONTENT_RESTRICTED } from '@modules/experience-guidelines/hooks/useCreatorEligibility';
import FormMode from '@modules/miscellaneous/common/enums/FormMode';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type AtfsCommunicationSetting from './AtfsCommunicationSetting';
import CommunicationSettingsContent from './CommunicationSettingsContent';

type CommunicationSettingsFormProps = {
  universeId: number;
  /** Renders as the Chat page's Settings tab instead of the standalone page. */
  isEmbedded?: boolean;
  communicationSetting: AtfsCommunicationSetting; // for now we only support one setting: Profanity
  updateCommunicationSetting(value: AtfsCommunicationSetting): Promise<void>;
  /** Feature flag: when false, cross-server chat block is hidden and not saved. */
  showCrossServerChatSetting?: boolean;
  /** Cross-server (global) chat: initial value from universe-chat API; undefined if not loaded or failed */
  crossServerChatEnabled?: boolean;
  /** Callback to persist cross-server chat; called only when that toggle changed */
  updateCrossServerChat?(enabled: boolean): Promise<void>;
};

type CommunicationSettingFormType = {
  strongLanguageOptedOut: boolean;
};

const CommunicationSettingsForm: FunctionComponent<
  React.PropsWithChildren<CommunicationSettingsFormProps>
> = ({
  universeId,
  isEmbedded = false,
  communicationSetting,
  updateCommunicationSetting,
  showCrossServerChatSetting = false,
  crossServerChatEnabled,
  updateCrossServerChat,
}) => {
  const { translate } = useTranslation();

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const initialCrossServerChat = crossServerChatEnabled ?? false;
  const [allowCrossServerChat, setAllowCrossServerChat] = useState<boolean>(initialCrossServerChat);
  const [allowStrongLanguage, setAllowStrongLanguage] = useState<boolean>(
    communicationSetting.optedOut,
  );
  const [isContentRestricted, setIsContentRestricted] = useState<boolean>(false);

  // The settings query is cached, so the form can mount from cached data and then receive
  // refetched values. Resync during render so a stale value isn't shown or saved back.
  const [prevOptedOut, setPrevOptedOut] = useState<boolean>(communicationSetting.optedOut);
  if (communicationSetting.optedOut !== prevOptedOut) {
    setPrevOptedOut(communicationSetting.optedOut);
    setAllowStrongLanguage(communicationSetting.optedOut);
  }

  const checkIsContentRestrictedExperience = useCallback(async () => {
    let isContentRestrictedInEgs = false;
    try {
      const response = await experienceGuidelinesServiceApiClient.getDetailedGuidelines(universeId);
      isContentRestrictedInEgs =
        response.ageRecommendationDetails?.ageRecommendationSummary?.ageRecommendation
          ?.contentMaturity === CONTENT_RESTRICTED;
    } catch {
      // Do nothing, let the asset-text-filter-settings API do the age check as well
    } finally {
      setIsContentRestricted(isContentRestrictedInEgs);
    }
  }, [universeId]);

  const { handleSubmit, formState } = useForm<CommunicationSettingFormType>({
    mode: FormMode.OnChange,
    reValidateMode: FormMode.OnChange,
    defaultValues: { strongLanguageOptedOut: communicationSetting.optedOut },
    shouldUnregister: true,
  });

  const { isSubmitting } = formState;
  const handleFormReset = useCallback(() => {
    setAllowStrongLanguage(communicationSetting.optedOut);
    setAllowCrossServerChat(crossServerChatEnabled ?? false);
  }, [communicationSetting.optedOut, crossServerChatEnabled]);

  const handleFormSubmit: SubmitHandler<CommunicationSettingFormType> = useCallback(async () => {
    setIsLoading(true);
    try {
      const strongLanguageChanged = allowStrongLanguage !== communicationSetting.optedOut;
      if (strongLanguageChanged) {
        await updateCommunicationSetting({
          ...communicationSetting,
          optedOut: allowStrongLanguage,
        });
      }
      if (showCrossServerChatSetting) {
        const crossServerChanged = allowCrossServerChat !== (crossServerChatEnabled ?? false);
        if (crossServerChanged && updateCrossServerChat) {
          await updateCrossServerChat(allowCrossServerChat);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [
    allowStrongLanguage,
    allowCrossServerChat,
    communicationSetting,
    updateCommunicationSetting,
    updateCrossServerChat,
    crossServerChatEnabled,
    showCrossServerChatSetting,
  ]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the async content-maturity check sets state after the request resolves
    void checkIsContentRestrictedExperience();
  }, [checkIsContentRestrictedExperience]);

  useEffect(() => {
    if (showCrossServerChatSetting && crossServerChatEnabled !== undefined) {
      // oxlint-disable-next-line react/set-state-in-effect -- syncing local state with prop changes
      setAllowCrossServerChat(crossServerChatEnabled);
    }
  }, [crossServerChatEnabled, showCrossServerChatSetting]);

  const crossServerChatChanged =
    showCrossServerChatSetting && allowCrossServerChat !== (crossServerChatEnabled ?? false);
  const hasFormChanges =
    allowStrongLanguage !== communicationSetting.optedOut || crossServerChatChanged;

  return (
    <CommunicationSettingsContent
      heading={
        isEmbedded ? (
          <h2 className='text-heading-medium margin-none content-emphasis'>
            {translate('Heading.Settings' /* TranslationNamespace.Navigation */)}
          </h2>
        ) : (
          <h1 className='text-heading-large margin-none'>
            {translate('Heading.CommunicationSettings')}
          </h1>
        )
      }
      showCrossServerChatSetting={showCrossServerChatSetting}
      allowCrossServerChat={allowCrossServerChat}
      onCrossServerChatChange={setAllowCrossServerChat}
      allowStrongLanguage={allowStrongLanguage}
      onStrongLanguageChange={setAllowStrongLanguage}
      isContentRestricted={isContentRestricted}
      hasFormChanges={hasFormChanges}
      isSaving={isSubmitting || isLoading}
      onCancel={handleFormReset}
      onSave={handleSubmit(handleFormSubmit)}
    />
  );
};

export type { CommunicationSettingsFormProps };

export default withTranslation(CommunicationSettingsForm, [
  TranslationNamespace.Controls,
  TranslationNamespace.Navigation,
  TranslationNamespace.CommunicationSettings,
]);
