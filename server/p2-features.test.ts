import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("P2 Features - Students Module", () => {
  it("should define students.list procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("students.list");
  });

  it("should define students.create procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("students.create");
  });

  it("should define students.update procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("students.update");
  });

  it("should define students.delete procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("students.delete");
  });

  it("should define students.ratio procedure for teacher-student ratio", () => {
    expect(appRouter._def.procedures).toHaveProperty("students.ratio");
  });
});

describe("P2 Features - AI Schedule Pre-Check", () => {
  it("should define preCheck.run procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("schedulePreCheck.run");
  });
});

describe("P2 Features - CSV Export", () => {
  it("should define export.csv procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("export.schedulesCsv");
  });
});

describe("P1 Features - Dashboard Aggregation", () => {
  it("should define dashboard.monthlyTrend procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("dashboard.monthlyTrend");
  });

  it("should define dashboard.branchComparison procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("dashboard.branchComparison");
  });

  it("should define dashboard.recruitmentFunnel procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("dashboard.recruitmentFunnel");
  });
});

describe("P0 Features - CRUD Operations", () => {
  it("should define schedules.update procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("schedules.update");
  });

  it("should define schedules.delete procedure (soft delete)", () => {
    expect(appRouter._def.procedures).toHaveProperty("schedules.delete");
  });

  it("should define teachers.update procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("teachers.update");
  });

  it("should define teachers.delete procedure (soft delete)", () => {
    expect(appRouter._def.procedures).toHaveProperty("teachers.delete");
  });

  it("should define courses.update procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("courses.update");
  });

  it("should define courses.delete procedure (soft delete)", () => {
    expect(appRouter._def.procedures).toHaveProperty("courses.delete");
  });

  it("should define classrooms.update procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("classrooms.update");
  });

  it("should define classrooms.delete procedure (soft delete)", () => {
    expect(appRouter._def.procedures).toHaveProperty("classrooms.delete");
  });

  it("should define semesters.list procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("semesters.list");
  });

  it("should define dataHealth procedure", () => {
    expect(appRouter._def.procedures).toHaveProperty("teachers.dataHealth");
  });
});
