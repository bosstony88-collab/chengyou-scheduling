import { and, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  classrooms,
  courses,
  payrollLineItems,
  payrollRuns,
  schedules,
  teacherClockRecords,
  teacherRates,
  teachers,
} from "../drizzle/schema";

// ─────────────────────────────────────────────────────────────
// Pure calculation logic — no DB access, directly unit-testable.
// Mirrors the separation already established by integrityCheck.ts.
// ─────────────────────────────────────────────────────────────

export interface RateWindow {
  courseId: number | null;
  ratePerSession: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

/**
 * 選出某老師在某課程、某天適用的費率：課程專屬費率優先於老師的預設費率
 * （courseId 為 null 的那筆）。回傳 null 代表這個老師這一天完全沒有生效中的費率。
 */
export function pickApplicableRate(rates: RateWindow[], courseId: number, onDate: Date): number | null {
  const applicable = rates.filter(
    r => r.effectiveFrom <= onDate && (r.effectiveTo === null || r.effectiveTo >= onDate)
  );
  const courseSpecific = applicable.find(r => r.courseId === courseId);
  if (courseSpecific) return courseSpecific.ratePerSession;
  const fallback = applicable.find(r => r.courseId === null);
  return fallback ? fallback.ratePerSession : null;
}

const EARTH_RADIUS_M = 6371000;

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** 打卡時間是否落在排定課程的容許窗口內（含前後緩衝分鐘數） */
export function isWithinClockWindow(
  scheduledStartHHmm: string,
  scheduledEndHHmm: string,
  clockAt: Date,
  classDate: Date,
  graceMinutes = 15
): boolean {
  const [sh, sm] = scheduledStartHHmm.split(":").map(Number);
  const [eh, em] = scheduledEndHHmm.split(":").map(Number);
  const windowStart = new Date(classDate);
  windowStart.setHours(sh, sm - graceMinutes, 0, 0);
  const windowEnd = new Date(classDate);
  windowEnd.setHours(eh, em + graceMinutes, 0, 0);
  return clockAt >= windowStart && clockAt <= windowEnd;
}

export interface ClockEvidence {
  lat: number | null;
  lng: number | null;
  deviceId: string | null;
}
export interface ClassroomLocation {
  latitude: number | null;
  longitude: number | null;
}

export const GEOFENCE_RADIUS_M = 200;

export type ClockAnomaly = "geofence_fail" | "new_device" | "out_of_window";

/**
 * 判斷這筆打卡要不要被標記為異常。回傳 null = 乾淨、可直接自動結算；
 * 否則回傳原因碼，該筆打卡狀態會停在 flagged，等分校主任覆核才會計入結算。
 *
 * 地理圍籬只在教室有登記座標時才檢查（沒登記座標=不強制，只記錄位置供稽核）。
 * 新裝置只在「這個老師過去有打卡歷史、但這支裝置從沒出現過」時才標記——
 * 老師第一次打卡（歷史是空的）不算新裝置，否則每個人第一次都會被擋。
 */
export function detectClockAnomaly(opts: {
  evidence: ClockEvidence;
  classroom: ClassroomLocation;
  knownDeviceIds: string[];
  withinWindow: boolean;
}): ClockAnomaly | null {
  if (!opts.withinWindow) return "out_of_window";
  if (
    opts.classroom.latitude != null &&
    opts.classroom.longitude != null &&
    opts.evidence.lat != null &&
    opts.evidence.lng != null
  ) {
    const dist = haversineMeters(opts.classroom.latitude, opts.classroom.longitude, opts.evidence.lat, opts.evidence.lng);
    if (dist > GEOFENCE_RADIUS_M) return "geofence_fail";
  }
  if (opts.evidence.deviceId && opts.knownDeviceIds.length > 0 && !opts.knownDeviceIds.includes(opts.evidence.deviceId)) {
    return "new_device";
  }
  return null;
}

// ─────────────────────────────────────────────────────────────
// DB-touching functions
// ─────────────────────────────────────────────────────────────

/** 一天的起點（本地時區午夜），用來把打卡時間正規化成 classDate */
export function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

export async function getTeacherRateWindows(teacherId: number): Promise<RateWindow[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(teacherRates).where(eq(teacherRates.teacherId, teacherId));
  return rows.map(r => ({
    courseId: r.courseId,
    ratePerSession: r.ratePerSession,
    effectiveFrom: r.effectiveFrom,
    effectiveTo: r.effectiveTo,
  }));
}

export async function getKnownDeviceIds(teacherId: number): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({ deviceId: teacherClockRecords.clockInDeviceId })
    .from(teacherClockRecords)
    .where(and(eq(teacherClockRecords.teacherId, teacherId), sql`${teacherClockRecords.status} != 'rejected'`));
  return Array.from(new Set(rows.map(r => r.deviceId).filter((d): d is string => !!d)));
}

