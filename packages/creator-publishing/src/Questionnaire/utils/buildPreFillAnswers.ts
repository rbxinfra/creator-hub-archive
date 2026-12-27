import type {
  V1Beta1ExperienceDescriptorUsage as ExperienceDescriptorUsage,
  V1Beta1RestrictedCountry as RestrictedCountry,
} from '@rbx/client-experience-guidelines-service/v1';
import type {
  CheckBoxOption,
  Question,
  RadioButtonOption,
  RadioButtonQuestion,
  Section,
} from '@rbx/client-experience-questionnaire/v1';
import type { ValidatedAnswer } from '../interfaces/types';
import { isCheckBoxQuestion, isRadioButtonQuestion } from './questionTypeGuard';

/** Option metadata naming the descriptor a yes/no option answers, e.g. `violence`. */
const CONTENT_DESCRIPTOR_METADATA_KEY = 'content-descriptor';
/** Option metadata saying whether choosing the option means the descriptor applies: `True`/`False`. */
const CONTENT_DESCRIPTOR_CONTAINS_METADATA_KEY = 'content-descriptor-contains';
/** Option metadata naming the dimension level an option sets, e.g. `violence/frequency/repeated`. */
const CONTENT_DESCRIPTOR_LABEL_METADATA_KEY = 'content-descriptor-label';
/** Option metadata with the same dimension as JSON: `{descriptor, dimensionName, dimensionValue}`. */
const CONTENT_DESCRIPTOR_DIMENSION_METADATA_KEY = 'content-descriptor-dimension';
/** Option metadata saying whether choosing a regional option respects PolicyService: `True`/`False`. */
const COMPLIANCE_API_RESPECTED_METADATA_KEY = 'compliance-api-respected';

type QuestionOption = RadioButtonOption | CheckBoxOption;

type Dimension = { dimensionName: string; dimensionValue: string };

const getOptions = (question: Question): QuestionOption[] =>
  isRadioButtonQuestion(question) || isCheckBoxQuestion(question) ? (question.options ?? []) : [];

const getChildQuestions = (option: QuestionOption): Question[] => [
  ...(option.childQuestions ?? []),
  ...(option.childSections ?? []).flatMap((section) => section.questions ?? []),
];

const collectQuestionIds = (questions: Question[]): string[] =>
  questions.flatMap((question) => [
    ...(question.id ? [question.id] : []),
    ...getOptions(question).flatMap((option) => collectQuestionIds(getChildQuestions(option))),
  ]);

type ParsedDimension = Partial<Dimension> & { descriptor?: unknown };

const isParsedDimension = (value: unknown): value is ParsedDimension =>
  typeof value === 'object' && value !== null;

