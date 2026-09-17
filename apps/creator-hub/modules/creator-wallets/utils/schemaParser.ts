import type {
  DependsOn,
  FieldMetadata,
  FormField,
  FormSchema,
  FormValues,
} from '../types/formSchema';

type InputField = Extract<FormField, { id: string }>;

type ExtractedField = {
  field: InputField;
  parentDependsOn: DependsOn | null;
};

export const extractFieldsWithId = (
  fields: FormField[],
  parentDependsOn: DependsOn | null = null,
): ExtractedField[] => {
  const result: ExtractedField[] = [];

  const processField = (field: FormField, inheritedDependsOn: DependsOn | null) => {
    if (field.type === 'dateInput' || field.type === 'listItemVerify') {
      result.push({ field, parentDependsOn: inheritedDependsOn });
    }

    if (field.type === 'div' || field.type === 'list') {
      const dependsOn = field.dependsOn ?? inheritedDependsOn;
      field.children.forEach((child) => processField(child, dependsOn));
    }
  };

  fields.forEach((field) => processField(field, parentDependsOn));
  return result;
};

export const buildInitialFormValues = (schema: FormSchema): FormValues => {
  const values: FormValues = {};
  const processFields = (fields: FormField[]) => {
    extractFieldsWithId(fields).forEach(({ field }) => {
      values[field.id] = field.type === 'listItemVerify' ? false : '';
    });
  };

  schema.creatorHubOnboardingFlow.steps.forEach((step) => {
    processFields(step.fields);
  });
  return values;
};

export const buildFieldMetadata = (schema: FormSchema): FieldMetadata[] => {
  const metadata: FieldMetadata[] = [];

  schema.creatorHubOnboardingFlow.steps.forEach((step) => {
    const processFields = (fields: FormField[]) => {
      extractFieldsWithId(fields).forEach(({ field, parentDependsOn }) => {
        metadata.push({
          id: field.id,
          stepKey: step.stepKey,
          required: 'required' in field ? Boolean(field.required) : false,
          dependsOn: field.dependsOn ?? parentDependsOn,
          type: field.type,
        });
      });
    };

    processFields(step.fields);
  });

  return metadata;
};

export const buildFieldMetadataById = (
  fieldMetadata: FieldMetadata[],
): Record<string, FieldMetadata> =>
  Object.fromEntries(fieldMetadata.map((field) => [field.id, field]));

export const buildFieldIdsByStep = (fieldMetadata: FieldMetadata[]): Record<string, string[]> =>
  fieldMetadata.reduce<Record<string, string[]>>((result, field) => {
    const stepFields = result[field.stepKey] ?? [];
    result[field.stepKey] = [...stepFields, field.id];
    return result;
  }, {});
