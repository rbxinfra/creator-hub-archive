import type { SearchCreatorType } from '@rbx/client-universes-api/v1';
import CreateApiKeyForm from '../components/v1/CreateApiKeyForm';
import EditApiKeyForm from '../components/v1/EditApiKeyForm';
import FormMode from '../enums/FormMode';
import type FormModeState from '../interfaces/FormModeState';
import ScopesFormProvider from '../providers/ScopesFormProvider';
import type { PrefillPlan } from '../utils/prefillLink';
import useApiKeyFormContainerStyles from './ApiKeyFormContainer.styles';

interface ApiKeyFormContainerProps {
  className: string;
  formMode: FormModeState;
  creatorType: SearchCreatorType;
  creatorTargetId?: number;
  compact: boolean;
  onHideForm: () => void;
  onPrefillCreated?: () => void;
  onPrefillEmpty?: (plan: PrefillPlan) => void;
}

const ApiKeyFormContainer = ({
  formMode,
  creatorType,
  creatorTargetId,
  compact,
  onHideForm,
  onPrefillCreated,
  onPrefillEmpty,
  className,
}: ApiKeyFormContainerProps) => {
  const {
    classes: { section },
  } = useApiKeyFormContainerStyles();
  let formComponent;

  if (formMode.mode === FormMode.Create) {
    formComponent = (
      <CreateApiKeyForm
        creatorType={creatorType}
        creatorTargetId={creatorTargetId}
        className={section}
        compact={compact}
        onHideForm={onHideForm}
        prefill={formMode.prefill}
        onCreated={formMode.prefill ? onPrefillCreated : undefined}
        onPrefillEmpty={onPrefillEmpty}
      />
    );
  } else if (formMode.mode === FormMode.Edit) {
    formComponent = (
      <EditApiKeyForm
        creatorType={creatorType}
        creatorTargetId={creatorTargetId}
        className={section}
        compact={compact}
        id={formMode.id}
        onHideForm={onHideForm}
      />
    );
  } else if (formMode.mode === FormMode.Duplicate) {
    formComponent = (
      <CreateApiKeyForm
        creatorType={creatorType}
        creatorTargetId={creatorTargetId}
        className={section}
        compact={compact}
        id={formMode.id}
        onHideForm={onHideForm}
      />
    );
  }

  return (
    <div className={className}>
      <ScopesFormProvider>{formComponent}</ScopesFormProvider>
    </div>
  );
};

export default ApiKeyFormContainer;
