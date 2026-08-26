import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  Background,
  Controls,
  Handle,
  Panel,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeChange,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Check,
  Image,
  KeyRound,
  Loader2,
  Play,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { computeProgress, OUTPUT_LABELS, type OutputKey } from "@/lib/shared";
import { fetchKeys, saveKeys, type KeysStatus } from "@/lib/keys";
import { useFrameKey } from "@/lib/store";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Graph layout                                                        */
/* ------------------------------------------------------------------ */

type NodeStatus = "off" | "idle" | "running" | "done";

interface OutputNodeData extends Record<string, unknown> {
  label: string;
  status: NodeStatus;
  onToggle: () => void;
  onOpen?: () => void;
}

const COPY_KEYS: OutputKey[] = [
  "main-description",
  "short-description",
  "highlights",
  "portal-listing",
  "email",
];
const SOCIAL_KEYS: OutputKey[] = [
  "social-captions",
  "instagram-carousel",
  "instagram-stories",
  "social-posts",
  "reel-cover",
];

/** Where a finished node's result lives. */
function resultPath(key: OutputKey, projectId: string): string {
  if (key === "enhanced-photos") return `/projects/${projectId}/photos`;
  if (key === "brochure") return `/projects/${projectId}/brochure`;
  if (SOCIAL_KEYS.includes(key)) return `/projects/${projectId}/social`;
  return `/projects/${projectId}/copy`;
}

/* ------------------------------------------------------------------ */
/* Custom nodes                                                        */
/* ------------------------------------------------------------------ */

function OutputNode({ data }: NodeProps<Node<OutputNodeData>>) {
  const { label, status } = data;
  return (
    <button
      type="button"
      onClick={data.onToggle}
      onDoubleClick={data.onOpen}
      className={cn(
        "w-[190px] rounded-lg border bg-surface px-3.5 py-2.5 text-left shadow-card transition-colors",
        status === "off" && "border-dashed border-hairline opacity-55",
        status === "idle" && "border-hairline",
        status === "running" && "border-lime bg-lime/5",
        status === "done" && "border-lime",
      )}
    >
      <Handle type="target" position={Position.Left} className="!bg-ink-muted" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] leading-snug text-ink">{label}</span>
        {status === "running" && (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-ink-muted" aria-hidden />
        )}
        {status === "done" && (
          <Check className="size-3.5 shrink-0 text-ink" aria-hidden />
        )}
      </div>
      <p className="mt-1 text-[11px] text-ink-muted">
        {status === "off" && "Excluded — click to include"}
        {status === "idle" && "Included in the next run"}
        {status === "running" && "Generating…"}
        {status === "done" && "Ready — double-click to open"}
      </p>
      <Handle type="source" position={Position.Right} className="!bg-ink-muted" />
    </button>
  );
}

interface SourceNodeData extends Record<string, unknown> {
  name: string;
  photoCount: number;
}

function SourceNode({ data }: NodeProps<Node<SourceNodeData>>) {
  return (
    <div className="w-[190px] rounded-lg border border-ink/30 bg-ink px-3.5 py-2.5 text-left shadow-card">
      <div className="flex items-center gap-2">
        <Image className="size-3.5 text-lime" aria-hidden />
        <span className="text-[13px] font-medium text-white">{data.name}</span>
      </div>
      <p className="mt-1 text-[11px] text-white/60">
        {data.photoCount} property photo{data.photoCount === 1 ? "" : "s"}
      </p>
      <Handle type="source" position={Position.Right} className="!bg-lime" />
    </div>
  );
}

interface EngineNodeData extends Record<string, unknown> {
  keys: KeysStatus | null;
  onOpen: () => void;
}

function keyLine(status: KeysStatus[keyof KeysStatus] | undefined): string {
  if (!status) return "…";
  if (status.custom) return `your key ····${status.last4}`;
  return status.defaultAvailable ? "app default" : "not configured";
}

function EngineNode({ data }: NodeProps<Node<EngineNodeData>>) {
  return (
    <button
      type="button"
      onClick={data.onOpen}
      className="w-[190px] rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-left shadow-card transition-colors hover:border-ink/30"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="size-3.5 text-ink-muted" aria-hidden />
        <span className="text-[13px] font-medium text-ink">AI engine</span>
        <KeyRound className="ml-auto size-3 text-ink-muted" aria-hidden />
      </div>
      <p className="mt-1 text-[11px] text-ink-muted">
        OpenRouter: {keyLine(data.keys?.openrouter)}
      </p>
      <p className="text-[11px] text-ink-muted">fal: {keyLine(data.keys?.fal)}</p>
      <p className="mt-1 text-[11px] text-ink-muted/70">Click to use your own keys</p>
    </button>
  );
}

