// The few service-worker types the worker needs. TypeScript's "dom" library (which the rest of the project uses)
// does not declare `FetchEvent` and friends, and the "webworker" library clashes with it, so they are written out here.
// The worker itself is compiled by esbuild (build.ts), which does not type-check; `npm run typecheck` does.

export interface ExtendableEventLike extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

export interface FetchEventLike extends ExtendableEventLike {
  readonly request: Request;
  respondWith(response: Response | Promise<Response>): void;
}

export interface MessageEventLike extends ExtendableEventLike {
  readonly data: unknown;
}

export interface WorkerScope {
  readonly location: Location;
  readonly navigator: { readonly languages?: readonly string[] };
  /** Chrome and Safari 18+; absent elsewhere. Cannot read HttpOnly cookies. */
  readonly cookieStore?: { get(name: string): Promise<{ value: string } | null> };
  readonly clients: {
    claim(): Promise<void>;
    matchAll(options?: { type?: "window"; includeUncontrolled?: boolean }): Promise<{ postMessage(message: unknown): void }[]>;
  };
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", listener: (event: ExtendableEventLike) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchEventLike) => void): void;
  addEventListener(type: "message", listener: (event: MessageEventLike) => void): void;
}
