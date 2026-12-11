import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { AnalyticsQueryGatewayAPIQueryResult } from '@modules/clients/analytics/analyticsQueryGateway';
import type { JourneyData, JourneyEdge, JourneyNode, SankeyLink, SankeyNode } from '../types';

function extractDimension(
  breakdownValue: { dimension?: string; value?: string }[] | undefined,
  dimension: string,
): string {
  return breakdownValue?.find((bv) => bv.dimension === dimension)?.value ?? '';
}

type TransitionRow = {
  fromNode: string;
  toNode: string;
  fromStage: number;
  toStage: number;
  countUsers: number;
  countTransitions: number;
};

type TransitionSideRow = Pick<TransitionRow, 'fromNode' | 'toNode' | 'fromStage' | 'toStage'> & {
  count: number;
};

function transitionKey({ fromNode, fromStage, toNode, toStage }: TransitionSideRow): string {
  return JSON.stringify([fromNode, fromStage, toNode, toStage]);
}

function buildTransitionMap(
  result: AnalyticsQueryGatewayAPIQueryResult | null | undefined,
): Map<string, TransitionSideRow> {
  const rowsByEdge = new Map<string, TransitionSideRow>();
  for (const mv of result?.values ?? []) {
    const fromNode = extractDimension(mv.breakdownValue, RAQIV2Dimension.FromNode);
    const toNode = extractDimension(mv.breakdownValue, RAQIV2Dimension.ToNode);
    if (!fromNode || !toNode) {
      continue;
    }
    const row = {
      fromNode,
      toNode,
      fromStage: Number(extractDimension(mv.breakdownValue, RAQIV2Dimension.FromStage) || '0'),
      toStage: Number(extractDimension(mv.breakdownValue, RAQIV2Dimension.ToStage) || '0'),
      count: mv.dataPoints?.[0]?.value ?? 0,
    };
    rowsByEdge.set(transitionKey(row), row);
  }
  return rowsByEdge;
}

function buildTransitionRows(
  countUserResult: AnalyticsQueryGatewayAPIQueryResult | null | undefined,
  countTransitionResult: AnalyticsQueryGatewayAPIQueryResult | null | undefined,
): TransitionRow[] {
  const userRowsByEdge = buildTransitionMap(countUserResult);
  const transitionRowsByEdge = buildTransitionMap(countTransitionResult);
  const edgeKeys = new Set([...userRowsByEdge.keys(), ...transitionRowsByEdge.keys()]);

  const rows: TransitionRow[] = [];
  for (const key of edgeKeys) {
    const userRow = userRowsByEdge.get(key);
    const transitionRow = transitionRowsByEdge.get(key);
    const coordinates = userRow ?? transitionRow;
    if (!coordinates) {
      continue;
    }
    rows.push({
      fromNode: coordinates.fromNode,
      toNode: coordinates.toNode,
      fromStage: coordinates.fromStage,
      toStage: coordinates.toStage,
      countUsers: userRow?.count ?? 0,
      countTransitions: transitionRow?.count ?? 0,
    });
  }
  return rows;
}

export function adaptJourneyAPIResponse(
  countUserResult: AnalyticsQueryGatewayAPIQueryResult | null | undefined,
  countTransitionResult: AnalyticsQueryGatewayAPIQueryResult | null | undefined,
): { sankeyData: { nodes: SankeyNode[]; links: SankeyLink[] }; journeyData: JourneyData } {
  const rows = buildTransitionRows(countUserResult, countTransitionResult);

  // Sankey: nodes keyed by name:stage so the same event name at different stages
  // (e.g. a looping journey where "PlantSeed" appears at stage 1 and again at
  // stage 7) gets distinct node IDs. Without this the layout engine detects a
  // false cycle and returns undefined, rendering nothing.
  const sankeyNodeMap = new Map<string, { id: string; name: string; column: number }>();
  const sankeyLinks: SankeyLink[] = [];
  for (const row of rows) {
    const fromId = `${row.fromNode}:${row.fromStage}`;
    const toId = `${row.toNode}:${row.toStage}`;
    if (!sankeyNodeMap.has(fromId)) {
      sankeyNodeMap.set(fromId, { id: fromId, name: row.fromNode, column: row.fromStage });
    }
    if (!sankeyNodeMap.has(toId)) {
      sankeyNodeMap.set(toId, { id: toId, name: row.toNode, column: row.toStage });
    }
    sankeyLinks.push({ from: fromId, to: toId, weight: row.countTransitions });
  }

  // JourneyData: compute node userCounts correctly
  // - Source nodes (no incoming edges): sum of outgoing — best approximation from edge data
  // - All other nodes: sum of incoming edges (exact count of users who arrived)
  // JourneyData nodes are keyed by name:stage (same as sankey) so a looping journey
  // where the same event appears at multiple stages gets distinct rows in the tables.
  const nodeMap = new Map<string, JourneyNode>();
  for (const row of rows) {
    const fromId = `${row.fromNode}:${row.fromStage}`;
    const toId = `${row.toNode}:${row.toStage}`;
    if (!nodeMap.has(fromId)) {
      nodeMap.set(fromId, { id: fromId, name: row.fromNode, stage: row.fromStage, userCount: 0 });
    }
    if (!nodeMap.has(toId)) {
      nodeMap.set(toId, { id: toId, name: row.toNode, stage: row.toStage, userCount: 0 });
    }
  }

  const incomingByNode = new Map<string, number>();
  const outgoingByNode = new Map<string, number>();
  for (const row of rows) {
    const fromId = `${row.fromNode}:${row.fromStage}`;
    const toId = `${row.toNode}:${row.toStage}`;
    incomingByNode.set(toId, (incomingByNode.get(toId) ?? 0) + row.countUsers);
    outgoingByNode.set(fromId, (outgoingByNode.get(fromId) ?? 0) + row.countUsers);
  }

  for (const [id, node] of nodeMap) {
    const incoming = incomingByNode.get(id) ?? 0;
    node.userCount = incoming > 0 ? incoming : (outgoingByNode.get(id) ?? 0);
  }

  const edges: JourneyEdge[] = rows.map((row) => ({
    fromNode: row.fromNode,
    toNode: row.toNode,
    fromStage: row.fromStage,
    toStage: row.toStage,
    userCount: row.countUsers,
    transitionCount: row.countTransitions,
  }));

  return {
    sankeyData: {
      nodes: Array.from(sankeyNodeMap.values()),
      links: sankeyLinks,
    },
    journeyData: { nodes: Array.from(nodeMap.values()), edges },
  };
}
