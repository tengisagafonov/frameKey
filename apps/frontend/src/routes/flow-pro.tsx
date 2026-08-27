import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addEdge,
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useUpdateNodeInternals,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ChevronDown,
  Code2,
  Cpu,
  Film,
  ImageIcon,
  KeyRound,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Save,
  Type,
} from "lucide-react";
import {
  Player,
  type CallbackListener,
  type PlayerRef,
} from "@remotion/player";
import { toast } from "sonner";
import { AppHeader } from "@/components/framekey/app-header";
import { KeysDialog } from "@/components/framekey/keys-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiGet, apiSend } from "@/lib/api";
import { fetchKeys, type KeysStatus } from "@/lib/keys";
import {
  buildCarouselPrompt,
  CARD_FPS,
  CARD_FRAMES,
  CARD_FREEZE_FRAME,
  CARD_HEIGHT,
  CARD_WIDTH,
  CardErrorBoundary,
  compileCarousel,
  extractCode,
  type SlideComponent,
} from "@/lib/remotion-card";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Models                                                              */
/* ------------------------------------------------------------------ */

interface ModelOption {
  id: string;
  label: string;
}

const TEXT_MODELS: ModelOption[] = [
  { id: "anthropic/claude-sonnet-4.5", label: "Claude Sonnet 4.5" },
  { id: "anthropic/claude-haiku-4.5", label: "Claude Haiku 4.5" },
  { id: "openai/gpt-5.1", label: "GPT-5.1" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro" },
];

const IMAGE_MODELS: ModelOption[] = [
  { id: "fal-ai/flux/schnell", label: "FLUX Schnell" },
  { id: "fal-ai/flux/dev", label: "FLUX Dev" },
  { id: "fal-ai/bytedance/seedream/v4/text-to-image", label: "Seedream 4.0" },
  { id: "fal-ai/nano-banana", label: "Nano Banana" },
  { id: "fal-ai/nano-banana/edit", label: "Nano Banana Edit" },
  { id: "fal-ai/flux-pro/kontext", label: "FLUX.1 Kontext Pro" },
];

const VIDEO_MODELS: ModelOption[] = [
  { id: "fal-ai/veo3/fast", label: "Veo 3 Fast" },
  {
    id: "fal-ai/kling-video/v2.5-turbo/pro/image-to-video",
    label: "Kling 2.5 Pro (img→video)",
  },
  {
    id: "fal-ai/minimax/hailuo-02/standard/image-to-video",
    label: "Hailuo 02 (img→video)",
  },
  { id: "fal-ai/wan/v2.2-a14b/text-to-video", label: "Wan 2.2 (text→video)" },
];

interface ParamSpec {
  key: string;
  label: string;
  options: string[];
}

const IMAGE_SIZES = [
  "square_hd",
  "square",
  "portrait_4_3",
  "portrait_16_9",
  "landscape_4_3",
  "landscape_16_9",
];

/** Weavy-style per-model settings, shown in the side panel on selection. */
const MODEL_PARAMS: Record<string, ParamSpec[]> = {
  "fal-ai/veo3/fast": [
    { key: "aspect_ratio", label: "Aspect ratio", options: ["16:9", "9:16", "1:1"] },
    { key: "duration", label: "Duration", options: ["4s", "6s", "8s"] },
    { key: "resolution", label: "Resolution", options: ["720p", "1080p"] },
  ],
  "fal-ai/kling-video/v2.5-turbo/pro/image-to-video": [
    { key: "duration", label: "Duration (s)", options: ["5", "10"] },
  ],
  "fal-ai/minimax/hailuo-02/standard/image-to-video": [
    { key: "duration", label: "Duration (s)", options: ["6", "10"] },
    { key: "resolution", label: "Resolution", options: ["512P", "768P"] },
  ],
  "fal-ai/wan/v2.2-a14b/text-to-video": [
    { key: "aspect_ratio", label: "Aspect ratio", options: ["16:9", "9:16", "1:1"] },
    { key: "resolution", label: "Resolution", options: ["480p", "580p", "720p"] },
  ],
  "fal-ai/flux/schnell": [
    { key: "image_size", label: "Size", options: IMAGE_SIZES },
  ],
  "fal-ai/flux/dev": [
    { key: "image_size", label: "Size", options: IMAGE_SIZES },
  ],
  "fal-ai/bytedance/seedream/v4/text-to-image": [
    { key: "image_size", label: "Size", options: IMAGE_SIZES },
  ],
  "fal-ai/nano-banana": [
    {
      key: "aspect_ratio",
      label: "Aspect ratio",
      options: ["1:1", "16:9", "9:16", "4:5", "3:4"],
    },
  ],
  "fal-ai/flux-pro/kontext": [
    {
      key: "aspect_ratio",
      label: "Aspect ratio",
      options: ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Weavy-style chrome                                                  */
/* ------------------------------------------------------------------ */

/** Card + canvas palette lifted from app.weavy.ai's flow editor. */
const CARD_BG = "#2c2c2c";
const CANVAS_BG = "#161616";

type PortType = "image" | "text" | "video";

const PORT_COLOR: Record<PortType, string> = {
  image: "#6eddb3",
  text: "#f1a0fa",
  video: "#f5b96e",
};

/** targetHandle → the sourceHandle type it accepts. */
const ACCEPTS: Record<string, PortType> = {
  prompt: "text",
  style: "text",
  image: "image",
};

/** Per-slide carousel inputs (`image-0`, `image-1`, …) also take images. */
function acceptsType(targetHandle: string): PortType | undefined {
  return (
    ACCEPTS[targetHandle] ??
    (/^image-\d+$/.test(targetHandle) ? "image" : undefined)
  );
}

function PortHandle({
  side,
  id,
  type,
  label,
}: {
  side: "in" | "out";
  id: string;
  type: PortType;
  label: string;
}) {
  return (
    <div
      className={cn(
        "relative flex h-[22px] items-center px-3 text-[10px] uppercase tracking-wide text-white/35",
        side === "out" && "justify-end",
      )}
    >
      <Handle
        type={side === "in" ? "target" : "source"}
        position={side === "in" ? Position.Left : Position.Right}
        id={id}
        className={cn(
          "!size-[16px] !rounded-full !border-[5px]",
          side === "in" ? "!left-[-8px]" : "!right-[-8px]",
        )}
        style={{ backgroundColor: PORT_COLOR[type], borderColor: CARD_BG }}
      />
      {label}
    </div>
  );
}

function NodeShell({
  icon,
  title,
  chip,
  selected,
  ports,
  children,
  footer,
  className,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  chip?: React.ReactNode;
  selected?: boolean;
  ports?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "w-[260px] rounded-2xl border-2 bg-[#2c2c2c] text-white transition-colors",
        selected ? "border-white/25" : "border-white/[0.04]",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2 px-3 pt-2.5 pb-1.5">
        <span className="grid size-5 shrink-0 place-items-center">{icon}</span>
        <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-white/90">
          {title}
        </span>
        {chip && <span className="shrink-0">{chip}</span>}
      </div>
      {ports && <div className="grid grid-cols-2 pb-0.5">{ports}</div>}
      {children}
      {footer && (
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-2 text-[10.5px] text-white/45">
          {footer}
        </div>
      )}
    </div>
  );
}

/** Weavy-style category button: pick a concrete model, get its node. */
function ModelMenu({
  label,
  icon,
  options,
  onPick,
}: {
  label: string;
  icon: React.ReactNode;
  options: ModelOption[];
  onPick: (model: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] text-white/70 hover:bg-white/[0.07] hover:text-white data-[state=open]:bg-white/[0.07] data-[state=open]:text-white"
        >
          {icon}
          {label}
          <ChevronDown className="size-3 text-white/40" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="min-w-[190px] border-white/[0.08] bg-[#232323] text-white"
      >
        {options.map((m) => (
          <DropdownMenuItem
            key={m.id}
            onSelect={() => onPick(m.id)}
            className="text-[12px] text-white/80 focus:bg-white/[0.08] focus:text-white"
          >
            {m.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function modelLabel(id: string): string {
  return (
    [...TEXT_MODELS, ...IMAGE_MODELS, ...VIDEO_MODELS].find((m) => m.id === id)
      ?.label ?? id
  );
}

/* ------------------------------------------------------------------ */
/* Nodes                                                               */
/* ------------------------------------------------------------------ */

type RunStatus = "idle" | "running" | "done" | "error";

interface PromptNodeData extends Record<string, unknown> {
  text: string;
}

function PromptNode({ id, data, selected }: NodeProps<Node<PromptNodeData>>) {
  const { updateNodeData } = useReactFlow();
  return (
    <NodeShell
      icon={<Type className="size-3.5 text-white/70" aria-hidden />}
      title="Prompt"
      selected={selected}
      ports={
        <div className="col-start-2">
          <PortHandle side="out" id="text" type="text" label="text" />
        </div>
      }
    >
      <div className="px-2 pb-2">
        <textarea
          value={data.text}
          onChange={(e) => updateNodeData(id, { text: e.target.value })}
          rows={6}
          placeholder="Describe what to generate…"
          className="nodrag nowheel w-full resize-none rounded-lg bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-white/80 placeholder:text-white/30 focus:outline-none"
        />
      </div>
    </NodeShell>
  );
}

interface ModelNodeData extends Record<string, unknown> {
  kind: "text" | "image" | "video";
  /** Per-model settings (aspect ratio, duration, …) sent to the run. */
  params?: Record<string, string>;
  model: string;
  status: RunStatus;
  resultText?: string;
  resultUrl?: string;
  error?: string;
}

/** Gathers this node's inputs from its incoming edges. */
function collectInputs(
  id: string,
  nodes: Node[],
  edges: Edge[],
): {
  prompt: string;
  style: string;
  imageUrls: string[];
  slideImages: Array<{ slide: number; urls: string[] }>;
} {
  const incoming = edges.filter((e) => e.target === id);
  const promptParts: string[] = [];
  const styleParts: string[] = [];
  const imageUrls: string[] = [];
  const slideImageMap = new Map<number, string[]>();
  const textFrom = (source: Node): string | undefined => {
    const text =
      (source.data as PromptNodeData).text ??
      (source.data as ModelNodeData).resultText;
    return typeof text === "string" && text.trim() !== "" ? text : undefined;
  };
  for (const e of incoming) {
    const source = nodes.find((n) => n.id === e.source);
    if (!source) continue;
    if (e.targetHandle === "prompt") {
      const text = textFrom(source);
      if (text) promptParts.push(text);
    }
    if (e.targetHandle === "style") {
      const text = textFrom(source);
      if (text) styleParts.push(text);
    }
    if (e.targetHandle === "image") {
      const url = (source.data as ModelNodeData).resultUrl;
      if (typeof url === "string") imageUrls.push(url);
    }
    const slideHandle = /^image-(\d+)$/.exec(e.targetHandle ?? "");
    if (slideHandle) {
      const url = (source.data as ModelNodeData).resultUrl;
      if (typeof url === "string") {
        const slide = Number(slideHandle[1]);
        slideImageMap.set(slide, [...(slideImageMap.get(slide) ?? []), url]);
      }
    }
  }
  return {
    prompt: promptParts.join("\n\n"),
    style: styleParts.join("\n\n"),
    imageUrls,
    slideImages: [...slideImageMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([slide, urls]) => ({ slide, urls })),
  };
}

const RUN_ENDPOINT: Record<ModelNodeData["kind"], string> = {
  text: "/playground/text",
  image: "/playground/image",
  video: "/playground/video",
};

function ModelNode({ id, data, selected }: NodeProps<Node<ModelNodeData>>) {
  const { updateNodeData, getNodes, getEdges } = useReactFlow();
  const isText = data.kind === "text";

  async function run() {
    const { prompt, imageUrls } = collectInputs(id, getNodes(), getEdges());
    if (prompt === "") {
      toast.error("Connect a prompt with some text first");
      return;
    }
    updateNodeData(id, { status: "running", error: undefined });
    try {
      if (isText) {
        const { text } = await apiSend<{ text: string }>(
          "POST",
          "/playground/text",
          { model: data.model, prompt, imageUrls },
        );
        updateNodeData(id, { status: "done", resultText: text });
      } else {
        const { url } = await apiSend<{ url: string }>(
          "POST",
          RUN_ENDPOINT[data.kind],
          { model: data.model, prompt, imageUrls, params: data.params },
        );
        updateNodeData(id, { status: "done", resultUrl: url });
      }
    } catch (error) {
      const message =
        error instanceof Error && error.message !== ""
          ? error.message
          : String(error);
      updateNodeData(id, { status: "error", error: message });
      toast.error(message);
    }
  }

  return (
    <NodeShell
      icon={
        isText ? (
          <Cpu className="size-3.5" style={{ color: PORT_COLOR.text }} aria-hidden />
        ) : data.kind === "video" ? (
          <Film className="size-3.5" style={{ color: PORT_COLOR.video }} aria-hidden />
        ) : (
          <ImageIcon className="size-3.5" style={{ color: PORT_COLOR.image }} aria-hidden />
        )
      }
      title={modelLabel(data.model)}
      chip={
        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-white/40">
          {isText ? "OpenRouter" : "fal"}
        </span>
      }
      selected={selected}
      ports={
        <>
          <div>
            <PortHandle side="in" id="prompt" type="text" label="prompt" />
            <PortHandle side="in" id="image" type="image" label="image" />
          </div>
          <div className="col-start-2">
            {isText ? (
              <PortHandle side="out" id="text" type="text" label="text" />
            ) : data.kind === "video" ? (
              <PortHandle side="out" id="video" type="video" label="video" />
            ) : (
              <PortHandle side="out" id="image" type="image" label="image" />
            )}
          </div>
        </>
      }
      footer={
        <>
          <span className="truncate">
            {data.status === "running" && "generating…"}
            {data.status === "error" && (
              <span className="text-danger">{data.error ?? "failed"}</span>
            )}
            {data.status === "done" && "done"}
            {data.status === "idle" && "ready"}
          </span>
          <button
            type="button"
            onClick={run}
            disabled={data.status === "running"}
            className="nodrag flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-[10.5px] font-medium text-white/75 hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
          >
            {data.status === "running" ? (
              <Loader2 className="size-3 animate-spin" aria-hidden />
            ) : (
              <span aria-hidden>→</span>
            )}
            Run Model
          </button>
        </>
      }
    >
      {data.kind === "image" && data.resultUrl && (
        <div className="mx-2 mb-2 overflow-hidden rounded-lg bg-[#242424]">
          <img
            src={data.resultUrl}
            alt="Result"
            draggable={false}
            className="w-full object-cover"
          />
        </div>
      )}
      {data.kind === "video" && data.resultUrl && (
        <div className="nodrag mx-2 mb-2 overflow-hidden rounded-lg bg-[#242424]">
          <video
            src={data.resultUrl}
            controls
            loop
            muted
            playsInline
            className="w-full"
          />
        </div>
      )}
      {isText && data.resultText && (
        <div className="nodrag nowheel mx-2 mb-2 max-h-44 overflow-y-auto rounded-lg bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed whitespace-pre-wrap text-white/70">
          {data.resultText}
        </div>
      )}
    </NodeShell>
  );
}

/**
 * One slide's preview: plays the entrance once and freezes on a calm frame —
 * before any exit animation a disobedient model might have written — with a
 * replay button for watching the animation again.
 */
function SlidePreview({ Card, slide }: { Card: SlideComponent; slide: number }) {
  const playerRef = useRef<PlayerRef>(null);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrame: CallbackListener<"frameupdate"> = (e) => {
      if (e.detail.frame >= CARD_FREEZE_FRAME) player.pause();
    };
    player.addEventListener("frameupdate", onFrame);
    return () => player.removeEventListener("frameupdate", onFrame);
  }, []);

  return (
    <>
      <Player
        ref={playerRef}
        component={Card}
        inputProps={{ slide }}
        durationInFrames={CARD_FRAMES}
        fps={CARD_FPS}
        compositionWidth={CARD_WIDTH}
        compositionHeight={CARD_HEIGHT}
        style={{ width: "100%", aspectRatio: `${CARD_WIDTH} / ${CARD_HEIGHT}` }}
        autoPlay
        controls={false}
        clickToPlay={false}
      />
      <button
        type="button"
        title="Replay animation"
        onClick={() => {
          playerRef.current?.seekTo(0);
          playerRef.current?.play();
        }}
        className="nodrag absolute bottom-1 left-1.5 grid size-5 place-items-center rounded bg-black/50 text-white/70 opacity-0 transition-opacity hover:text-white group-hover:opacity-100"
      >
        <RefreshCw className="size-3" aria-hidden />
      </button>
    </>
  );
}

interface CarouselNodeData extends Record<string, unknown> {
  model: string;
  status: RunStatus;
  slides: number;
  code?: string;
  error?: string;
  showCode?: boolean;
}

/**
 * The Remotion carousel: an LLM writes one component that renders any slide
 * by index from the connected layout prompt, texts and images; we compile it
 * in the browser and play every slide in its own <Player> inside the node.
 */
function CarouselNode({ id, data, selected }: NodeProps<Node<CarouselNodeData>>) {
  const { updateNodeData, getNodes, getEdges, setEdges } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const slides = Math.min(12, Math.max(1, data.slides ?? 4));

  // The per-slide image handles move when the slide count changes; React Flow
  // must re-measure them or new edges snap to stale positions.
  useEffect(() => {
    updateNodeInternals(id);
  }, [id, slides, updateNodeInternals]);

  /** Clamps the slide count and drops edges into removed image inputs. */
  function setSlides(value: number): void {
    const next = Math.min(12, Math.max(1, value || 4));
    updateNodeData(id, { slides: next });
    setEdges((eds) =>
      eds.filter((e) => {
        if (e.target !== id) return true;
        const m = /^image-(\d+)$/.exec(e.targetHandle ?? "");
        return !m || Number(m[1]) < next;
      }),
    );
  }

  const compiled = useMemo(() => {
    if (!data.code) return null;
    try {
      return compileCarousel(data.code);
    } catch (error) {
      return { compileError: (error as Error).message };
    }
  }, [data.code]);

  async function generate() {
    const { prompt, style, imageUrls, slideImages } = collectInputs(
      id,
      getNodes(),
      getEdges(),
    );
    const allImages = [...slideImages.flatMap((s) => s.urls), ...imageUrls];
    if (prompt === "" && allImages.length === 0) {
      toast.error("Connect some text or an image first");
      return;
    }
    updateNodeData(id, { status: "running", error: undefined });
    try {
      const { text } = await apiSend<{ text: string }>(
        "POST",
        "/playground/text",
        {
          model: data.model,
          prompt: buildCarouselPrompt(
            style,
            prompt,
            { bySlide: slideImages, unassigned: imageUrls },
            slides,
          ),
          imageUrls: allImages,
        },
      );
      updateNodeData(id, { status: "done", code: extractCode(text) });
    } catch (error) {
      const message =
        error instanceof Error && error.message !== ""
          ? error.message
          : String(error);
      updateNodeData(id, { status: "error", error: message });
      toast.error(message);
    }
  }

  return (
    <NodeShell
      icon={
        <LayoutTemplate
          className="size-3.5"
          style={{ color: PORT_COLOR.text }}
          aria-hidden
        />
      }
      title="Carousel"
      chip={
        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-white/40">
          Remotion
        </span>
      }
      selected={selected}
      className="w-[340px]"
      ports={
        <div>
          <PortHandle side="in" id="style" type="text" label="layout" />
          <PortHandle side="in" id="prompt" type="text" label="text" />
          {Array.from({ length: slides }, (_, i) => (
            <PortHandle
              key={i}
              side="in"
              id={`image-${i}`}
              type="image"
              label={`slide ${i + 1}`}
            />
          ))}
        </div>
      }
      footer={
        <>
          <span className="truncate">
            {data.status === "running" && "writing code…"}
            {data.status === "error" && (
              <span className="text-danger">{data.error ?? "failed"}</span>
            )}
            {data.status === "done" && "done"}
            {data.status === "idle" && "ready"}
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <label className="flex items-center gap-1 text-[10.5px] text-white/45">
              slides
              <input
                type="number"
                min={1}
                max={12}
                value={slides}
                onChange={(e) => setSlides(Number(e.target.value))}
                className="nodrag w-[38px] rounded bg-white/[0.06] px-1 py-0.5 text-center text-[10.5px] text-white/80 focus:outline-none"
              />
            </label>
            {data.code && (
              <button
                type="button"
                onClick={() => updateNodeData(id, { showCode: !data.showCode })}
                title="View / edit code"
                className={cn(
                  "nodrag rounded p-1 text-white/60 hover:bg-white/[0.07] hover:text-white",
                  data.showCode && "bg-white/[0.07] text-white",
                )}
              >
                <Code2 className="size-3.5" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={generate}
              disabled={data.status === "running"}
              className="nodrag flex items-center gap-1 rounded px-1.5 py-1 text-[10.5px] font-medium text-white/75 hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
            >
              {data.status === "running" ? (
                <Loader2 className="size-3 animate-spin" aria-hidden />
              ) : (
                <span aria-hidden>→</span>
              )}
              {data.code ? "Regenerate" : "Generate"}
            </button>
          </span>
        </>
      }
    >
      {compiled && "Card" in compiled && (
        <CardErrorBoundary
          key={data.code}
          onError={(message) =>
            updateNodeData(id, { status: "error", error: `render: ${message}` })
          }
          fallback={
            <div className="mx-2 mb-2 rounded-lg bg-[#242424] px-2.5 py-2 text-[10.5px] leading-relaxed text-danger">
              The generated code crashed while rendering — Regenerate, or open{" "}
              {"</>"} and fix it by hand.
            </div>
          }
        >
          <div className="nodrag nowheel mx-2 mb-2 flex gap-2 overflow-x-auto pb-1">
            {Array.from({ length: compiled.count }, (_, i) => (
              <div
                key={i}
                className="group relative w-[150px] shrink-0 overflow-hidden rounded-lg bg-[#242424]"
              >
                <SlidePreview Card={compiled.Card} slide={i} />
                <span className="absolute bottom-1 right-1.5 rounded bg-black/50 px-1 text-[9px] text-white/70">
                  {i + 1}/{compiled.count}
                </span>
              </div>
            ))}
          </div>
        </CardErrorBoundary>
      )}
      {compiled && "compileError" in compiled && (
        <div className="mx-2 mb-2 rounded-lg bg-[#242424] px-2.5 py-2 text-[10.5px] leading-relaxed text-danger">
          {compiled.compileError}
        </div>
      )}
      {!data.code && (
        <div className="mx-2 mb-2 rounded-lg bg-[#242424] px-2.5 py-2 text-[11px] leading-relaxed text-white/45">
          Connect a layout prompt, texts, and an image per slide input, set the
          slide count, then Generate — the model writes one Remotion component
          and every slide renders here.
        </div>
      )}
      {data.showCode && data.code && (
        <textarea
          value={data.code}
          onChange={(e) =>
            updateNodeData(id, {
              code: e.target.value,
              status: "done",
              error: undefined,
            })
          }
          rows={14}
          spellCheck={false}
          className="nodrag nowheel mx-2 mb-2 w-[calc(100%-16px)] resize-none rounded-lg bg-[#1c1c1c] px-2.5 py-2 font-mono text-[10px] leading-relaxed text-white/70 focus:outline-none"
        />
      )}
    </NodeShell>
  );
}

const nodeTypes = {
  prompt: memo(PromptNode),
  model: memo(ModelNode),
  card: memo(CarouselNode),
  carousel: memo(CarouselNode),
};

/* ------------------------------------------------------------------ */
/* Side settings panel                                                 */
/* ------------------------------------------------------------------ */

function PanelSelect({
  value,
  options,
  onChange,
  allowDefault,
}: {
  value: string;
  options: ModelOption[] | string[];
  onChange: (v: string) => void;
  allowDefault?: boolean;
}) {
  const items = options.map((o) =>
    typeof o === "string" ? { id: o, label: o } : o,
  );
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        size="sm"
        className="h-7 w-full border-white/10 bg-white/[0.05] text-[11.5px] text-white shadow-none hover:bg-white/[0.08] data-[placeholder]:text-white/40 [&_svg]:text-white/40"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {allowDefault && <SelectItem value="__default">model default</SelectItem>}
        {items.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] uppercase tracking-wide text-white/35">{label}</p>
      {children}
    </div>
  );
}

/** Weavy-style side panel: settings for the one selected node. */
function NodeSettingsPanel({
  node,
  onData,
}: {
  node: Node;
  onData: (patch: Record<string, unknown>) => void;
}) {
  let title = "Settings";
  let body: React.ReactNode = null;

  if (node.type === "prompt") {
    const data = node.data as PromptNodeData;
    title = "Prompt";
    body = (
      <SettingRow label="Text">
        <textarea
          value={data.text}
          onChange={(e) => onData({ text: e.target.value })}
          rows={10}
          className="w-full resize-none rounded-lg bg-[#1c1c1c] px-2.5 py-2 text-[11.5px] leading-relaxed text-white/80 placeholder:text-white/30 focus:outline-none"
          placeholder="Describe what to generate…"
        />
      </SettingRow>
    );
  } else if (node.type === "model") {
    const data = node.data as ModelNodeData;
    const models =
      data.kind === "text"
        ? TEXT_MODELS
        : data.kind === "video"
          ? VIDEO_MODELS
          : IMAGE_MODELS;
    const specs = MODEL_PARAMS[data.model] ?? [];
    title = modelLabel(data.model);
    body = (
      <>
        <SettingRow label="Model">
          <PanelSelect
            value={data.model}
            options={models}
            onChange={(model) => onData({ model, params: {} })}
          />
        </SettingRow>
        {specs.map((spec) => (
          <SettingRow key={spec.key} label={spec.label}>
            <PanelSelect
              value={data.params?.[spec.key] ?? "__default"}
              options={spec.options}
              allowDefault
              onChange={(v) => {
                const params = { ...data.params };
                if (v === "__default") delete params[spec.key];
                else params[spec.key] = v;
                onData({ params });
              }}
            />
          </SettingRow>
        ))}
        {specs.length === 0 && (
          <p className="text-[10.5px] leading-relaxed text-white/35">
            This model has no extra settings here yet.
          </p>
        )}
      </>
    );
  } else if (node.type === "carousel" || node.type === "card") {
    const data = node.data as CarouselNodeData;
    title = "Carousel";
    body = (
      <>
        <SettingRow label="Slides">
          <input
            type="number"
            min={1}
            max={12}
            value={data.slides ?? 4}
            onChange={(e) =>
              onData({
                slides: Math.min(12, Math.max(1, Number(e.target.value) || 4)),
              })
            }
            className="w-full rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11.5px] text-white focus:outline-none"
          />
        </SettingRow>
        <SettingRow label="Code model">
          <PanelSelect
            value={data.model}
            options={TEXT_MODELS}
            onChange={(model) => onData({ model })}
          />
        </SettingRow>
      </>
    );
  }

  if (!body) return null;
  return (
    <div className="nodrag nowheel w-[240px] max-h-[60vh] space-y-3 overflow-y-auto rounded-xl border border-white/[0.06] bg-[#232323] p-3">
      <p className="truncate text-[12px] font-medium text-white/90">{title}</p>
      {body}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Default graph + persistence                                         */
/* ------------------------------------------------------------------ */

function defaultGraph(): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [
    {
      id: "prompt-1",
      type: "prompt",
      position: { x: 0, y: 160 },
      data: {
        text: "A bright Scandinavian living room with large windows, oak floors and soft afternoon light. Minimalist staging, photorealistic interior photography.",
      },
    },
    {
      id: "model-1",
      type: "model",
      position: { x: 380, y: 0 },
      data: { kind: "image", model: "fal-ai/flux/schnell", status: "idle" },
    },
    {
      id: "model-2",
      type: "model",
      position: { x: 380, y: 260 },
      data: {
        kind: "image",
        model: "fal-ai/bytedance/seedream/v4/text-to-image",
        status: "idle",
      },
    },
    {
      id: "model-3",
      type: "model",
      position: { x: 380, y: 520 },
      data: { kind: "text", model: "anthropic/claude-sonnet-4.5", status: "idle" },
    },
  ];
  const edges: Edge[] = [
    { id: "e1", source: "prompt-1", sourceHandle: "text", target: "model-1", targetHandle: "prompt" },
    { id: "e2", source: "prompt-1", sourceHandle: "text", target: "model-2", targetHandle: "prompt" },
    { id: "e3", source: "prompt-1", sourceHandle: "text", target: "model-3", targetHandle: "prompt" },
  ];
  return { nodes, edges };
}

/**
 * Strips the graph down to what the database stores: no selection state, no
 * in-flight run status ("running" saves as "idle"), no transient errors.
 */
function serializeGraph(
  nodes: Node[],
  edges: Edge[],
): { nodes: unknown[]; edges: unknown[] } {
  return {
    nodes: nodes.map((n) => {
      const data = { ...n.data };
      if (data.status === "running") data.status = "idle";
      delete data.error;
      return { id: n.id, type: n.type, position: n.position, data };
    }),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle,
      target: e.target,
      targetHandle: e.targetHandle,
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function keysSummary(keys: KeysStatus | null): string {
  if (!keys) return "Keys…";
  const one = (s: KeysStatus[keyof KeysStatus]) =>
    s.custom ? `····${s.last4}` : s.defaultAvailable ? "default" : "missing";
  return `OpenRouter ${one(keys.openrouter)} · fal ${one(keys.fal)}`;
}

export default function FlowProPage() {
  return (
    <ReactFlowProvider>
      <FlowProCanvas />
    </ReactFlowProvider>
  );
}

function FlowProCanvas() {
  const { screenToFlowPosition, updateNodeData } = useReactFlow();
  const initial = useMemo(defaultGraph, []);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initial.edges);

  const [keys, setKeys] = useState<KeysStatus | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Exactly one selected node gets the Weavy-style side settings panel.
  const selectedNode = useMemo(() => {
    const selected = nodes.filter((n) => n.selected);
    return selected.length === 1 ? selected[0] : null;
  }, [nodes]);

  // The saved canvas lives in the database; the default graph shows until
  // (and unless) the server returns one.
  useEffect(() => {
    let live = true;
    apiGet<{ flow: { nodes: Node[]; edges: Edge[] } | null }>("/playground/flow")
      .then((res) => {
        if (!live || !res.flow) return;
        setNodes(res.flow.nodes);
        // Graphs saved before per-slide carousel inputs wired every image
        // into one "image" handle; land those on slide 1 so nothing dangles.
        const carousels = new Set(
          res.flow.nodes
            .filter((n) => n.type === "card" || n.type === "carousel")
            .map((n) => n.id),
        );
        setEdges(
          (res.flow.edges ?? []).map((e) =>
            e.targetHandle === "image" && carousels.has(e.target)
              ? { ...e, targetHandle: "image-0" }
              : e,
          ),
        );
      })
      .catch(() => {
        /* signed out or offline — the default canvas still works */
      });
    return () => {
      live = false;
    };
  }, [setNodes, setEdges]);

  const saveFlow = useCallback(async () => {
    setSaving(true);
    try {
      await apiSend("PUT", "/playground/flow", serializeGraph(nodes, edges));
      toast.success("Canvas saved");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  }, [nodes, edges]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  useEffect(() => {
    let live = true;
    fetchKeys()
      .then((k) => live && setKeys(k))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const isValidConnection = useCallback(
    (conn: Connection | Edge) =>
      conn.source !== conn.target &&
      acceptsType(conn.targetHandle ?? "") === conn.sourceHandle,
    [],
  );

  const onConnect = useCallback(
    (conn: Connection) => setEdges((eds) => addEdge(conn, eds)),
    [setEdges],
  );

  /** Drops new nodes at the middle of what the user is looking at. */
  const spawnPosition = useCallback(() => {
    const center = screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    return {
      x: center.x - 130 + Math.random() * 60,
      y: center.y - 100 + Math.random() * 60,
    };
  }, [screenToFlowPosition]);

  const addPrompt = useCallback(() => {
    setNodes((ns) => [
      ...ns,
      {
        id: crypto.randomUUID(),
        type: "prompt",
        position: spawnPosition(),
        data: { text: "" },
      },
    ]);
  }, [setNodes, spawnPosition]);

  const addModel = useCallback(
    (kind: "text" | "image" | "video", model: string) => {
      setNodes((ns) => [
        ...ns,
        {
          id: crypto.randomUUID(),
          type: "model",
          position: spawnPosition(),
          data: { kind, model, status: "idle" },
        },
      ]);
    },
    [setNodes, spawnPosition],
  );

  const addCarousel = useCallback(() => {
    setNodes((ns) => [
      ...ns,
      {
        id: crypto.randomUUID(),
        type: "carousel",
        position: spawnPosition(),
        data: { model: TEXT_MODELS[0].id, status: "idle", slides: 4 },
      },
    ]);
  }, [setNodes, spawnPosition]);

  const reset = useCallback(() => {
    const fresh = defaultGraph();
    setNodes(fresh.nodes);
    setEdges(fresh.edges);
  }, [setNodes, setEdges]);

  const styledEdges = useMemo(() => {
    const runningTargets = new Set(
      nodes
        .filter((n) => (n.data as ModelNodeData).status === "running")
        .map((n) => n.id),
    );
    return edges.map((e) => ({
      ...e,
      animated: runningTargets.has(e.target),
      style: {
        stroke: PORT_COLOR[(e.sourceHandle as PortType) ?? "text"] ?? "#3a3a3a",
        strokeWidth: 1.5,
        strokeOpacity: 0.7,
      },
    }));
  }, [edges, nodes]);

  return (
    <>
      <AppHeader />

      <main className="flex min-h-0 flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1400px] min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="fk-page-title flex items-center gap-2">
                Nodes
                <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-lime">
                  Pro
                </span>
              </h1>
              <p className="mt-1 text-[13px] text-ink-muted">
                A freeform canvas — wire prompts into models and run each node.
                Separate from your projects; runs bill your API keys directly.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button size="sm" onClick={saveFlow} disabled={saving}>
                {saving ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  <Save className="size-3.5" aria-hidden />
                )}
                Save
              </Button>
              <Button variant="outline" size="sm" onClick={reset}>
                <RotateCcw className="size-3.5" aria-hidden />
                Reset canvas
              </Button>
              <Button variant="outline" size="sm" onClick={() => setKeysOpen(true)}>
                <KeyRound className="size-3.5" aria-hidden />
                {keysSummary(keys)}
              </Button>
            </div>
          </div>

          <div
            className={cn(
              "overflow-hidden",
              fullscreen
                ? "fixed inset-0 z-50"
                : "mt-5 min-h-[560px] flex-1 rounded-lg border border-white/10",
            )}
            style={{ backgroundColor: CANVAS_BG }}
          >
            <ReactFlow
              nodes={nodes}
              edges={styledEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              nodeTypes={nodeTypes}
              fitView
              minZoom={0.1}
              maxZoom={8}
              proOptions={{ hideAttribution: true }}
              deleteKeyCode={["Backspace", "Delete"]}
              colorMode="dark"
            >
              <Background
                gap={24}
                size={1.5}
                variant={BackgroundVariant.Dots}
                color="#242424"
              />
              <Controls
                showInteractive={false}
                position="bottom-center"
                orientation="horizontal"
                className="!m-4 overflow-hidden !rounded-xl !border !border-white/[0.06] !shadow-none [&_button]:!border-0 [&_button]:!bg-[#232323] [&_button]:!fill-white/80 [&_button:hover]:!bg-[#303030]"
              />
              <Panel position="top-left">
                <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.06] bg-[#232323] p-1.5">
                  <button
                    type="button"
                    onClick={addPrompt}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] text-white/70 hover:bg-white/[0.07] hover:text-white"
                  >
                    <Type className="size-3.5" aria-hidden />
                    Prompt
                  </button>
                  <ModelMenu
                    label="Image"
                    icon={<ImageIcon className="size-3.5" aria-hidden />}
                    options={IMAGE_MODELS}
                    onPick={(model) => addModel("image", model)}
                  />
                  <ModelMenu
                    label="Video"
                    icon={<Film className="size-3.5" aria-hidden />}
                    options={VIDEO_MODELS}
                    onPick={(model) => addModel("video", model)}
                  />
                  <ModelMenu
                    label="Text"
                    icon={<Cpu className="size-3.5" aria-hidden />}
                    options={TEXT_MODELS}
                    onPick={(model) => addModel("text", model)}
                  />
                  <button
                    type="button"
                    onClick={addCarousel}
                    className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] text-white/70 hover:bg-white/[0.07] hover:text-white"
                  >
                    <LayoutTemplate className="size-3.5" aria-hidden />
                    Carousel
                  </button>
                </div>
              </Panel>
              <Panel position="top-right">
                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-1.5">
                    <div className="rounded-lg border border-white/[0.06] bg-[#232323] px-3 py-2 text-[11px] text-white/50">
                      Drag from a colored port to connect · Delete removes selection
                    </div>
                    <button
                      type="button"
                      onClick={() => setFullscreen((f) => !f)}
                      title={fullscreen ? "Exit full screen (Esc)" : "Full screen"}
                      className="grid size-[34px] place-items-center rounded-lg border border-white/[0.06] bg-[#232323] text-white/70 hover:bg-[#303030] hover:text-white"
                    >
                      {fullscreen ? (
                        <Minimize2 className="size-3.5" aria-hidden />
                      ) : (
                        <Maximize2 className="size-3.5" aria-hidden />
                      )}
                    </button>
                  </div>
                  {selectedNode && (
                    <NodeSettingsPanel
                      node={selectedNode}
                      onData={(patch) => updateNodeData(selectedNode.id, patch)}
                    />
                  )}
                </div>
              </Panel>
            </ReactFlow>
          </div>
        </div>
      </main>

      <KeysDialog
        open={keysOpen}
        onOpenChange={setKeysOpen}
        keys={keys}
        onKeysChange={setKeys}
      />
    </>
  );
}
