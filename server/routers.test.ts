import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock context helpers
function createMockContext(role: string = "super_admin"): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user",
      email: "admin@test.com",
      name: "Test Admin",
      loginMethod: "manus",
      role: role as any,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("appRouter structure", () => {
  it("has all required router namespaces", () => {
    const routerKeys = Object.keys(appRouter._def.procedures || {});
    // tRPC flattens procedures, check via createCaller
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);
    
    expect(caller.auth).toBeDefined();
    expect(caller.dashboard).toBeDefined();
    expect(caller.teachers).toBeDefined();
    expect(caller.courses).toBeDefined();
    expect(caller.classrooms).toBeDefined();
    expect(caller.schedules).toBeDefined();
    expect(caller.candidates).toBeDefined();
    expect(caller.interviews).toBeDefined();
    expect(caller.parent).toBeDefined();
    expect(caller.audit).toBeDefined();
    expect(caller.confirmations).toBeDefined();
  });

  it("auth.me returns user from context", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toEqual(ctx.user);
  });

  it("auth.me returns null for unauthenticated", async () => {
    const ctx: TrpcContext = {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.me();
    expect(result).toBeNull();
  });
});

describe("adminProcedure RBAC enforcement", () => {
  // Regression test for the RBAC bypass: adminProcedure used to only check
  // `!!ctx.user` (any logged-in user, any role) instead of checking role
  // membership. This must reject non-admin roles and accept admin roles.
  it.each(["teacher", "parent", "user"])(
    "rejects role=%s from an admin-only mutation",
    async role => {
      const ctx = createMockContext(role);
      const caller = appRouter.createCaller(ctx);
      await expect(caller.teachers.delete({ id: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.students.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
      // P2 additions — same gate, tested from day one this time (unlike the
      // original adminProcedure gap, which shipped with zero role-rejection tests).
      await expect(caller.payroll.generateRun({ periodYear: 2026, periodMonth: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.payroll.rates.upsert({ teacherId: 1, ratePerSession: 3000, effectiveFrom: new Date() })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.teacherPortal.contracts.create({ teacherId: 1, contractType: "聘任" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.teacherPortal.certificates.verify({ certificateId: 1, decision: "verified" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  );

  it.each(["super_admin", "hr_admin", "scheduler_admin"])(
    "does not reject role=%s from adminProcedure with FORBIDDEN",
    async role => {
      const ctx = createMockContext(role);
      const caller = appRouter.createCaller(ctx);
      // No live DB in this test env, so the call may still fail — the point is
      // it must fail for a DB/runtime reason, never with the RBAC FORBIDDEN code.
      await caller.teachers.delete({ id: 1 }).catch(err => {
        expect(err.code).not.toBe("FORBIDDEN");
      });
    }
  );

  it("rejects unauthenticated (no user) with UNAUTHORIZED, not FORBIDDEN", async () => {
    const ctx: TrpcContext = {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.teachers.delete({ id: 1 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("teacher self-service ownership (payroll / teacherPortal)", () => {
  // A logged-in account with no linked teachers.userId row (e.g. an admin
  // account, or a user whose teacher record hasn't been linked yet) must be
  // rejected, not silently return someone else's data or crash.
  it.each(["teacher", "super_admin"])(
    "role=%s with no linked teacher record is rejected, not crashed",
    async role => {
      const ctx = createMockContext(role);
      const caller = appRouter.createCaller(ctx);
      await expect(caller.payroll.myTodaySchedule()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.teacherPortal.contracts.myList()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.teacherPortal.certificates.myList()).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  );
});

describe("scheduler-solver", () => {
  it("exports solveSchedule function", async () => {
    const { solveSchedule } = await import("./scheduler-solver");
    expect(typeof solveSchedule).toBe("function");
  });

  it("returns empty result for empty input", async () => {
    const { solveSchedule } = await import("./scheduler-solver");
    const result = solveSchedule([], [], []);
    expect(result.results).toEqual([]);
    expect(result.unscheduled).toEqual([]);
  });

  it("schedules a single course without conflicts", async () => {
    const { solveSchedule } = await import("./scheduler-solver");
    const result = solveSchedule(
      [{ courseId: 1, teacherId: 1, duration: 90, requiredCapacity: 30 }],
      [{ id: 1, name: "A101", capacity: 40 }],
      []
    );
    expect(result.results.length).toBe(1);
    expect(result.unscheduled.length).toBe(0);
    expect(result.results[0].classroomId).toBe(1);
    expect(result.results[0].dayOfWeek).toBeGreaterThanOrEqual(1);
    expect(result.results[0].dayOfWeek).toBeLessThanOrEqual(6);
  });

  it("detects teacher conflict", async () => {
    const { solveSchedule } = await import("./scheduler-solver");
    const result = solveSchedule(
      [
        { courseId: 1, teacherId: 1, duration: 90, requiredCapacity: 30 },
        { courseId: 2, teacherId: 1, duration: 90, requiredCapacity: 30 },
        { courseId: 3, teacherId: 1, duration: 90, requiredCapacity: 30 },
        { courseId: 4, teacherId: 1, duration: 90, requiredCapacity: 30 },
        { courseId: 5, teacherId: 1, duration: 90, requiredCapacity: 30 },
        { courseId: 6, teacherId: 1, duration: 90, requiredCapacity: 30 },
      ],
      [{ id: 1, name: "A101", capacity: 40 }],
      []
    );
    // All same teacher, limited slots - should schedule as many as possible
    expect(result.results.length + result.unscheduled.length).toBe(6);
  });

  it("respects classroom capacity as soft constraint with fallback", async () => {
    const { solveSchedule } = await import("./scheduler-solver");
    const result = solveSchedule(
      [{ courseId: 1, teacherId: 1, duration: 90, requiredCapacity: 50 }],
      [{ id: 1, name: "Small", capacity: 20 }],
      []
    );
    // Capacity is soft constraint - solver falls back to any classroom
    expect(result.results.length).toBe(1);
    expect(result.results[0].classroomId).toBe(1);
  });
});
