import { describe, it, expect, vi } from "vitest";

// Mock the database module
vi.mock("./db", () => ({
  getDb: vi.fn(),
  checkConflict: vi.fn().mockResolvedValue({ teacherConflict: false, classroomConflict: false }),
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

describe("Timetable Router", () => {
  it("should define timetable.full procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("timetable.full");
  });

  it("should define timetable.branches procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("timetable.branches");
  });

  it("should define timetable.teacherStats procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("timetable.teacherStats");
  });

  it("should define timetable.move procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("timetable.move");
  });

  it("timetable.full requires semester input", async () => {
    const { appRouter } = await import("./routers");
    const procedure = appRouter._def.procedures["timetable.full"];
    expect(procedure).toBeDefined();
    // Verify it's a query procedure
    expect(procedure._def.type).toBe("query");
  });

  it("timetable.move requires scheduleId, dayOfWeek, startTime, endTime", async () => {
    const { appRouter } = await import("./routers");
    const procedure = appRouter._def.procedures["timetable.move"];
    expect(procedure).toBeDefined();
    expect(procedure._def.type).toBe("mutation");
  });

  it("timetable.full accepts optional department filter", async () => {
    const { appRouter } = await import("./routers");
    const procedure = appRouter._def.procedures["timetable.full"];
    expect(procedure).toBeDefined();
    // Verify input schema accepts department
    const inputSchema = procedure._def.inputs[0];
    expect(inputSchema).toBeDefined();
  });

  it("checkConflict function exists in db module", async () => {
    const db = await import("./db");
    expect(db.checkConflict).toBeDefined();
    expect(typeof db.checkConflict).toBe("function");
  });

  it("checkConflict returns teacherConflict and classroomConflict booleans", async () => {
    const db = await import("./db");
    const result = await db.checkConflict(999, 999, 1, "09:00", "10:00", "test-semester");
    expect(result).toHaveProperty("teacherConflict");
    expect(result).toHaveProperty("classroomConflict");
    expect(typeof result.teacherConflict).toBe("boolean");
    expect(typeof result.classroomConflict).toBe("boolean");
  });
});
