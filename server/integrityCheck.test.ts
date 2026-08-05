/**
 * 完備性體檢單元測試（vitest）
 * 放置位置：server/integrityCheck.test.ts
 */
import { describe, it, expect } from "vitest";
import { computeIntegrity, type IntegrityRow } from "./integrityCheck";
import { validateTimeFields } from "../shared/scheduleValidation";

const base: IntegrityRow = {
  id: 0, courseId: 1, teacherId: 1, classroomId: 1, dayOfWeek: 1,
  startTime: "09:00", endTime: "11:00", courseName: "課", teacherName: "師", classroomName: "室",
};

describe("scheduleValidation.validateTimeFields", () => {
  it("接受零填充 HH:mm", () => expect(validateTimeFields("09:00", "11:00")).toEqual([]));
  it("擋非零填充 9:00", () => expect(validateTimeFields("9:00", "11:00").length).toBeGreaterThan(0));
  it("擋起訖顛倒", () => expect(validateTimeFields("18:00", "17:00").length).toBeGreaterThan(0));
});

describe("computeIntegrity", () => {
  it("乾淨資料 → clean=true", () => {
    const rows = [{ ...base, id: 1 }, { ...base, id: 2, teacherId: 2, classroomId: 2, dayOfWeek: 2 }];
    const r = computeIntegrity(rows);
    expect(r.clean).toBe(true);
    expect(r.summary.hardTotal).toBe(0);
  });

  it("抓教師衝突", () => {
    const rows = [
      { ...base, id: 1, teacherId: 1, startTime: "09:00", endTime: "11:00" },
      { ...base, id: 2, teacherId: 1, classroomId: 9, startTime: "10:00", endTime: "12:00" },
    ];
    const r = computeIntegrity(rows);
    expect(r.summary.teacherConflicts).toBeGreaterThan(0);
    expect(r.clean).toBe(false);
  });

  it("抓教室衝突", () => {
    const rows = [
      { ...base, id: 1, teacherId: 1, classroomId: 5, startTime: "09:00", endTime: "11:00" },
      { ...base, id: 2, teacherId: 2, classroomId: 5, startTime: "10:30", endTime: "11:30" },
    ];
    const r = computeIntegrity(rows);
    expect(r.summary.classroomConflicts).toBeGreaterThan(0);
  });

  it("抓非零填充時間（避免衝突偵測靜默失效）", () => {
    const rows = [{ ...base, id: 1, startTime: "9:00", endTime: "11:00" }];
    const r = computeIntegrity(rows);
    expect(r.summary.invalidTime).toBe(1);
    expect(r.clean).toBe(false);
  });

  it("容量超載為軟性、不影響 clean", () => {
    const rows = [{ ...base, id: 1, enrolledCount: 30, classroomCapacity: 20 }];
    const r = computeIntegrity(rows);
    expect(r.summary.capacityWarnings).toBe(1);
    expect(r.clean).toBe(true); // 軟性不擋
  });
});
