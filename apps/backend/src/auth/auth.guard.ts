import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { jwtVerify } from "jose";
import { AUTH_OPTIONS } from "./auth.options";
import type { AuthOptions, AuthUser } from "./auth.options";

type AuthedRequest = {
  headers: Record<string, string | undefined>;
  user?: AuthUser;
};

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(@Inject(AUTH_OPTIONS) private readonly options: AuthOptions) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException();

    try {
      const { payload } = await jwtVerify(token, this.options.getKey, {
        issuer: this.options.issuer,
      });
      if (typeof payload.sub !== "string" || payload.sub.length === 0) {
        throw new UnauthorizedException();
      }
      request.user = {
        userId: payload.sub,
        email: typeof payload.email === "string" ? payload.email : undefined,
      };
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
