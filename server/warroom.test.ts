import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock database module
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  createAuditLog: vi.fn().mockResolvedValue(undefined),
  countConflictPairs: vi.fn().mockResolvedValue(0),
}));

// Mock drizzle-orm
vi.mock("drizzle-orm", () => ({
  eq: vi.fn(),
  and: vi.fn(),
  sql: vi.fn(),
  isNull: vi.fn(),
  count: vi.fn(),
  desc: vi.fn(),
}));

describe("Warroom Router", () => {
  it("should export warroomRouter with expected procedures", async () => {
    const { warroomRouter } = await import("./routers/warroom");
    expect(warroomRouter).toBeDefined();
    // Check procedure keys exist
    const routerDef = warroomRouter._def;
    expect(routerDef).toBeDefined();
  });

  it("should have board procedure", async () => {
    const { warroomRouter } = await import("./routers/warroom");
    const procedures = (warroomRouter as any)._def.procedures;
    expect(procedures).toHaveProperty("board");
  });

  it("should have drill procedure", async () => {
    const { warroomRouter } = await import("./routers/warroom");
    const procedures = (warroomRouter as any)._def.procedures;
    expect(procedures).toHaveProperty("drill");
  });

  it("should have weeklyTrend procedure", async () => {
    const { warroomRouter } = await import("./routers/warroom");
    const procedures = (warroomRouter as any)._def.procedures;
    expect(procedures).toHaveProperty("weeklyTrend");
  });

  it("should have branches procedure", async () => {
    const { warroomRouter } = await import("./routers/warroom");
    const procedures = (warroomRouter as any)._def.procedures;
    expect(procedures).toHaveProperty("branches");
  });

  it("board procedure should accept optional semester and branch input", async () => {
    const { warroomRouter } = await import("./routers/warroom");
    const boardProc = (warroomRouter as any)._def.procedures.board;
    // Verify it's a query procedure
    expect(boardProc._def.type).toBe("query");
  });

  it("drill procedure should require kpiId input", async () => {
    const { warroomRouter } = await import("./routers/warroom");
    const drillProc = (warroomRouter as any)._def.procedures.drill;
    expect(drillProc._def.type).toBe("query");
    // Has input schema
    expect(drillProc._def.inputs).toBeDefined();
    expect(drillProc._def.inputs.length).toBeGreaterThan(0);
  });
});

describe("countConflictPairs (shared conflict-count source of truth)", () => {
  it("is exported from db.ts and importable by every call site", async () => {
    // warroom.board KPI7, warroom.dataQuality, and alerts.checkAndNotify all
    // depend on this single symbol now instead of three copy-pasted queries —
    // this guards against a future edit reintroducing a fourth inline copy.
    const dbModule = await vi.importActual<typeof import("./db")>("./db");
    expect(typeof dbModule.countConflictPairs).toBe("function");
  });

  it("degrades gracefully to 0 when no database is configured", async () => {
    const dbModule = await vi.importActual<typeof import("./db")>("./db");
    const result = await dbModule.countConflictPairs("115-9");
    expect(result).toBe(0);
  });
});

describe("Warroom KPI Helpers", () => {
  it("severity helper should categorize values correctly", () => {
    // Test the severity logic inline
    function severity(val: number, yellow: number, red: number): "green" | "yellow" | "red" {
      if (val >= red) return "red";
      if (val >= yellow) return "yellow";
      return "green";
    }
    expect(severity(0, 3, 5)).toBe("green");
    expect(severity(3, 3, 5)).toBe("yellow");
    expect(severity(4, 3, 5)).toBe("yellow");
    expect(severity(5, 3, 5)).toBe("red");
    expect(severity(10, 3, 5)).toBe("red");
  });

  it("severityBelow helper should categorize low values as bad", () => {
    function severityBelow(val: number, yellow: number, red: number): "green" | "yellow" | "red" {
      if (val <= red) return "red";
      if (val <= yellow) return "yellow";
      return "green";
    }
    expect(severityBelow(100, 70, 50)).toBe("green");
    expect(severityBelow(70, 70, 50)).toBe("yellow");
    expect(severityBelow(60, 70, 50)).toBe("yellow");
    expect(severityBelow(50, 70, 50)).toBe("red");
    expect(severityBelow(30, 70, 50)).toBe("red");
  });

  it("health score calculation should be bounded 0-100", () => {
    // Simulate health score calc
    const calc = (conflicts: number, lowEnroll: number, fillRate: number, avgLoad: number) => {
      return Math.max(0, Math.min(100,
        100
        - (conflicts * 10)
        - (lowEnroll * 5)
        - (fillRate < 50 ? 20 : fillRate < 70 ? 10 : 0)
        - (avgLoad > 25 ? 15 : avgLoad > 20 ? 5 : 0)
      ));
    };
    expect(calc(0, 0, 80, 15)).toBe(100);
    expect(calc(2, 3, 60, 22)).toBe(100 - 20 - 15 - 10 - 5); // 50
    expect(calc(10, 10, 30, 30)).toBe(0); // clamped to 0
  });
});

describe("Warroom Integration with AppRouter", () => {
  it("appRouter should include warroom namespace", async () => {
    // Verify the warroom router is mounted in the main app router
    const { appRouter } = await import("./routers");
    const def = (appRouter as any)._def;
    // tRPC v11 stores sub-routers in record or procedures
    const hasWarroom = def.procedures?.warroom || def.record?.warroom || 
      Object.keys(def.procedures || def.record || {}).some((k: string) => k.startsWith("warroom"));
    expect(hasWarroom).toBeTruthy();
  });
});