/** 老師手機端「今日課程」列表：今天星期幾對應到的排定課，附上今天是否已打卡 */
export async function getTodaysSchedulesForTeacher(teacherId: number, dayOfWeek: number, semester: string, classDate: Date) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      scheduleId: schedules.id,
      startTime: schedules.startTime,
      endTime: schedules.endTime,
      courseId: schedules.courseId,
      courseName: courses.name,
      classroomId: schedules.classroomId,
      classroomName: classrooms.name,
      classroomLat: classrooms.latitude,
      classroomLng: classrooms.longitude,
      clockRecordId: teacherClockRecords.id,
      clockInAt: teacherClockRecords.clockInAt,
      clockOutAt: teacherClockRecords.clockOutAt,
      clockStatus: teacherClockRecords.status,
      flagReason: teacherClockRecords.flagReason,
    })
    .from(schedules)
    .innerJoin(courses, eq(schedules.courseId, courses.id))
    .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
    .leftJoin(
      teacherClockRecords,
      and(eq(teacherClockRecords.scheduleId, schedules.id), eq(teacherClockRecords.classDate, classDate))
    )
    .where(
      and(
        eq(schedules.teacherId, teacherId),
        eq(schedules.dayOfWeek, dayOfWeek),
        eq(schedules.semester, semester),
        isNull(schedules.deletedAt),
        sql`${schedules.status} != 'cancelled'`
      )
    );
  return rows;
}

export class ClockInError extends Error {}

/**
 * 老師打卡簽到。乾淨的打卡（沒有任何異常標記）直接 status=verified，
 * 立即計入結算——這就是「打卡完成即自動結算」；有異常標記的停在 flagged，
 * 等分校主任覆核決定 verified 或 rejected，覆核歷程見 verifiedBy/verifiedAt。
 */
export async function clockIn(input: {
  teacherId: number;
  scheduleId: number;
  classDate: Date;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  deviceId: string | null;
}) {
  const db = await getDb();
  if (!db) throw new ClockInError("資料庫無法連線");

  const [schedule] = await db.select().from(schedules).where(eq(schedules.id, input.scheduleId));
  if (!schedule) throw new ClockInError("排課不存在");
  if (schedule.teacherId !== input.teacherId) throw new ClockInError("這堂課不是你的排課");

  const existing = await db
    .select()
    .from(teacherClockRecords)
    .where(and(eq(teacherClockRecords.scheduleId, input.scheduleId), eq(teacherClockRecords.classDate, input.classDate)));
  if (existing.length > 0) throw new ClockInError("今天這堂課已經打過卡了");

  const [classroom] = await db.select().from(classrooms).where(eq(classrooms.id, schedule.classroomId));
  const knownDeviceIds = await getKnownDeviceIds(input.teacherId);
  const now = new Date();
  const withinWindow = isWithinClockWindow(schedule.startTime, schedule.endTime, now, input.classDate);
  const anomaly = detectClockAnomaly({
    evidence: { lat: input.lat, lng: input.lng, deviceId: input.deviceId },
    classroom: { latitude: classroom?.latitude ?? null, longitude: classroom?.longitude ?? null },
    knownDeviceIds,
    withinWindow,
  });

  const result = await db.insert(teacherClockRecords).values({
    teacherId: input.teacherId,
    scheduleId: input.scheduleId,
    classDate: input.classDate,
    clockInAt: now,
    clockInLat: input.lat,
    clockInLng: input.lng,
    clockInAccuracyM: input.accuracyM,
    clockInDeviceId: input.deviceId,
    status: anomaly ? "flagged" : "verified",
    flagReason: anomaly,
  });
  return { id: Number(result[0].insertId), status: anomaly ? "flagged" : "verified", flagReason: anomaly };
}

