import type { FunctionComponent, ReactNode } from 'react';
import { useId } from 'react';
import { Button, Divider, Link, Toggle, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';

const { docs } = creatorHub;

type SettingToggleProps = {
  label: string;
  hint: string;
  learnMoreUrl: string;
  isChecked: boolean;
  isDisabled?: boolean;
  onCheckedChange: (isChecked: boolean) => void;
  'data-testid': string;
  /** Wraps the switch, e.g. in a tooltip explaining why it's disabled. */
  wrapSwitch?: (toggle: ReactNode) => ReactNode;
};

/**
 * Mirrors Foundation's `Toggle` label/hint layout, but renders the text outside the toggle's
 * `<label>` so the hint can end in a "Learn more" link without the link also flipping the switch.
 */
const SettingToggle: FunctionComponent<SettingToggleProps> = ({
  label,
  hint,
  learnMoreUrl,
  isChecked,
  isDisabled = false,
  onCheckedChange,
  'data-testid': testId,
  wrapSwitch,
}) => {
  const { translateWithNamespace } = useTranslation();
  const labelId = useId();
  const hintId = useId();

  const toggle = (
    <Toggle
      size='Medium'
      placement='Start'
      aria-labelledby={labelId}
      aria-describedby={hintId}
      isChecked={isChecked}
      isDisabled={isDisabled}
      onCheckedChange={onCheckedChange}
      data-testid={testId}
    />
  );

  return (
    <div className='flex items-start gap-medium'>
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- toggle and wrapSwitch() both return elements */}
      {wrapSwitch ? wrapSwitch(toggle) : toggle}
      <div className='flex flex-col text-body-medium'>
        <span id={labelId} className='content-emphasis padding-top-xxsmall'>
          {label}
        </span>
        <span className='content-default'>
          <span id={hintId} data-testid={`${testId}-hint`}>
            {hint}
          </span>{' '}
          {/* Foundation's Link always uses content-emphasis; match the surrounding hint text instead. */}
          <Link
            href={learnMoreUrl}
            target='_blank'
            variant='Inline'
            color='Standard'
            underline='always'
            isExternal={false}
            className='!content-default'>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.ViewDetails')}
          </Link>
        </span>
      </div>
    </div>
  );
};

type SettingSectionProps = {
  heading: string;
  description: string;
  children: ReactNode;
};

const SettingSection: FunctionComponent<SettingSectionProps> = ({
  heading,
  description,
  children,
}) => (
  <section className='flex flex-col gap-large'>
    <div className='flex flex-col'>
      <h3 className='text-heading-small content-emphasis margin-none padding-bottom-xsmall'>
        {heading}
      </h3>
      <p className='text-body-large content-default margin-none'>{description}</p>
    </div>
    {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- children are SettingToggle elements */}
    {children}
  </section>
);

export type CommunicationSettingsContentProps = {
  /** Page or section heading rendered above the settings. */
  heading: ReactNode;
  showCrossServerChatSetting: boolean;
  allowCrossServerChat: boolean;
  onCrossServerChatChange: (isChecked: boolean) => void;
  allowStrongLanguage: boolean;
  onStrongLanguageChange: (isChecked: boolean) => void;
  /** Strong language can only be enabled for experiences with a restricted content maturity label. */
  isContentRestricted: boolean;
  hasFormChanges: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onSave: () => void;
};

/** The communication settings layout: cross-server chat and strong language toggles with Cancel/Save. */
const CommunicationSettingsContent: FunctionComponent<CommunicationSettingsContentProps> = ({
  heading,
  showCrossServerChatSetting,
  allowCrossServerChat,
  onCrossServerChatChange,
  allowStrongLanguage,
  onStrongLanguageChange,
  isContentRestricted,
  hasFormChanges,
  isSaving,
  onCancel,
  onSave,
}) => {
  const { translate, translateWithNamespace } = useTranslation();

  return (
    <div className='flex flex-col gap-[var(--size-800)]' data-testid='communication-settings-form'>
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- heading is a caller-provided ReactNode element */}
      {heading}

      {showCrossServerChatSetting && (
        <SettingSection
          heading={translate(
            'Heading.CrossServerChat' /* TranslationNamespace.CommunicationSettings */,
          )}
          description={translate(
            'Label.CrossServerChatDescription' /* TranslationNamespace.CommunicationSettings */,
          )}>
          <SettingToggle
            data-testid='cross-server-chat-switch'
            label={translate(
              'Toggle.AllowCrossServerChat' /* TranslationNamespace.CommunicationSettings */,
            )}
            hint={
              allowCrossServerChat
                ? translate(
                    'Label.CrossServerChatToggleHintEnabled' /* TranslationNamespace.CommunicationSettings */,
                  )
                : translate(
                    'Label.CrossServerChatToggleHintDisabled' /* TranslationNamespace.CommunicationSettings */,
                  )
            }
            learnMoreUrl={docs.getCrossServerChatUrl()}
            isChecked={allowCrossServerChat}
            onCheckedChange={onCrossServerChatChange}
          />
        </SettingSection>
      )}

      <SettingSection
        heading={translate(
          'Heading.StrongLanguage' /* TranslationNamespace.CommunicationSettings */,
        )}
        description={translate(
          'Label.StrongLanguageDescriptionContentMaturity' /* TranslationNamespace.CommunicationSettings */,
        )}>
        <SettingToggle
          data-testid='strong-language-switch'
          label={translate(
            'Toggle.AllowStrongLanguage' /* TranslationNamespace.CommunicationSettings */,
          )}
          hint={
            allowStrongLanguage
              ? translate(
                  'Label.StrongLanguageToggleHintEnabled' /* TranslationNamespace.CommunicationSettings */,
                )
              : translate(
                  'Label.StrongLanguageToggleHintDisabled' /* TranslationNamespace.CommunicationSettings */,
                )
          }
          learnMoreUrl={docs.getStrongLanguageUrl()}
          isChecked={allowStrongLanguage}
          isDisabled={!isContentRestricted}
          onCheckedChange={onStrongLanguageChange}
          wrapSwitch={
            isContentRestricted
              ? undefined
              : (strongLanguageToggle) => (
                  // A disabled switch doesn't receive pointer events, so the span is the trigger.
                  <Tooltip
                    position='top-center'
                    title={translate(
                      'Label.NonRestrictedGameNotAllowedToEnableStrongLanguage' /* TranslationNamespace.CommunicationSettings */,
                    )}>
                    <TooltipTrigger asChild>
                      <span className='flex'>{strongLanguageToggle}</span>
                    </TooltipTrigger>
                  </Tooltip>
                )
          }
        />
      </SettingSection>

      <Divider />

      <div className='flex gap-small'>
        <Button
          variant='Standard'
          size='Large'
          onClick={onCancel}
          isDisabled={!hasFormChanges || isSaving}
          data-testid='communication-settings-cancel-button'>
          {translate('Action.Cancel' /* TranslationNamespace.CommunicationSettings */)}
        </Button>
        <Button
          variant='Standard'
          size='Large'
          onClick={onSave}
          isDisabled={!hasFormChanges}
          isLoading={isSaving}
          data-testid='configure-experience-button'>
          {translateWithNamespace(TranslationNamespace.Controls, 'Action.Save')}
        </Button>
      </div>
    </div>
  );
};

export default CommunicationSettingsContent;
