import { describe, it, expect, vi } from "vitest";

// Mock database module
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

// Mock drizzle-orm
vi.mock("drizzle-orm", () => ({
  eq: vi.fn(),
  and: vi.fn(),
  sql: vi.fn(),
  isNull: vi.fn(),
  count: vi.fn(),
  desc: vi.fn(),
  gte: vi.fn(),
  lte: vi.fn(),
  ne: vi.fn(),
  or: vi.fn(),
  inArray: vi.fn(),
  like: vi.fn(),
  asc: vi.fn(),
  between: vi.fn(),
  notInArray: vi.fn(),
}));

describe("BranchSchedule3D - timetable router extensions", () => {
  it("should have timetable.branchTimetable procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("timetable.branchTimetable");
  });

  it("should have timetable.createEntry procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("timetable.createEntry");
  });

  it("should have timetable.deleteEntry procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("timetable.deleteEntry");
  });

  it("should have timetable.updateEntry procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("timetable.updateEntry");
  });

  it("should have timetable.checkConflictDetailed procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("timetable.checkConflictDetailed");
  });

  it("should have timetable.branches procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("timetable.branches");
  });
});