export async function clockOut(input: { clockRecordId: number; teacherId: number; lat: number | null; lng: number | null; deviceId: string | null }) {
  const db = await getDb();
  if (!db) throw new ClockInError("資料庫無法連線");
  const [record] = await db.select().from(teacherClockRecords).where(eq(teacherClockRecords.id, input.clockRecordId));
  if (!record) throw new ClockInError("找不到打卡記錄");
  if (record.teacherId !== input.teacherId) throw new ClockInError("這筆打卡記錄不是你的");
  if (record.clockOutAt) throw new ClockInError("已經簽退過了");
  await db
    .update(teacherClockRecords)
    .set({ clockOutAt: new Date(), clockOutLat: input.lat, clockOutLng: input.lng, clockOutDeviceId: input.deviceId })
    .where(eq(teacherClockRecords.id, input.clockRecordId));
  return { success: true };
}

/** 分校主任覆核 flagged 打卡：決定計入結算(verified)或不計入(rejected) */
export async function reviewClockRecord(input: { clockRecordId: number; decision: "verified" | "rejected"; reviewerId: number }) {
  const db = await getDb();
  if (!db) throw new ClockInError("資料庫無法連線");
  await db
    .update(teacherClockRecords)
    .set({ status: input.decision, verifiedBy: input.reviewerId, verifiedAt: new Date() })
    .where(eq(teacherClockRecords.id, input.clockRecordId));
  return { success: true };
}

export async function listFlaggedClockRecords(branch?: string) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      id: teacherClockRecords.id,
      teacherId: teacherClockRecords.teacherId,
      teacherName: teachers.name,
      scheduleId: teacherClockRecords.scheduleId,
      classDate: teacherClockRecords.classDate,
      clockInAt: teacherClockRecords.clockInAt,
      flagReason: teacherClockRecords.flagReason,
      courseName: courses.name,
      branch: classrooms.branch,
    })
    .from(teacherClockRecords)
    .innerJoin(teachers, eq(teacherClockRecords.teacherId, teachers.id))
    .innerJoin(schedules, eq(teacherClockRecords.scheduleId, schedules.id))
    .innerJoin(courses, eq(schedules.courseId, courses.id))
    .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
    .where(and(eq(teacherClockRecords.status, "flagged"), branch ? eq(classrooms.branch, branch) : sql`1=1`));
  return rows;
}

/**
 * 產生月結批次：彙整該月「已核可(verified)」的打卡記錄，依每位老師 + 每堂課適用
 * 費率算出小計，寫入 payrollRuns + payrollLineItems（費率使用快照值，之後費率
 * 調整不會回溯影響已結算月份）。
 */
