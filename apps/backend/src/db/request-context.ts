import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Who the current request is acting as. The state middleware verifies the JWT
 * and opens this context; DbService reads it to pick the caller's snapshot.
 * Code running outside a request (tests, health) sees no context and DbService
 * falls back to its legacy single-file mode.
 */
export interface RequestCtx {
  userId: string;
  token: string;
}

const als = new AsyncLocalStorage<RequestCtx>();

export const RequestContext = {
  run<T>(ctx: RequestCtx, fn: () => T): T {
    return als.run(ctx, fn);
  },
  current(): RequestCtx | undefined {
    return als.getStore();
  },
};
