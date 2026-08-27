import { Injectable } from "@nestjs/common";
import { DbService } from "../db/db.service";
import type { FlowEdge, FlowGraph, FlowNode } from "../shared";

/**
 * Persists the Nodes Pro canvas: a single saved graph per user, nodes and
 * edges stored verbatim. Saving is explicit — the frontend sends the whole
 * graph when the user presses Save.
 */

/** Validates a request body's nodes, keeping only the persisted fields. */
export function parseFlowNodes(value: unknown): FlowNode[] | null {
  if (!Array.isArray(value)) return null;
  const nodes: FlowNode[] = [];
  for (const item of value) {
    const n = item as Partial<FlowNode> | null;
    if (
      typeof n?.id !== "string" ||
      typeof n.type !== "string" ||
      typeof n.position?.x !== "number" ||
      typeof n.position.y !== "number" ||
      typeof n.data !== "object" ||
      n.data === null
    ) {
      return null;
    }
    nodes.push({
      id: n.id,
      type: n.type,
      position: { x: n.position.x, y: n.position.y },
      data: n.data,
    });
  }
  return nodes;
}

/** Validates a request body's edges, keeping only the persisted fields. */
export function parseFlowEdges(value: unknown): FlowEdge[] | null {
  if (!Array.isArray(value)) return null;
  const edges: FlowEdge[] = [];
  for (const item of value) {
    const e = item as Partial<FlowEdge> | null;
    if (
      typeof e?.id !== "string" ||
      typeof e.source !== "string" ||
      typeof e.target !== "string"
    ) {
      return null;
    }
    edges.push({
      id: e.id,
      source: e.source,
      sourceHandle: typeof e.sourceHandle === "string" ? e.sourceHandle : null,
      target: e.target,
      targetHandle: typeof e.targetHandle === "string" ? e.targetHandle : null,
    });
  }
  return edges;
}

@Injectable()
export class FlowService {
  constructor(private readonly db: DbService) {}

  get(): { flow: FlowGraph | null } {
    return { flow: this.db.state.flows[0] ?? null };
  }

  save(
    userId: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
  ): { flow: FlowGraph } {
    const flow: FlowGraph = {
      id: `flow-${userId.slice(0, 8)}`,
      nodes,
      edges,
      updatedAt: new Date().toISOString(),
    };
    this.db.mutate((s) => ({ ...s, flows: [flow] }));
    return { flow };
  }
}
