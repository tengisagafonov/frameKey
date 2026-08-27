import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DbService } from "../db/db.service";
import { FlowService, parseFlowEdges, parseFlowNodes } from "./flow.service";

describe("parseFlowNodes", () => {
  it("keeps only the persisted node fields", () => {
    expect(
      parseFlowNodes([
        {
          id: "n1",
          type: "prompt",
          position: { x: 1, y: 2 },
          data: { text: "hi" },
          selected: true,
        },
      ]),
    ).toEqual([
      { id: "n1", type: "prompt", position: { x: 1, y: 2 }, data: { text: "hi" } },
    ]);
  });

  it("rejects malformed nodes", () => {
    expect(parseFlowNodes("nope")).toBeNull();
    expect(parseFlowNodes([{ id: "n1" }])).toBeNull();
    expect(
      parseFlowNodes([{ id: "n1", type: "prompt", position: { x: "a", y: 0 }, data: {} }]),
    ).toBeNull();
  });
});

describe("parseFlowEdges", () => {
  it("keeps only the persisted edge fields", () => {
    expect(
      parseFlowEdges([
        {
          id: "e1",
          source: "a",
          sourceHandle: "text",
          target: "b",
          targetHandle: "prompt",
          animated: true,
        },
      ]),
    ).toEqual([
      { id: "e1", source: "a", sourceHandle: "text", target: "b", targetHandle: "prompt" },
    ]);
  });

  it("rejects malformed edges", () => {
    expect(parseFlowEdges({})).toBeNull();
    expect(parseFlowEdges([{ id: "e1", source: "a" }])).toBeNull();
  });
});

describe("FlowService", () => {
  const dirs: string[] = [];

  async function makeDb(): Promise<DbService> {
    const dir = mkdtempSync(join(tmpdir(), "framekey-flow-"));
    dirs.push(dir);
    const db = new DbService(dir);
    await db.init();
    return db;
  }

  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("returns null before anything is saved", async () => {
    const service = new FlowService(await makeDb());
    expect(service.get()).toEqual({ flow: null });
  });

  it("saves the graph and returns it on the next read", async () => {
    const service = new FlowService(await makeDb());
    const nodes = [
      { id: "n1", type: "prompt", position: { x: 0, y: 0 }, data: { text: "hi" } },
    ];
    const edges = [
      { id: "e1", source: "n1", sourceHandle: "text", target: "n2", targetHandle: "prompt" },
    ];

    const { flow } = service.save("user-12345678", nodes, edges);
    expect(flow.id).toBe("flow-user-123");
    expect(service.get().flow).toEqual(flow);
  });

  it("overwrites the previous save instead of accumulating graphs", async () => {
    const db = await makeDb();
    const service = new FlowService(db);
    service.save("user-12345678", [], []);
    service.save("user-12345678", [
      { id: "n1", type: "card", position: { x: 5, y: 5 }, data: {} },
    ], []);

    expect(db.state.flows).toHaveLength(1);
    expect(service.get().flow?.nodes).toHaveLength(1);
  });
});