export async function generatePayrollRun(input: { branch?: string; periodYear: number; periodMonth: number }) {
  const db = await getDb();
  if (!db) throw new ClockInError("資料庫無法連線");

  const monthStart = new Date(input.periodYear, input.periodMonth - 1, 1);
  const monthEnd = new Date(input.periodYear, input.periodMonth, 1);

  const rows = await db
    .select({
      teacherId: teacherClockRecords.teacherId,
      classDate: teacherClockRecords.classDate,
      courseId: schedules.courseId,
      branch: classrooms.branch,
    })
    .from(teacherClockRecords)
    .innerJoin(schedules, eq(teacherClockRecords.scheduleId, schedules.id))
    .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
    .where(
      and(
        eq(teacherClockRecords.status, "verified"),
        gte(teacherClockRecords.classDate, monthStart),
        lte(teacherClockRecords.classDate, monthEnd),
        input.branch ? eq(classrooms.branch, input.branch) : sql`1=1`
      )
    );

  const byTeacher = new Map<number, { classDate: Date; courseId: number }[]>();
  for (const r of rows) {
    const list = byTeacher.get(r.teacherId) ?? [];
    list.push({ classDate: r.classDate, courseId: r.courseId });
    byTeacher.set(r.teacherId, list);
  }

  const [runResult] = await db.insert(payrollRuns).values({
    branch: input.branch,
    periodYear: input.periodYear,
    periodMonth: input.periodMonth,
    status: "draft",
    totalAmount: 0,
  });
  const payrollRunId = Number(runResult.insertId);

  let totalAmount = 0;
  const lineItems: { teacherId: number; sessionCount: number; ratePerSession: number; subtotal: number }[] = [];
  for (const [teacherId, sessions] of Array.from(byTeacher.entries())) {
    const rateWindows = await getTeacherRateWindows(teacherId);
    let subtotal = 0;
    let lastRate = 0;
    for (const s of sessions) {
      const rate = pickApplicableRate(rateWindows, s.courseId, s.classDate) ?? 0;
      subtotal += rate;
      lastRate = rate;
    }
    lineItems.push({ teacherId, sessionCount: sessions.length, ratePerSession: lastRate, subtotal });
    totalAmount += subtotal;
  }

  if (lineItems.length > 0) {
    await db.insert(payrollLineItems).values(
      lineItems.map(li => ({
        payrollRunId,
        teacherId: li.teacherId,
        sessionCount: li.sessionCount,
        ratePerSession: li.ratePerSession,
        subtotal: li.subtotal,
        adjustment: 0,
        finalAmount: li.subtotal,
      }))
    );
  }
  await db.update(payrollRuns).set({ totalAmount }).where(eq(payrollRuns.id, payrollRunId));

  return { payrollRunId, teacherCount: lineItems.length, totalAmount };
}

export async function listPayrollRuns(branch?: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(payrollRuns)
    .where(branch ? eq(payrollRuns.branch, branch) : sql`1=1`)
    .orderBy(sql`${payrollRuns.periodYear} DESC, ${payrollRuns.periodMonth} DESC`);
}

export async function getPayrollRunDetail(payrollRunId: number) {
  const db = await getDb();
  if (!db) return { run: null, lineItems: [] as any[] };
  const [run] = await db.select().from(payrollRuns).where(eq(payrollRuns.id, payrollRunId));
  const lineItems = await db
    .select({
      id: payrollLineItems.id,
      teacherId: payrollLineItems.teacherId,
      teacherName: teachers.name,
      sessionCount: payrollLineItems.sessionCount,
      ratePerSession: payrollLineItems.ratePerSession,
      subtotal: payrollLineItems.subtotal,
      adjustment: payrollLineItems.adjustment,
      adjustmentReason: payrollLineItems.adjustmentReason,
      finalAmount: payrollLineItems.finalAmount,
    })
    .from(payrollLineItems)
    .innerJoin(teachers, eq(payrollLineItems.teacherId, teachers.id))
    .where(eq(payrollLineItems.payrollRunId, payrollRunId));
  return { run, lineItems };
}

/** 主任覆核調整某筆明細金額，必須附理由，理由留存供稽核 */
export async function adjustPayrollLineItem(input: { lineItemId: number; adjustment: number; adjustmentReason: string }) {
  const db = await getDb();
  if (!db) throw new ClockInError("資料庫無法連線");
  const [item] = await db.select().from(payrollLineItems).where(eq(payrollLineItems.id, input.lineItemId));
  if (!item) throw new ClockInError("找不到這筆明細");
  const finalAmount = item.subtotal + input.adjustment;
  await db
    .update(payrollLineItems)
    .set({ adjustment: input.adjustment, adjustmentReason: input.adjustmentReason, finalAmount })
    .where(eq(payrollLineItems.id, input.lineItemId));
  return { success: true, finalAmount };
}

export async function approvePayrollRun(input: { payrollRunId: number; approvedBy: number }) {
  const db = await getDb();
  if (!db) throw new ClockInError("資料庫無法連線");
  await db
    .update(payrollRuns)
    .set({ status: "approved", approvedBy: input.approvedBy, approvedAt: new Date() })
    .where(eq(payrollRuns.id, input.payrollRunId));
  return { success: true };
}
