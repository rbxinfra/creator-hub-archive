import { defineFlag } from '@rbx/flags';

// oxlint-disable-next-line typescript-eslint/triple-slash-reference -- generated flags need registry augmentation in type-aware consumers
/// <reference path='./registry.d.ts' />
export const questionnaireV2Allowlist = defineFlag({
    namespace: 'content-suitability',
    name: 'questionnaireV2Allowlist',
    defaultValue: false,
  });
export const questionnaireV2Q1Release = defineFlag({
    namespace: 'content-suitability',
    name: 'questionnaireV2Q1Release',
    defaultValue: true,
  });
export const enableProposedIarcQuestionnaire = defineFlag({
    namespace: 'content-suitability',
    name: 'enableProposedIarcQuestionnaire',
    defaultValue: false,
  });
export const enableStudioQuestionnaireV2 = defineFlag({
    namespace: 'content-suitability',
    name: 'enableStudioQuestionnaireV2',
    defaultValue: true,
  });
export const buildPreFillRating = defineFlag({
    namespace: 'content-suitability',
    name: 'buildPreFillRating',
    defaultValue: false,
  });
