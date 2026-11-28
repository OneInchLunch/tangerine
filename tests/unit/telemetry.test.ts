import assert from "node:assert/strict";
import test from "node:test";
import type { GatewaySession } from "../../src/api/gateway";
import type { User } from "../../src/api/types";
import {
  canManageTelemetry,
  deleteTelemetryData,
  fetchTelemetryStatus,
  setTelemetryConsent,
  telemetryErrorMessage,
} from "../../src/lib/telemetry";

function mockFetch(handler: (url: string, init: RequestInit) => Response): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return handler(url, init ?? {});
  }) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

test("canManageTelemetry requires staff or a gateway maintainer", () => {
  const staff: User = {
    prn: "prn:core.user:1",
    pulp_href: "/pulp/api/v3/users/1/",
    username: "staff",
    is_staff: true,
    is_superuser: false,
  } as User;
  const superuser = { ...staff, is_superuser: true } as User;
  assert.equal(canManageTelemetry(staff, null), true);
  assert.equal(canManageTelemetry(superuser, null), true);
  assert.equal(canManageTelemetry(null, null), false);

  const session = {
    capabilities: { isSuperuser: false, isStaff: true, manageSso: true },
  } as GatewaySession;
  assert.equal(canManageTelemetry(null, session), true);
});

test("fetchTelemetryStatus uses the same-origin telemetry path", async () => {
  let seen = "";
  const restore = mockFetch((url, init) => {
    seen = url;
    assert.equal(init.credentials, "same-origin");
    assert.equal(init.cache, "no-store");
    return new Response(JSON.stringify({ consent: "unknown" }), {
      headers: { "content-type": "application/json" },
    });
  });
  try {
    const status = await fetchTelemetryStatus();
    assert.equal(status.consent, "unknown");
    assert.equal(seen, "/telemetry/status");
  } finally {
    restore();
  }
});

test("consent writes carry the telemetry header and JSON body", async () => {
  let headers: Headers | undefined;
  let body: BodyInit | null | undefined;
  const restore = mockFetch((url, init) => {
    assert.equal(url, "/telemetry/consent");
    assert.equal(init.method, "POST");
    headers = new Headers(init.headers);
    body = init.body;
    return new Response(JSON.stringify({ consent: "granted" }), {
      headers: { "content-type": "application/json" },
    });
  });
  try {
    await setTelemetryConsent(true, "2026-11-23-v1");
    assert.equal(headers?.get("X-Tangerine-Telemetry"), "1");
    assert.equal(headers?.get("Content-Type"), "application/json");
    assert.deepEqual(JSON.parse(String(body)), {
      granted: true,
      version: "2026-11-23-v1",
    });
  } finally {
    restore();
  }
});

test("deleteTelemetryData accepts an empty 204 response", async () => {
  const restore = mockFetch((url, init) => {
    assert.equal(url, "/telemetry/data");
    assert.equal(init.method, "DELETE");
    assert.equal(new Headers(init.headers).get("X-Tangerine-Telemetry"), "1");
    return new Response(null, { status: 204 });
  });
  try {
    await deleteTelemetryData();
  } finally {
    restore();
  }
});

test("telemetryErrorMessage uses the server detail", async () => {
  const restore = mockFetch(
    () =>
      new Response(JSON.stringify({ detail: "administrator access required" }), {
        status: 403,
        headers: { "content-type": "application/json" },
      }),
  );
  try {
    await assert.rejects(fetchTelemetryStatus, (error: unknown) => {
      assert.equal(telemetryErrorMessage(error), "administrator access required");
      return true;
    });
  } finally {
    restore();
  }
});