const nodeTypes = {
  output: OutputNode,
  source: SourceNode,
  engine: EngineNode,
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function FlowPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const projects = useFrameKey((s) => s.projects);
  const photos = useFrameKey((s) => s.photos);
  const jobs = useFrameKey((s) => s.jobs);
  const credits = useFrameKey((s) => s.credits);
  const hydrated = useFrameKey((s) => s.hydrated);
  const updateProject = useFrameKey((s) => s.updateProject);
  const startGeneration = useFrameKey((s) => s.startGeneration);

  const active = projects.filter((p) => p.status !== "archived");
  const projectId = params.get("project") ?? active[0]?.id;
  const project = projects.find((p) => p.id === projectId);

  // Dragged-node positions override the defaults; the graph itself stays
  // derived from project state.
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [keys, setKeys] = useState<KeysStatus | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [openrouterDraft, setOpenrouterDraft] = useState("");
  const [falDraft, setFalDraft] = useState("");
  const [savingKeys, setSavingKeys] = useState(false);

  useEffect(() => {
    let live = true;
    fetchKeys()
      .then((k) => live && setKeys(k))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const job = jobs.find((j) => j.projectId === projectId && !j.settledAt);
  const running = Boolean(job) || project?.status === "generating";
  const progress = job ? computeProgress(job) : null;

  const statusFor = useCallback(
    (key: OutputKey): NodeStatus => {
      if (!project) return "off";
      if (!project.outputs.includes(key)) return "off";
      if (running) return "running";
      if (project.status === "ready") return "done";
      return "idle";
    },
    [project, running],
  );

  const toggle = useCallback(
    (key: OutputKey) => {
      if (!project || running) return;
      const has = project.outputs.includes(key);
      const outputs = has
        ? project.outputs.filter((o) => o !== key)
        : [...project.outputs, key];
      updateProject(project.id, { outputs, package: "custom" });
    },
    [project, running, updateProject],
  );

  const open = useCallback(
    (key: OutputKey) => {
      if (project && statusFor(key) === "done") {
        navigate(resultPath(key, project.id));
      }
    },
    [navigate, project, statusFor],
  );

  const { nodes, edges } = useMemo(() => {
    const photoCount = photos.filter(
      (p) => p.projectId === projectId && !p.hidden,
    ).length;

    const outputNode = (
      key: OutputKey,
      x: number,
      y: number,
    ): Node<OutputNodeData> => ({
      id: key,
      type: "output",
      position: positions[key] ?? { x, y },
      data: {
        label: OUTPUT_LABELS[key],
        status: statusFor(key),
        onToggle: () => toggle(key),
        onOpen: () => open(key),
      },
    });

    const ns: Node[] = [
      {
        id: "source",
        type: "source",
        position: positions["source"] ?? { x: 0, y: 280 },
        data: { name: project?.name ?? "Property", photoCount },
      } satisfies Node<SourceNodeData>,
      {
        id: "engine",
        type: "engine",
        position: positions["engine"] ?? { x: 0, y: 420 },
        data: { keys, onOpen: () => setKeysOpen(true) },
      } satisfies Node<EngineNodeData>,
      outputNode("enhanced-photos", 300, 60),
      ...COPY_KEYS.map((k, i) => outputNode(k, 300, 200 + i * 105)),
      ...SOCIAL_KEYS.map((k, i) => outputNode(k, 600, 60 + i * 105)),
      outputNode("brochure", 900, 300),
    ];

    const on = (key: OutputKey) => (project?.outputs.includes(key) ?? false);
    const edge = (
      id: string,
      source: string,
      target: string,
      enabled: boolean,
    ): Edge => ({
      id,
      source,
      target,
      animated: enabled && running,
      style: enabled ? undefined : { opacity: 0.25 },
    });

    const es: Edge[] = [
      edge("s-photos", "source", "enhanced-photos", on("enhanced-photos")),
      ...COPY_KEYS.map((k) => edge(`s-${k}`, "source", k, on(k))),
      ...SOCIAL_KEYS.map((k) =>
        edge(`p-${k}`, "enhanced-photos", k, on("enhanced-photos") && on(k)),
      ),
      edge(
        "p-brochure",
        "enhanced-photos",
        "brochure",
        on("enhanced-photos") && on("brochure"),
      ),
      edge(
        "c-brochure",
        "main-description",
        "brochure",
        on("main-description") && on("brochure"),
      ),
    ];
    return { nodes: ns, edges: es };
  }, [photos, projectId, project, keys, running, statusFor, toggle, open, positions]);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setPositions((prev) => {
      let next = prev;
      for (const change of changes) {
        if (change.type === "position" && change.position) {
          if (next === prev) next = { ...prev };
          next[change.id] = change.position;
        }
      }
      return next;
    });
  }, []);

  async function submitKeys() {
    setSavingKeys(true);
    try {
      const next = await saveKeys({
        ...(openrouterDraft.trim() !== "" ? { openrouterKey: openrouterDraft.trim() } : {}),
        ...(falDraft.trim() !== "" ? { falKey: falDraft.trim() } : {}),
      });
      setKeys(next);
      setOpenrouterDraft("");
      setFalDraft("");
      setKeysOpen(false);
      toast.success("API keys saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSavingKeys(false);
    }
  }

  async function clearKey(kind: "openrouterKey" | "falKey") {
    setSavingKeys(true);
    try {
      setKeys(await saveKeys({ [kind]: "" }));
      toast.success("Back to the app default key");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSavingKeys(false);
    }
  }

  return (
    <>
      <AppHeader />

      <main className="flex min-h-0 flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1200px] min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="fk-page-title">Nodes</h1>
              <p className="mt-1 text-[13px] text-ink-muted">
                Click a node to include or exclude it, then run the generation.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Select
                value={projectId}
                onValueChange={(v) => setParams({ project: v })}
              >
                <SelectTrigger className="w-[220px] bg-surface" size="sm">
                  <SelectValue placeholder="Choose a project" />
                </SelectTrigger>
                <SelectContent>
                  {active.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                disabled={!project || running}
                onClick={() => project && startGeneration(project.id)}
              >
                {running ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    {progress?.current
                      ? progress.current.label
                      : "Generating…"}
                  </>
                ) : (
                  <>
                    <Play className="size-4" aria-hidden />
                    Run · 1 credit
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="mt-5 min-h-[560px] flex-1 overflow-hidden rounded-lg border border-hairline bg-sunken/40">
            {!hydrated ? (
              <p className="p-6 text-[14px] text-ink-muted">Loading…</p>
            ) : !project ? (
              <p className="p-6 text-[14px] text-ink-muted">
                No projects yet — create one first.
              </p>
            ) : (
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                nodeTypes={nodeTypes}
                fitView
                proOptions={{ hideAttribution: true }}
                nodesDraggable
                nodesConnectable={false}
                deleteKeyCode={null}
              >
                <Background gap={18} />
                <Controls showInteractive={false} />
                <Panel position="top-right">
                  <div className="rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-[12px] text-ink-muted shadow-card">
                    {credits === null ? "…" : `${credits} credit${credits === 1 ? "" : "s"} left`}
                  </div>
                </Panel>
              </ReactFlow>
            )}
          </div>
        </div>
      </main>

      <Dialog open={keysOpen} onOpenChange={setKeysOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Your API keys</DialogTitle>
            <DialogDescription>
              Generation runs on the app's built-in keys by default. Add your
              own to bill usage to your accounts instead. Keys are stored on
              your FrameKey server and never shown again in full.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[13px]">OpenRouter key (copywriting)</Label>
                {keys?.openrouter.custom && (
                  <button
                    type="button"
                    className="text-[12px] text-ink-muted underline-offset-2 hover:underline"
                    onClick={() => clearKey("openrouterKey")}
                    disabled={savingKeys}
                  >
                    use app default
                  </button>
                )}
              </div>
              <Input
                type="password"
                value={openrouterDraft}
                onChange={(e) => setOpenrouterDraft(e.target.value)}
                placeholder={
                  keys?.openrouter.custom
                    ? `current ····${keys.openrouter.last4} — type to replace`
                    : "sk-or-…"
                }
                className="bg-surface"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[13px]">fal key (photo editing)</Label>
                {keys?.fal.custom && (
                  <button
                    type="button"
                    className="text-[12px] text-ink-muted underline-offset-2 hover:underline"
                    onClick={() => clearKey("falKey")}
                    disabled={savingKeys}
                  >
                    use app default
                  </button>
                )}
              </div>
              <Input
                type="password"
                value={falDraft}
                onChange={(e) => setFalDraft(e.target.value)}
                placeholder={
                  keys?.fal.custom
                    ? `current ····${keys.fal.last4} — type to replace`
                    : "key id:secret"
                }
                className="bg-surface"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setKeysOpen(false)}
              disabled={savingKeys}
            >
              Cancel
            </Button>
            <Button
              onClick={submitKeys}
              disabled={
                savingKeys ||
                (openrouterDraft.trim() === "" && falDraft.trim() === "")
              }
            >
              {savingKeys ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : null}
              Save keys
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