const parseDimension = (raw: string | undefined): ParsedDimension => {
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isParsedDimension(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

// EGS strips underscores from dimension names and values (`regionalcompliance`,
// `policyapifollowed`), while some options only carry the underscore-delimited label.
const optionMatchesDimension = (
  option: QuestionOption,
  descriptor: string,
  { dimensionName, dimensionValue }: Dimension,
): boolean => {
  const label = option.metadata?.[CONTENT_DESCRIPTOR_LABEL_METADATA_KEY];
  if (label) {
    const [labelDescriptor, labelDimension, labelValue] = label.split('/');
    const normalizedLabelDimension = labelDimension?.replaceAll('_', '');
    const normalizedLabelValue = labelValue?.replaceAll('_', '');
    if (
      labelDescriptor === descriptor.replaceAll('-', '_') &&
      (labelDimension === dimensionName ||
        normalizedLabelDimension === dimensionName ||
        dimensionName.endsWith(`-${labelDimension}`)) &&
      (labelValue === dimensionValue || normalizedLabelValue === dimensionValue)
    ) {
      return true;
    }
  }
  const parsed = parseDimension(option.metadata?.[CONTENT_DESCRIPTOR_DIMENSION_METADATA_KEY]);
  return (
    parsed.descriptor === descriptor &&
    parsed.dimensionName === dimensionName &&
    parsed.dimensionValue === dimensionValue
  );
};

const isContainsOption = (option: QuestionOption, descriptor: string): boolean =>
  option.metadata?.[CONTENT_DESCRIPTOR_METADATA_KEY] === descriptor &&
  option.metadata?.[CONTENT_DESCRIPTOR_CONTAINS_METADATA_KEY]?.toLowerCase() === 'true';

const isNotContainsOption = (option: QuestionOption): boolean =>
  !!option.metadata?.[CONTENT_DESCRIPTOR_METADATA_KEY] &&
  option.metadata[CONTENT_DESCRIPTOR_CONTAINS_METADATA_KEY]?.toLowerCase() === 'false';

const getDescriptor = (option: QuestionOption): string | undefined =>
  option.metadata?.[CONTENT_DESCRIPTOR_METADATA_KEY];

const collectDescriptors = (option: QuestionOption): string[] => {
  const descriptor = getDescriptor(option);
  return [
    ...(descriptor ? [descriptor] : []),
    ...getChildQuestions(option).flatMap((question) =>
      getOptions(question).flatMap(collectDescriptors),
    ),
  ];
};

const hasContainsOption = (option: QuestionOption): boolean =>
  option.metadata?.[CONTENT_DESCRIPTOR_CONTAINS_METADATA_KEY]?.toLowerCase() === 'true' ||
  getChildQuestions(option).some((question) => getOptions(question).some(hasContainsOption));

// A question's "does not contain" answer is the option tagged as such or, when the descriptor is
// only tagged on follow-ups (e.g. Media Sharing's "Yes" leads to them), the one option that leads to
// no "contains" answer.
const findNotContainsOption = (question: RadioButtonQuestion): RadioButtonOption | undefined => {
  const options = question.options ?? [];
  const tagged = options.find(isNotContainsOption);
  if (tagged) {
    return tagged;
  }
  const untagged = options.filter((option) => !hasContainsOption(option));
  return untagged.length === 1 ? untagged[0] : undefined;
};

type SelectionStep = { question: RadioButtonQuestion; option: RadioButtonOption };

/** The radio options leading to the descriptor. An empty path leaves an unmatched level unanswered. */
const findContainsPath = (
  questions: Question[],
  descriptor: string,
  dimensions: Dimension[],
): SelectionStep[] | null => {
  for (const question of questions) {
    if (!isRadioButtonQuestion(question)) {
      continue;
    }
    const options = question.options ?? [];
    const containsOptions = options.filter((option) => isContainsOption(option, descriptor));
    if (containsOptions.length) {
      const match = containsOptions.find((option) =>
        dimensions.some((dimension) => optionMatchesDimension(option, descriptor, dimension)),
      );
      const [onlyOption] = containsOptions;
      const unqualifiedOption =
        containsOptions.length === 1 &&
        !onlyOption.metadata?.[CONTENT_DESCRIPTOR_LABEL_METADATA_KEY] &&
        !onlyOption.metadata?.[CONTENT_DESCRIPTOR_DIMENSION_METADATA_KEY]
          ? onlyOption
          : undefined;
      const option = match ?? unqualifiedOption;
      // Do not guess among dimension-specific answers, e.g. PolicyService compliance.
      return option ? [{ question, option }] : [];
    }
    for (const option of options) {
      const nested = findContainsPath(getChildQuestions(option), descriptor, dimensions);
      if (nested) {
        return [{ question, option }, ...nested];
      }
    }
  }
  return null;
};

const REGIONAL_COMPLIANCE_DIMENSION_NAME = 'regionalcompliance';
const POLICY_API_FOLLOWED_DIMENSION_VALUE = 'policyapifollowed';
const NOT_COMPLIANT_DIMENSION_VALUE = 'notcompliant';

const isPolicyCompliantOption = (option: QuestionOption): boolean => {
  if (option.metadata?.[COMPLIANCE_API_RESPECTED_METADATA_KEY]?.toLowerCase() === 'true') {
    return true;
  }
  const descriptor = getDescriptor(option);
  return (
    !!descriptor &&
    optionMatchesDimension(option, descriptor, {
      dimensionName: REGIONAL_COMPLIANCE_DIMENSION_NAME,
      dimensionValue: POLICY_API_FOLLOWED_DIMENSION_VALUE,
    })
  );
};

// EGS omits `policy_api_followed` when its Safety Platform label carries an empty regional
// compliance attribute, so an absent compliance-gated descriptor cannot be assumed "No".
const hasPolicyCompliantOption = (option: QuestionOption): boolean =>
  isPolicyCompliantOption(option) ||
  getChildQuestions(option).some((question) => getOptions(question).some(hasPolicyCompliantOption));

// EGS returns non-compliant regional usages under `restrictedCountries` without dimension entries,
// encoding compliance via `followsComplianceApiValue` instead.
const getUsageDimensions = (
  usage: ExperienceDescriptorUsage,
  fromRestrictedCountry: boolean,
): Dimension[] => {
  const explicitDimensions = (usage.experienceDescriptorDimensionUsages ?? []).flatMap(
    ({ dimensionName, dimensionValue }) =>
      dimensionName && dimensionValue ? [{ dimensionName, dimensionValue }] : [],
  );
  if (
    explicitDimensions.some(
      ({ dimensionName }) => dimensionName === REGIONAL_COMPLIANCE_DIMENSION_NAME,
    )
  ) {
    return explicitDimensions;
  }
  if (
    usage.followsComplianceApiNull === false &&
    typeof usage.followsComplianceApiValue === 'boolean'
  ) {
    return [
      ...explicitDimensions,
      {
        dimensionName: REGIONAL_COMPLIANCE_DIMENSION_NAME,
        dimensionValue: usage.followsComplianceApiValue
          ? POLICY_API_FOLLOWED_DIMENSION_VALUE
          : NOT_COMPLIANT_DIMENSION_VALUE,
      },
    ];
  }
  if (fromRestrictedCountry) {
    return [
      ...explicitDimensions,
      {
        dimensionName: REGIONAL_COMPLIANCE_DIMENSION_NAME,
        dimensionValue: NOT_COMPLIANT_DIMENSION_VALUE,
      },
    ];
  }
  return explicitDimensions;
};

const collectDimensionsByDescriptor = (
  descriptorUsages: ExperienceDescriptorUsage[],
  restrictedCountries: RestrictedCountry[],
): Map<string, Dimension[]> => {
  const dimensionsByDescriptor = new Map<string, Dimension[]>();
  const addUsage = (usage: ExperienceDescriptorUsage, fromRestrictedCountry: boolean) => {
    if (!usage.name || usage.contains === false) {
      return;
    }
    const merged = [...(dimensionsByDescriptor.get(usage.name) ?? [])];
    for (const dimension of getUsageDimensions(usage, fromRestrictedCountry)) {
      if (
        !merged.some(
          (existing) =>
            existing.dimensionName === dimension.dimensionName &&
            existing.dimensionValue === dimension.dimensionValue,
        )
      ) {
        merged.push(dimension);
      }
    }
    dimensionsByDescriptor.set(usage.name, merged);
  };
  descriptorUsages.forEach((usage) => addUsage(usage, false));
  restrictedCountries.forEach((country) =>
    country.experienceDescriptorUsages?.forEach((usage) => addUsage(usage, true)),
  );
  return dimensionsByDescriptor;
};

/**
 * Pre-selects the questionnaire answers from a Build pre-fill rating, combining age descriptor
 * usages with regional usages returned under `restrictedCountries`. For each descriptor the run
 * rated, it selects the descriptor's "contains" option (and any options leading to it), then each
 * follow-up option matching one of its dimensions. Every other top-level descriptor question gets
 * its "does not contain" option, except PolicyService-gated questions whose compliant option EGS
 * can omit from the response. Only radio questions with descriptor metadata or leading to it are
 * pre-filled. Choosing a radio option drops the answers under the question's other options, as
 * picking it by hand would.
 */
export default function applyBuildPreFillAnswers(
  sections: Section[],
  answers: ValidatedAnswer[],
  descriptorUsages: ExperienceDescriptorUsage[],
  restrictedCountries: RestrictedCountry[] = [],
): ValidatedAnswer[] {
  const answersByQuestionId = new Map(answers.map((answer) => [answer.questionId, answer.value]));
  const topLevelQuestions = sections.flatMap((section) => section.questions ?? []);

  const select = (question: RadioButtonQuestion, option: RadioButtonOption) => {
    if (!question.id || !option.id) {
      return;
    }
    (question.options ?? [])
      .filter((other) => other.id !== option.id)
      .flatMap((other) => collectQuestionIds(getChildQuestions(other)))
      .forEach((questionId) => answersByQuestionId.delete(questionId));
    answersByQuestionId.set(question.id, JSON.stringify(option.id));
  };

  const selectDimensions = (
    option: QuestionOption,
    descriptor: string,
    dimensions: Dimension[],
  ) => {
    for (const childQuestion of getChildQuestions(option)) {
      if (!isRadioButtonQuestion(childQuestion)) {
        continue;
      }
      const match = childQuestion.options?.find((childOption) =>
        dimensions.some((dimension) => optionMatchesDimension(childOption, descriptor, dimension)),
      );
      if (match) {
        select(childQuestion, match);
        selectDimensions(match, descriptor, dimensions);
      }
    }
  };

  const dimensionsByDescriptor = collectDimensionsByDescriptor(
    descriptorUsages,
    restrictedCountries,
  );
  for (const question of topLevelQuestions) {
    if (!isRadioButtonQuestion(question)) {
      continue;
    }
    const options = getOptions(question);
    const descriptors = options.flatMap(collectDescriptors);
    const notContainsOption = findNotContainsOption(question);
    if (
      notContainsOption &&
      descriptors.length > 0 &&
      !options.some(hasPolicyCompliantOption) &&
      !descriptors.some((descriptor) => dimensionsByDescriptor.has(descriptor))
    ) {
      select(question, notContainsOption);
    }
  }

  for (const [descriptor, dimensions] of dimensionsByDescriptor) {
    const path = findContainsPath(topLevelQuestions, descriptor, dimensions);
    const containsStep = path?.at(-1);
    if (!path || !containsStep) {
      continue;
    }
    path.forEach(({ question, option }) => select(question, option));
    selectDimensions(containsStep.option, descriptor, dimensions);
  }

  return Array.from(answersByQuestionId, ([questionId, value]) => ({ questionId, value }));
}
