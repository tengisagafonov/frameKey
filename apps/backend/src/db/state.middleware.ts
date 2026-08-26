import { Inject, Injectable, Logger, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { jwtVerify } from "jose";
import { AUTH_OPTIONS } from "../auth/auth.options";
import type { AuthOptions } from "../auth/auth.options";
import { DbService } from "./db.service";
import { RequestContext } from "./request-context";

/**
 * Opens the per-user state context: verifies the JWT (the auth guard verifies
 * again afterwards — JWKS is cached, the cost is negligible), makes sure the
 * caller's snapshot is loaded from Supabase, and runs the rest of the request
 * inside the AsyncLocalStorage context DbService reads.
 *
 * No token or an invalid one falls through untouched — the guard returns the
 * 401. A load failure is a 503: falling back to shared state would leak data
 * between users.
 */
@Injectable()
export class StateMiddleware implements NestMiddleware {
  private readonly logger = new Logger(StateMiddleware.name);

  constructor(
    @Inject(AUTH_OPTIONS) private readonly options: AuthOptions,
    private readonly db: DbService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token || !this.db.usersEnabled()) return next();

    let userId: string;
    try {
      const { payload } = await jwtVerify(token, this.options.getKey, {
        issuer: this.options.issuer,
      });
      if (typeof payload.sub !== "string" || payload.sub.length === 0) {
        return next();
      }
      userId = payload.sub;
    } catch {
      return next();
    }

    try {
      await this.db.ensureUser(userId, token);
    } catch (error) {
      this.logger.error(`load state for ${userId}: ${(error as Error).message}`);
      res.status(503).json({ message: "State backend unavailable, try again" });
      return;
    }

    RequestContext.run({ userId, token }, () => next());
  }
}
