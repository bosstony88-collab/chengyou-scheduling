import { describe, it, expect, vi } from "vitest";
import { appRouter } from "./routers";

vi.mock("./_core/sdk", () => ({
  sdk: {
    authenticateRequest: vi.fn(),
  },
}));

describe("BranchSchedule3D Upgrade - API Structure", () => {
  it("timetable.checkConflictDetailed procedure exists", () => {
    const procedures = (appRouter as any)._def.procedures;
    expect(procedures["timetable.checkConflictDetailed"]).toBeDefined();
  });

  it("timetable.updateEntry procedure exists", () => {
    const procedures = (appRouter as any)._def.procedures;
    expect(procedures["timetable.updateEntry"]).toBeDefined();
  });

  it("timetable.createEntry procedure exists", () => {
    const procedures = (appRouter as any)._def.procedures;
    expect(procedures["timetable.createEntry"]).toBeDefined();
  });

  it("timetable.deleteEntry procedure exists", () => {
    const procedures = (appRouter as any)._def.procedures;
    expect(procedures["timetable.deleteEntry"]).toBeDefined();
  });

  it("timetable.branchTimetable procedure exists", () => {
    const procedures = (appRouter as any)._def.procedures;
    expect(procedures["timetable.branchTimetable"]).toBeDefined();
  });
});

describe("PDF Export Route", () => {
  it("handleTimetablePdf function is importable", async () => {
    const { handleTimetablePdf } = await import("./pdfExport");
    expect(typeof handleTimetablePdf).toBe("function");
  });

  it("handleTimetablePdf rejects unauthenticated requests with 401", async () => {
    const { handleTimetablePdf } = await import("./pdfExport");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockRejectedValue(new Error("no session"));
    let statusCode = 0;
    let responseBody: any = null;
    const mockReq = { query: { semester: "115-9", branch: "建國" } } as any;
    const mockRes = {
      status: (code: number) => { statusCode = code; return mockRes; },
      json: (body: any) => { responseBody = body; return mockRes; },
      setHeader: () => mockRes,
      send: () => mockRes,
    } as any;
    await handleTimetablePdf(mockReq, mockRes);
    expect(statusCode).toBe(401);
    expect(responseBody?.error).toBeDefined();
  });

  it("handleTimetablePdf returns error for missing params once authenticated", async () => {
    const { handleTimetablePdf } = await import("./pdfExport");
    const { sdk } = await import("./_core/sdk");
    (sdk.authenticateRequest as any).mockResolvedValue({ id: 1, role: "hr_admin" });
    let statusCode = 0;
    let responseBody: any = null;
    const mockReq = { query: {} } as any;
    const mockRes = {
      status: (code: number) => { statusCode = code; return mockRes; },
      json: (body: any) => { responseBody = body; return mockRes; },
      setHeader: () => mockRes,
      send: () => mockRes,
    } as any;
    await handleTimetablePdf(mockReq, mockRes);
    expect(statusCode).toBe(400);
    expect(responseBody?.error).toContain("Missing");
  });
});
