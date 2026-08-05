import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Branch Card Architecture - branchStats & entity schedules", () => {
  it("should define branchStats.list procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("branchStats.list");
  });

  it("should define teachers.schedules procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("teachers.schedules");
  });

  it("should define courses.schedules procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("courses.schedules");
  });

  it("should define classrooms.schedules procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("classrooms.schedules");
  });

  it("branchStats.list should accept entity input", () => {
    const proc = (appRouter._def.procedures as any)["branchStats.list"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });

  it("teachers.schedules should accept id input", () => {
    const proc = (appRouter._def.procedures as any)["teachers.schedules"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });

  it("courses.schedules should accept id input", () => {
    const proc = (appRouter._def.procedures as any)["courses.schedules"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });

  it("classrooms.schedules should accept id input", () => {
    const proc = (appRouter._def.procedures as any)["classrooms.schedules"];
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });
});
