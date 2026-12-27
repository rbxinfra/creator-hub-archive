import type { JourneyFormValues } from './journeyFormValues';
import { formValuesToEntry } from './journeyFormValues';
import type { NodeNameError } from './journeyValidation';
import {
  NODES_PER_STAGE_MAX,
  STAGES_PER_JOURNEY_MAX,
  STAGES_PER_JOURNEY_MIN,
  getNodeNameError,
} from './journeyValidation';
import type { JourneyConfigNode, JourneyConfigStage } from './useJourneyConfigStorage';

export type JourneyFormStages = JourneyFormValues['stages'];

export type JourneyStagesJsonError =
  | 'invalidJson'
  | 'notArray'
  | 'invalidStage'
  | 'stageCount'
  | 'stageIndex'
  | 'emptyNodes'
  | 'tooManyNodes'
  | 'nodeName'
  | 'duplicateNode';

export type ParseStagesJsonResult =
  | { ok: true; stages: JourneyFormStages }
  | { ok: false; error: Exclude<JourneyStagesJsonError, 'nodeName' | 'duplicateNode'> }
  | {
      ok: false;
      error: 'nodeName';
      nameError: Exclude<NodeNameError, 'duplicate'>;
      nodeName: string;
    }
  | { ok: false; error: 'duplicateNode'; nodeName: string };

export const JOURNEY_STAGES_JSON_EXAMPLE = `// Example of a valid journey stages JSON
[
  {
    "stage_index": 1,
    "nodes": [
      { "node_name": "node1" },
      { "node_name": "node2" }
    ]
  },
  {
    "stage_index": 2,
    "nodes": [
      { "node_name": "node1" },
      { "node_name": "node2" }
    ]
  }
]`;

export function prettyPrintJson(json: string | undefined): string | undefined {
  if (json === undefined) {
    return json;
  }
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}

export function areAllNodeNamesEmpty(stages: JourneyFormStages): boolean {
  return stages.every((stage) => stage.nodes.every((node) => node.eventName.trim().length === 0));
}

export function stagesToJson(stages: JourneyFormStages): string {
  const configStages = formValuesToEntry({ name: '', stages }).config.stages;
  return JSON.stringify(configStages, null, 2);
}

export function getInitialStagesJson(stages: JourneyFormStages): string {
  if (areAllNodeNamesEmpty(stages)) {
    return '';
  }
  return stagesToJson(stages);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isJourneyConfigNode(value: unknown): value is JourneyConfigNode {
  return isRecord(value) && typeof value.node_name === 'string';
}

function hasStageNodes(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Array.isArray(value.nodes) && value.nodes.every(isJourneyConfigNode);
}

function isJourneyConfigStage(value: unknown): value is JourneyConfigStage {
  return (
    hasStageNodes(value) &&
    typeof value.stage_index === 'number' &&
    Number.isInteger(value.stage_index)
  );
}

export function parseStagesJson(text: string): ParseStagesJsonResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, error: 'notArray' };
  }

  if (parsed.length < STAGES_PER_JOURNEY_MIN || parsed.length > STAGES_PER_JOURNEY_MAX) {
    return { ok: false, error: 'stageCount' };
  }

  if (parsed.some((stage) => !hasStageNodes(stage) || typeof stage.stage_index !== 'number')) {
    return { ok: false, error: 'invalidStage' };
  }

  const configStages = parsed.filter(isJourneyConfigStage);
  if (configStages.length !== parsed.length) {
    return { ok: false, error: 'stageIndex' };
  }

  const sorted = [...configStages].sort((a, b) => a.stage_index - b.stage_index);
  if (sorted.some((stage, index) => stage.stage_index !== index + 1)) {
    return { ok: false, error: 'stageIndex' };
  }
  const stages: JourneyFormStages = [];

  for (const stage of sorted) {
    if (stage.nodes.length === 0) {
      return { ok: false, error: 'emptyNodes' };
    }
    if (stage.nodes.length > NODES_PER_STAGE_MAX) {
      return { ok: false, error: 'tooManyNodes' };
    }

    const seenNames = new Set<string>();
    const nodes: JourneyFormStages[number]['nodes'] = [];

    for (const node of stage.nodes) {
      const nameError = getNodeNameError(node.node_name);
      if (nameError !== null) {
        return { ok: false, error: 'nodeName', nameError, nodeName: node.node_name };
      }
      const trimmed = node.node_name.trim();
      if (seenNames.has(trimmed)) {
        return { ok: false, error: 'duplicateNode', nodeName: trimmed };
      }
      seenNames.add(trimmed);
      nodes.push({ eventName: trimmed });
    }

    stages.push({ nodes });
  }

  return { ok: true, stages };
}
