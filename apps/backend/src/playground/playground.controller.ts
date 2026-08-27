import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import type { AuthUser } from "../auth/auth.options";
import { FlowService, parseFlowEdges, parseFlowNodes } from "./flow.service";
import { PlaygroundService, sanitizeRunParams } from "./playground.service";

/** The caller's JWT, for Storage writes that must run as the user. */
function bearerToken(req: { headers: Record<string, string | undefined> }): string | undefined {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice(7) : undefined;
}

interface RunBody {
  model?: string;
  prompt?: string;
  imageUrls?: string[];
  /** Per-model settings from the node's side panel (aspect ratio, duration…). */
  params?: unknown;
}

function validated(body: RunBody): { model: string; prompt: string; imageUrls: string[] } {
  if (typeof body.model !== "string" || body.model === "") {
    throw new BadRequestException("model is required");
  }
  if (typeof body.prompt !== "string" || body.prompt.trim() === "") {
    throw new BadRequestException("prompt is required");
  }
  const imageUrls = Array.isArray(body.imageUrls)
    ? body.imageUrls.filter((u): u is string => typeof u === "string")
    : [];
  return { model: body.model, prompt: body.prompt, imageUrls };
}

@Controller("playground")
export class PlaygroundController {
  constructor(
    private readonly playground: PlaygroundService,
    private readonly flow: FlowService,
  ) {}

  @Get("flow")
  getFlow() {
    return this.flow.get();
  }

  @Put("flow")
  saveFlow(
    @CurrentUser() user: AuthUser,
    @Body() body: { nodes?: unknown; edges?: unknown },
  ) {
    const nodes = parseFlowNodes(body.nodes);
    const edges = parseFlowEdges(body.edges);
    if (!nodes || !edges) {
      throw new BadRequestException("nodes and edges must be well-formed arrays");
    }
    return this.flow.save(user.userId, nodes, edges);
  }

  @Post("text")
  text(@CurrentUser() user: AuthUser, @Body() body: RunBody) {
    const { model, prompt, imageUrls } = validated(body);
    return this.playground.runText(user.userId, model, prompt, imageUrls);
  }

  @Post("video")
  video(
    @CurrentUser() user: AuthUser,
    @Body() body: RunBody,
    @Req() req: { headers: Record<string, string | undefined> },
  ) {
    const { model, prompt, imageUrls } = validated(body);
    return this.playground.runVideo(
      user.userId,
      model,
      prompt,
      imageUrls,
      bearerToken(req),
      sanitizeRunParams(body.params),
    );
  }

  @Post("image")
  image(
    @CurrentUser() user: AuthUser,
    @Body() body: RunBody,
    @Req() req: { headers: Record<string, string | undefined> },
  ) {
    const { model, prompt, imageUrls } = validated(body);
    return this.playground.runImage(
      user.userId,
      model,
      prompt,
      imageUrls,
      bearerToken(req),
      sanitizeRunParams(body.params),
    );
  }
}
