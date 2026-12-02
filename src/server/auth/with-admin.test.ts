import type { NextRequest } from "next/server";
import { describe, expect, test, vi } from "vitest";
import type { AdminCheck } from "./check";
import { createWithAdmin } from "./with-admin";

const request = {} as NextRequest;

function setup(check: AdminCheck) {
  const handler = vi.fn(async () => new Response("secret", { status: 200 }));
  const route = createWithAdmin(async () => check)(handler);
  return { handler, route };
}

describe("withAdmin", () => {
  test("no session -> 401 and the handler never runs", async () => {
    const { handler, route } = setup({ status: "unauthenticated" });
    const response = await route(request, undefined);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthenticated" });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(handler).not.toHaveBeenCalled();
  });

  test("signed in but not allowlisted -> 403 and the handler never runs", async () => {
    const { handler, route } = setup({ status: "forbidden" });
    const response = await route(request, undefined);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "forbidden" });
    expect(handler).not.toHaveBeenCalled();
  });

  test("admin -> handler runs with the admin and the route context", async () => {
    const admin = { email: "admin@example.com", name: "Ada" };
    const { handler, route } = setup({ status: "ok", admin });
    const response = await route(request, { params: Promise.resolve({ id: "p1" }) });
    expect(response.status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(1);
    const [, context] = handler.mock.calls[0] as unknown as [unknown, { admin: unknown; params: unknown }];
    expect(context.admin).toEqual(admin);
    expect(context.params).toBeDefined();
  });
});
