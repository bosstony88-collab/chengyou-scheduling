/**
 * server/_core/cronAuth.test.ts equivalent — kept flat under server/ to match
 * this repo's existing test file layout (payroll.test.ts, llm.test.ts, etc.)
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("./_core/sdk", () => ({
  sdk: { authenticateRequest: vi.fn() },
}));

const ORIGINAL_SECRET = process.env.CRON_SECRET;

function mockReq(headers: Record<string, string> = {}) {
  return { headers } as any;
}

describe("authorizeCronRequest", () => {
  beforeEach(() => {
    delete process.env.CRON_SECRET;
    vi.resetModules();
  });

  afterEach(() => {
    if (ORIGINAL_SECRET !== undefined) process.env.CRON_SECRET = ORIGINAL_SECRET;
    vi.resetModules();
  });

  it("authorizes via matching shared secret without needing a Manus session at all", async () => {
    process.env.CRON_SECRET = "s3cr3t";
    const { authorizeCronRequest } = await import("./_core/cronAuth");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockRejectedValue(new Error("no session"));
    const result = await authorizeCronRequest(mockReq({ "x-cron-secret": "s3cr3t" }));
    expect(result).toBe(true);
    expect(sdk.authenticateRequest).not.toHaveBeenCalled();
  });

  it("rejects a wrong secret and falls through to the Manus session check", async () => {
    process.env.CRON_SECRET = "s3cr3t";
    const { authorizeCronRequest } = await import("./_core/cronAuth");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockResolvedValue({ isCron: false });
    const result = await authorizeCronRequest(mockReq({ "x-cron-secret": "wrong" }));
    expect(result).toBe(false);
    expect(sdk.authenticateRequest).toHaveBeenCalled();
  });

  it("falls through to the Manus session check entirely when no secret is configured", async () => {
    const { authorizeCronRequest } = await import("./_core/cronAuth");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockResolvedValue({ isCron: true, taskUid: "t1" });
    const result = await authorizeCronRequest(mockReq());
    expect(result).toBe(true);
  });

  it("rejects a Manus session missing isCron or taskUid", async () => {
    const { authorizeCronRequest } = await import("./_core/cronAuth");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockResolvedValue({ isCron: true, taskUid: undefined });
    expect(await authorizeCronRequest(mockReq())).toBe(false);
  });

  it("rejects when sdk.authenticateRequest throws (no/invalid session cookie)", async () => {
    const { authorizeCronRequest } = await import("./_core/cronAuth");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockRejectedValue(new Error("invalid cookie"));
    expect(await authorizeCronRequest(mockReq())).toBe(false);
  });

  it("does not throw on a length mismatch between provided and expected secret", async () => {
    process.env.CRON_SECRET = "a-long-secret-value";
    const { authorizeCronRequest } = await import("./_core/cronAuth");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockResolvedValue({ isCron: false });
    const result = await authorizeCronRequest(mockReq({ "x-cron-secret": "short" }));
    expect(result).toBe(false);
  });
});
