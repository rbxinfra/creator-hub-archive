import type { ReactNode } from 'react';
import { useCallback, useEffect } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { Divider } from '@rbx/foundation-ui';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { getAccountSettingsUrl } from '@modules/miscellaneous/urls/www';
import { useCreatorWalletsOnboarding } from '../context/CreatorWalletsOnboardingContext';
import { useEmailVerification } from '../hooks/useEmailVerification';
import { useWalletTranslation } from '../hooks/useWalletTranslation';
import type {
  FormField,
  FormValues,
  ListItemVerifyField,
  TranslationDescriptor,
} from '../types/formSchema';
import { evaluateDependsOn } from '../utils/fieldValidation';
import InputFieldController from './fieldControllers/InputFieldController';
import DivRenderer from './fieldRenderers/DivRenderer';
import ListRenderer from './fieldRenderers/ListRenderer';
import TextRenderer from './fieldRenderers/TextRenderer';
import ListItemVerify from './ListItemVerify';
import OnboardingPreparationScreen from './OnboardingPreparationScreen';

const RequiredFieldError: TranslationDescriptor = {
  source: 'This field is required.',
  key: 'Error.RequiredField',
  description: 'Error shown when a required onboarding field is empty.',
};

const SpacerClasses = {
  Small: 'height-150',
  Medium: 'height-300',
  Large: 'height-400',
  XLarge: 'height-600',
} as const;

const EmailVerificationField = ({ field }: { field: ListItemVerifyField }) => {
  const { control, setValue } = useFormContext<FormValues>();
  const { translateDescriptor } = useWalletTranslation();
  const {
    field: { onChange, value },
    fieldState: { error },
  } = useController({
    control,
    name: field.id,
    rules: {
      required: field.required ? translateDescriptor(RequiredFieldError) : false,
    },
  });
  const { isEmailVerified, isLoading, isError, retry, verify } = useEmailVerification();
  useEffect(() => {
    if (isEmailVerified) {
      setValue(field.id, true, { shouldValidate: true });
    }
  }, [field.id, isEmailVerified, setValue]);
  const handleVerify = useCallback(async () => {
    try {
      const verified = await verify();
      if (verified === true) {
        onChange(true);
      } else if (verified === false) {
        window.open(getAccountSettingsUrl(), '_blank', 'noopener,noreferrer');
      }
    } catch {
      // The hook exposes the failure through isError; LoadError owns the retry UI.
    }
  }, [onChange, verify]);
  const onVerify = useCallback(() => {
    void handleVerify();
  }, [handleVerify]);

  if (isError) {
    return <LoadError onReload={retry} />;
  }
  return (
    <ListItemVerify
      title={translateDescriptor(field.title)}
      description={translateDescriptor(field.description)}
      buttonText={translateDescriptor(field.buttonText)}
      completedText={translateDescriptor(field.completedText)}
      errorMessage={error?.message}
      isCompleted={value === true}
      isLoading={isLoading}
      onVerify={onVerify}
    />
  );
};

export interface FormRendererProps {
  fields: FormField[];
}

interface FieldRendererProps {
  field: FormField;
  path: string;
}

const FieldRenderer = ({ field, path }: FieldRendererProps): ReactNode => {
  const { visibleValues } = useCreatorWalletsOnboarding();
  if (!evaluateDependsOn(field.dependsOn, visibleValues)) {
    return null;
  }
  switch (field.type) {
    case 'spacer':
      return <div className={SpacerClasses[field.size]} aria-hidden />;
    case 'div':
      return <DivRenderer field={field} path={path} renderField={renderField} />;
    case 'list':
      return <ListRenderer field={field} path={path} renderField={renderField} />;
    case 'divider':
      return <Divider orientation='horizontal' variant='Standard' />;
    case 'onboardingPreparationScreen':
      return <OnboardingPreparationScreen />;
    case 'text':
      return <TextRenderer field={field} />;
    case 'dateInput':
      return <InputFieldController field={field} />;
    case 'listItemVerify':
      return <EmailVerificationField field={field} />;
    default: {
      const unhandledField: never = field;
      return unhandledField;
    }
  }
};

const renderField = (field: FormField, path: string): ReactNode => {
  const key = 'id' in field ? field.id : path;
  return <FieldRenderer key={key} field={field} path={path} />;
};

const FormRenderer = ({ fields }: FormRendererProps) => {
  return (
    <div className='flex flex-col'>
      {fields.map((field, index) => renderField(field, String(index)))}
    </div>
  );
};

export default FormRenderer;
