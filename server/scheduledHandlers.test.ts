import { describe, it, expect, vi } from "vitest";

// Mock sdk.authenticateRequest
vi.mock("./_core/sdk", () => ({
  sdk: {
    authenticateRequest: vi.fn(),
  },
}));

// Mock notifyOwner
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// Mock getDb
vi.mock("./db", () => ({
  getDb: vi.fn(),
}));

import { dailyDigestHandler } from "./scheduledHandlers";
import { sdk } from "./_core/sdk";
import { notifyOwner } from "./_core/notification";
import { getDb } from "./db";

function mockReq(overrides: any = {}) {
  return { headers: { cookie: "" }, url: "/api/scheduled/dailyDigest", ...overrides } as any;
}

function mockRes() {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
}

describe("dailyDigest scheduled handler", () => {
  it("should reject non-cron requests with 403", async () => {
    (sdk.authenticateRequest as any).mockResolvedValue({ isCron: false });
    const req = mockReq();
    const res = mockRes();
    await dailyDigestHandler(req, res);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "cron-only" });
  });

  it("should return 500 if database is not available", async () => {
    (sdk.authenticateRequest as any).mockResolvedValue({ isCron: true, taskUid: "test-uid" });
    (getDb as any).mockResolvedValue(null);
    const req = mockReq();
    const res = mockRes();
    await dailyDigestHandler(req, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Database not available" });
  });

  it("should generate digest and notify owner on success", async () => {
    (sdk.authenticateRequest as any).mockResolvedValue({ isCron: true, taskUid: "test-uid" });
    
    const mockSelect = vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([{ count: 10 }]),
      }),
    });
    // For students (no where clause)
    const mockSelectNoWhere = vi.fn().mockReturnValue({
      from: vi.fn().mockResolvedValue([{ count: 50 }]),
    });
    
    let callCount = 0;
    const mockDb = {
      select: vi.fn().mockImplementation((arg: any) => {
        callCount++;
        // students query (5th call) has no .where()
        if (callCount === 5) {
          return {
            from: vi.fn().mockResolvedValue([{ count: 50 }]),
          };
        }
        return {
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([{ count: 10 }]),
          }),
        };
      }),
    };
    (getDb as any).mockResolvedValue(mockDb);
    (notifyOwner as any).mockResolvedValue(true);

    const req = mockReq();
    const res = mockRes();
    await dailyDigestHandler(req, res);
    
    expect(res.json).toHaveBeenCalled();
    const result = res.json.mock.calls[0][0];
    expect(result.ok).toBe(true);
    expect(result.digest).toBeDefined();
    expect(result.digest.teachers).toBeDefined();
    expect(notifyOwner).toHaveBeenCalled();
  });
});
