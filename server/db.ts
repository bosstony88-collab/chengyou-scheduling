import { eq, and, desc, sql, isNull, like, or, ne, SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, teachers, courses, classrooms, schedules, candidates, interviewScores, students, attendance, teacherComments, auditLogs, scheduleConfirmations, teacherRates } from "../drizzle/schema";
import { ENV } from './_core/env';

/**
 * Shared filter: only active schedules (not cancelled, not deleted)
 * Use this everywhere schedules are queried to ensure consistent counting.
 */
export function activeScheduleFilter(): SQL {
  return and(
    isNull(schedules.deletedAt),
    ne(schedules.status, 'cancelled')
  )!;
}

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'super_admin';
      updateSet.role = 'super_admin';
    }
    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Teachers ─────────────────────────────────────────────
export async function listTeachers(filters?: { branch?: string; department?: string; status?: string; search?: string; page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };
  const conditions: any[] = [isNull(teachers.deletedAt)];
  if (filters?.branch) conditions.push(eq(teachers.branch, filters.branch));
  if (filters?.status) conditions.push(eq(teachers.status, filters.status as any));
  if (filters?.department) conditions.push(eq(teachers.department, filters.department as any));
  if (filters?.search) conditions.push(or(like(teachers.name, `%${filters.search}%`), like(teachers.email, `%${filters.search}%`)));
  const whereClause = and(...conditions);
  const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(teachers).where(whereClause);
  const total = countResult?.count ?? 0;
  const page = filters?.page ?? 1;
  const pageSize = Math.min(filters?.pageSize ?? 100, 100);
  const items = await db.select().from(teachers).where(whereClause).orderBy(desc(teachers.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
  return { items, total };
}

export async function getTeacherById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(teachers).where(eq(teachers.id, id)).limit(1);
  return result[0];
}

/** 用登入者的 users.id 反查對應的 teachers 記錄——老師自助門戶/打卡等自助功能都靠這個定位「我是哪位老師」 */
export async function getTeacherByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(teachers).where(eq(teachers.userId, userId)).limit(1);
  return result[0];
}

export async function listTeacherRates(teacherId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(teacherRates).where(eq(teacherRates.teacherId, teacherId)).orderBy(desc(teacherRates.effectiveFrom));
}

export async function createTeacherRate(input: { teacherId: number; courseId: number | null; ratePerSession: number; effectiveFrom: Date; createdBy: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(teacherRates).values(input);
  return { id: Number(result[0].insertId) };
}

// ─── Courses ──────────────────────────────────────────────
export async function listCourses(filters?: { branch?: string; department?: string; search?: string; page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };
  const conditions: any[] = [isNull(courses.deletedAt), eq(courses.isActive, true)];
  if (filters?.branch) conditions.push(eq(courses.branch, filters.branch));
  if (filters?.department) conditions.push(eq(courses.department, filters.department as any));
  if (filters?.search) conditions.push(like(courses.name, `%${filters.search}%`));
  const whereClause = and(...conditions);
  const [countResult] = await db.select({ count: sql<number>`count(*)` }).from(courses).where(whereClause);
  const total = countResult?.count ?? 0;
  const page = filters?.page ?? 1;
  const pageSize = Math.min(filters?.pageSize ?? 100, 100);
  const items = await db.select().from(courses).where(whereClause).orderBy(desc(courses.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
  return { items, total };
}

// ─── Classrooms ───────────────────────────────────────────
export async function listClassrooms(branch?: string) {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [eq(classrooms.isActive, true), isNull(classrooms.deletedAt)];
  if (branch) conditions.push(eq(classrooms.branch, branch));
  return db.select().from(classrooms).where(and(...conditions));
}

// ─── Schedules ────────────────────────────────────────────
export async function listSchedules(semester: string, filters?: { teacherId?: number; classroomId?: number }) {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [eq(schedules.semester, semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`];
  if (filters?.teacherId) conditions.push(eq(schedules.teacherId, filters.teacherId));
  if (filters?.classroomId) conditions.push(eq(schedules.classroomId, filters.classroomId));
  return db.select().from(schedules).where(and(...conditions));
}

// ─── Semesters ────────────────────────────────────────────
export async function listSemesters() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({ semester: schedules.semester, count: sql<number>`count(*)` }).from(schedules).where(and(isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`)).groupBy(schedules.semester).orderBy(desc(schedules.semester));
  return rows;
}

// ─── Teacher Data Health ──────────────────────────────────
export async function getTeacherDataHealth() {
  const db = await getDb();
  if (!db) return { total: 0, emailComplete: 0, branchComplete: 0, hourlyRateComplete: 0, missingEmail: [] as string[] };
  const allTeachers = await db.select().from(teachers).where(and(isNull(teachers.deletedAt), eq(teachers.status, 'active')));
  const total = allTeachers.length;
  const emailComplete = allTeachers.filter(t => t.email && t.email.trim() !== '').length;
  const branchComplete = allTeachers.filter(t => t.branch && t.branch.trim() !== '').length;
  const hourlyRateComplete = allTeachers.filter(t => t.hourlyRate != null).length;
  const missingEmail = allTeachers.filter(t => !t.email || t.email.trim() === '').map(t => t.name);
  return { total, emailComplete, branchComplete, hourlyRateComplete, missingEmail };
}

export async function checkConflict(teacherId: number, classroomId: number, dayOfWeek: number, startTime: string, endTime: string, semester: string, excludeId?: number) {
  const db = await getDb();
  if (!db) return { teacherConflict: false, classroomConflict: false };
  
  // Only check active (non-cancelled, non-deleted) schedules
  const activeFilter = and(
    sql`${schedules.deletedAt} IS NULL`,
    sql`${schedules.status} != 'cancelled'`
  );

  const teacherConflicts = await db.select().from(schedules).where(
    and(
      eq(schedules.teacherId, teacherId),
      eq(schedules.dayOfWeek, dayOfWeek),
      eq(schedules.semester, semester),
      sql`${schedules.startTime} < ${endTime}`,
      sql`${schedules.endTime} > ${startTime}`,
      activeFilter,
      excludeId ? sql`${schedules.id} != ${excludeId}` : sql`1=1`
    )
  );
  
  const classroomConflicts = await db.select().from(schedules).where(
    and(
      eq(schedules.classroomId, classroomId),
      eq(schedules.dayOfWeek, dayOfWeek),
      eq(schedules.semester, semester),
      sql`${schedules.startTime} < ${endTime}`,
      sql`${schedules.endTime} > ${startTime}`,
      activeFilter,
      excludeId ? sql`${schedules.id} != ${excludeId}` : sql`1=1`
    )
  );
  
  return {
    teacherConflict: teacherConflicts.length > 0,
    classroomConflict: classroomConflicts.length > 0,
    teacherConflictDetails: teacherConflicts.map(s => ({ id: s.id, courseId: s.courseId, dayOfWeek: s.dayOfWeek, startTime: s.startTime, endTime: s.endTime })),
    classroomConflictDetails: classroomConflicts.map(s => ({ id: s.id, courseId: s.courseId, dayOfWeek: s.dayOfWeek, startTime: s.startTime, endTime: s.endTime })),
  };
}

/**
 * Counts distinct schedules that are part of at least one conflicting pair
 * (same teacher OR same classroom, same day, overlapping time, same semester,
 * excluding cancelled/deleted rows on both sides).
 *
 * This used to be copy-pasted with slightly different filters in three
 * places (warroom.board's KPI7, warroom.dataQuality, alerts.checkAndNotify),
 * which is exactly how the "戰情室 vs 課表頁面衝堂數字不一致" bug happened —
 * one call site's WHERE clause could drift from the others without anyone
 * noticing. Single source of truth now; extend here, not at call sites.
 */
export async function countConflictPairs(semester: string, branch?: string): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const branchJoin = branch
    ? sql`INNER JOIN courses c1 ON c1.id = s1.courseId AND c1.branch = ${branch}
        INNER JOIN courses c2 ON c2.id = s2.courseId AND c2.branch = ${branch}`
    : sql``;
  const [rows] = await db.execute(sql`
    SELECT COUNT(*) as cnt FROM (
      SELECT DISTINCT s1.id FROM schedules s1
      INNER JOIN schedules s2 ON s1.id != s2.id
        AND s1.dayOfWeek = s2.dayOfWeek AND s1.semester = s2.semester
        AND s1.deletedAt IS NULL AND s2.deletedAt IS NULL
        AND s1.status != 'cancelled' AND s2.status != 'cancelled'
        AND s1.startTime < s2.endTime AND s1.endTime > s2.startTime
        AND (s1.teacherId = s2.teacherId OR s1.classroomId = s2.classroomId)
      ${branchJoin}
      WHERE s1.semester = ${semester}
    ) conflicts
  `);
  return Number((rows as any)[0]?.cnt) || 0;
}

// ─── Candidates ───────────────────────────────────────────
export async function listCandidates(stage?: string) {
  const db = await getDb();
  if (!db) return [];
  if (stage) return db.select().from(candidates).where(eq(candidates.stage, stage as any)).orderBy(desc(candidates.createdAt));
  return db.select().from(candidates).orderBy(desc(candidates.createdAt));
}

// ─── Students (Parent Portal) ─────────────────────────────
export async function getStudentsByParent(parentId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(students).where(eq(students.parentId, parentId));
}

export async function getAttendanceByStudent(studentId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(attendance).where(eq(attendance.studentId, studentId)).orderBy(desc(attendance.date));
}

export async function getCommentsByStudent(studentId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(teacherComments).where(eq(teacherComments.studentId, studentId)).orderBy(desc(teacherComments.createdAt));
}

// ─── Audit Logs ───────────────────────────────────────────
export async function createAuditLog(log: { userId?: number; action: string; entity: string; entityId?: number; details?: Record<string, unknown>; ipAddress?: string; userAgent?: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(auditLogs).values(log);
}

export async function listAuditLogs(limit = 100, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit).offset(offset);
}

// ─── Students CRUD ───────────────────────────────────────
export async function listStudents(opts?: { branch?: string; grade?: string; search?: string; page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };
  const conditions = [eq(students.isActive, true)];
  if (opts?.branch) conditions.push(eq(students.branch, opts.branch));
  if (opts?.grade) conditions.push(eq(students.grade, opts.grade));
  if (opts?.search) conditions.push(sql`${students.name} LIKE ${`%${opts.search}%`}`);
  const where = and(...conditions);
  const [countRow] = await db.select({ count: sql<number>`count(*)` }).from(students).where(where);
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 50;
  const items = await db.select().from(students).where(where).orderBy(desc(students.createdAt)).limit(pageSize).offset((page - 1) * pageSize);
  return { items, total: countRow?.count ?? 0 };
}

export async function createStudent(data: { name: string; grade?: string; branch?: string; parentId?: number; enrolledCourses?: number[] }) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(students).values(data);
  return result;
}

export async function updateStudent(id: number, data: Partial<{ name: string; grade: string; branch: string; isActive: boolean; enrolledCourses: number[] }>) {
  const db = await getDb();
  if (!db) return;
  await db.update(students).set(data).where(eq(students.id, id));
}

export async function deleteStudent(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(students).set({ isActive: false }).where(eq(students.id, id));
}

// ─── Teacher-Student Ratio ───────────────────────────────
export async function getTeacherStudentRatio(branch?: string) {
  const db = await getDb();
  if (!db) return [];
  const branchCondition = branch ? and(eq(teachers.branch, branch), eq(teachers.status, 'active'), isNull(teachers.deletedAt)) : and(eq(teachers.status, 'active'), isNull(teachers.deletedAt));
  const studentBranchCond = branch ? and(eq(students.branch, branch), eq(students.isActive, true)) : eq(students.isActive, true);
  
  const allBranches = await db.selectDistinct({ branch: teachers.branch }).from(teachers).where(branchCondition);
  const result = [];
  for (const row of allBranches) {
    if (!row.branch) continue;
    const [tc] = await db.select({ count: sql<number>`count(*)` }).from(teachers).where(and(eq(teachers.branch, row.branch), eq(teachers.status, 'active'), isNull(teachers.deletedAt)));
    const [sc] = await db.select({ count: sql<number>`count(*)` }).from(students).where(and(eq(students.branch, row.branch), eq(students.isActive, true)));
    result.push({ branch: row.branch, teachers: tc?.count ?? 0, students: sc?.count ?? 0, ratio: (sc?.count ?? 0) / Math.max(tc?.count ?? 1, 1) });
  }
  return result;
}

// ─── AI Schedule Pre-check ───────────────────────────────
export async function getSchedulePreCheckData(semester: string) {
  const db = await getDb();
  if (!db) return { schedules: [], teachers: [], classrooms: [] };
  const allSchedules = await db.select({
    id: schedules.id,
    dayOfWeek: schedules.dayOfWeek,
    startTime: schedules.startTime,
    endTime: schedules.endTime,
    teacherId: schedules.teacherId,
    classroomId: schedules.classroomId,
    courseId: schedules.courseId,
    courseName: courses.name,
    teacherName: teachers.name,
    classroomName: classrooms.name,
    classroomCapacity: classrooms.capacity,
    courseEnrolled: courses.enrolledCount,
  }).from(schedules)
    .innerJoin(courses, eq(schedules.courseId, courses.id))
    .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
    .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
    .where(and(eq(schedules.semester, semester), isNull(schedules.deletedAt)));
  const allTeachers = await db.select().from(teachers).where(and(eq(teachers.status, 'active'), isNull(teachers.deletedAt)));
  const allClassrooms = await db.select().from(classrooms).where(and(eq(classrooms.isActive, true), isNull(classrooms.deletedAt)));
  return { schedules: allSchedules, teachers: allTeachers, classrooms: allClassrooms };
}

// ─── CSV Export ──────────────────────────────────────────
export async function getSchedulesForExport(semester: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: schedules.id,
    dayOfWeek: schedules.dayOfWeek,
    startTime: schedules.startTime,
    endTime: schedules.endTime,
    semester: schedules.semester,
    status: schedules.status,
    courseName: courses.name,
    courseSubject: courses.subject,
    courseGrade: courses.grade,
    courseBranch: courses.branch,
    teacherName: teachers.name,
    classroomName: classrooms.name,
  }).from(schedules)
    .innerJoin(courses, eq(schedules.courseId, courses.id))
    .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
    .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
    .where(and(eq(schedules.semester, semester), isNull(schedules.deletedAt)))
    .orderBy(schedules.dayOfWeek, schedules.startTime);
}

// ─── Dashboard Enhanced Stats ─────────────────────────────
export async function getDashboardMonthlyTrend() {
  const db = await getDb();
  if (!db) return [];
  // Monthly teacher/candidate trend (last 6 months)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const teachersByMonth = await db.select({
    month: sql<string>`DATE_FORMAT(created_at, '%Y-%m')`,
    count: sql<number>`count(*)`
  }).from(teachers).where(sql`created_at >= ${sixMonthsAgo}`).groupBy(sql`DATE_FORMAT(created_at, '%Y-%m')`);
  const candidatesByMonth = await db.select({
    month: sql<string>`DATE_FORMAT(created_at, '%Y-%m')`,
    count: sql<number>`count(*)`
  }).from(candidates).where(sql`created_at >= ${sixMonthsAgo}`).groupBy(sql`DATE_FORMAT(created_at, '%Y-%m')`);
  // Merge into unified trend
  const months = new Set<string>();
  teachersByMonth.forEach(r => months.add(r.month));
  candidatesByMonth.forEach(r => months.add(r.month));
  return Array.from(months).sort().map(m => ({
    month: m,
    newTeachers: teachersByMonth.find(r => r.month === m)?.count ?? 0,
    newCandidates: candidatesByMonth.find(r => r.month === m)?.count ?? 0,
  }));
}

export async function getDashboardBranchComparison() {
  const db = await getDb();
  if (!db) return [];
  // Branch-level comparison: teachers, courses, schedules, utilization
  const allBranches = await db.select({ branch: teachers.branch }).from(teachers).where(and(isNull(teachers.deletedAt), eq(teachers.status, 'active'))).groupBy(teachers.branch);
  const result = [];
  for (const row of allBranches) {
    if (!row.branch) continue;
    const [tc] = await db.select({ count: sql<number>`count(*)` }).from(teachers).where(and(eq(teachers.branch, row.branch), eq(teachers.status, 'active'), isNull(teachers.deletedAt)));
    const [sc] = await db.select({ count: sql<number>`count(*)` }).from(schedules).innerJoin(courses, eq(schedules.courseId, courses.id)).where(and(eq(courses.branch, row.branch), isNull(schedules.deletedAt)));
    const [cc] = await db.select({ count: sql<number>`count(*)` }).from(courses).where(and(eq(courses.branch, row.branch), isNull(courses.deletedAt), eq(courses.isActive, true)));
    result.push({ branch: row.branch, teachers: tc?.count ?? 0, courses: cc?.count ?? 0, schedules: sc?.count ?? 0 });
  }
  return result.sort((a, b) => b.schedules - a.schedules);
}

export async function getRecruitmentFunnel() {
  const db = await getDb();
  if (!db) return [];
  const stages = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'] as const;
  const result = [];
  for (const stage of stages) {
    const [row] = await db.select({ count: sql<number>`count(*)` }).from(candidates).where(eq(candidates.stage, stage));
    result.push({ stage, count: row?.count ?? 0 });
  }
  return result;
}

// ─── Dashboard Stats ──────────────────────────────────────
export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return { totalTeachers: 0, totalCourses: 0, totalStudents: 0, totalCandidates: 0, totalSchedules: 0, pendingConfirmations: 0, branchBreakdown: [] as { branch: string; teachers: number; courses: number; schedules: number }[], confirmFunnel: { draft: 0, pending: 0, confirmed: 0, disputed: 0 } };
  
  const [teacherCount] = await db.select({ count: sql<number>`count(*)` }).from(teachers).where(and(eq(teachers.status, 'active'), isNull(teachers.deletedAt)));
  const [courseCount] = await db.select({ count: sql<number>`count(*)` }).from(courses).where(and(eq(courses.isActive, true), isNull(courses.deletedAt)));
  const [studentCount] = await db.select({ count: sql<number>`count(*)` }).from(students).where(eq(students.isActive, true));
  const [candidateCount] = await db.select({ count: sql<number>`count(*)` }).from(candidates);
  const [scheduleCount] = await db.select({ count: sql<number>`count(*)` }).from(schedules).where(isNull(schedules.deletedAt));
  const [pendingCount] = await db.select({ count: sql<number>`count(*)` }).from(scheduleConfirmations).where(eq(scheduleConfirmations.status, 'pending'));
  
  // Branch breakdown
  const branchRows = await db.select({ branch: teachers.branch, count: sql<number>`count(*)` }).from(teachers).where(and(eq(teachers.status, 'active'), isNull(teachers.deletedAt))).groupBy(teachers.branch);
  const branchScheduleRows = await db.select({ branch: courses.branch, count: sql<number>`count(*)` }).from(schedules).innerJoin(courses, eq(schedules.courseId, courses.id)).where(isNull(schedules.deletedAt)).groupBy(courses.branch);
  const branchCourseRows = await db.select({ branch: courses.branch, count: sql<number>`count(*)` }).from(courses).where(and(eq(courses.isActive, true), isNull(courses.deletedAt))).groupBy(courses.branch);
  
  const branchSet = new Set<string>();
  branchRows.forEach(r => { if (r.branch) branchSet.add(r.branch); });
  branchScheduleRows.forEach(r => { if (r.branch) branchSet.add(r.branch); });
  const branchBreakdown = Array.from(branchSet).map(branch => ({
    branch,
    teachers: branchRows.find(r => r.branch === branch)?.count ?? 0,
    courses: branchCourseRows.find(r => r.branch === branch)?.count ?? 0,
    schedules: branchScheduleRows.find(r => r.branch === branch)?.count ?? 0,
  })).sort((a, b) => b.schedules - a.schedules);
  
  // Confirm funnel
  const draftCount = await db.select({ count: sql<number>`count(*)` }).from(schedules).where(and(eq(schedules.status, 'draft'), isNull(schedules.deletedAt)));
  const confirmedCount = await db.select({ count: sql<number>`count(*)` }).from(schedules).where(and(eq(schedules.status, 'confirmed'), isNull(schedules.deletedAt)));
  const confirmFunnel = {
    draft: draftCount[0]?.count ?? 0,
    pending: pendingCount?.count ?? 0,
    confirmed: confirmedCount[0]?.count ?? 0,
    disputed: 0,
  };
  const [disputedCount] = await db.select({ count: sql<number>`count(*)` }).from(scheduleConfirmations).where(eq(scheduleConfirmations.status, 'disputed'));
  confirmFunnel.disputed = disputedCount?.count ?? 0;
  
  return {
    totalTeachers: teacherCount?.count ?? 0,
    totalCourses: courseCount?.count ?? 0,
    totalStudents: studentCount?.count ?? 0,
    totalCandidates: candidateCount?.count ?? 0,
    totalSchedules: scheduleCount?.count ?? 0,
    pendingConfirmations: pendingCount?.count ?? 0,
    branchBreakdown,
    confirmFunnel,
  };
}


// ─── Branch Stats (for branch-card-first UI) ─────────────────
export async function getBranchStats(entity: 'teachers' | 'courses' | 'classrooms') {
  const db = await getDb();
  if (!db) return [];
  
  // Get all distinct branches from classrooms (most complete branch list)
  const branchRows = await db.select({ branch: classrooms.branch })
    .from(classrooms)
    .where(and(isNull(classrooms.deletedAt), eq(classrooms.isActive, true)))
    .groupBy(classrooms.branch);
  
  const branches = branchRows.map(r => r.branch).filter(Boolean) as string[];
  
  const results = [];
  for (const branch of branches) {
    const [tc] = await db.select({ count: sql<number>`count(*)` }).from(teachers)
      .where(and(eq(teachers.branch, branch), isNull(teachers.deletedAt)));
    const [cc] = await db.select({ count: sql<number>`count(*)` }).from(courses)
      .where(and(eq(courses.branch, branch), isNull(courses.deletedAt), eq(courses.isActive, true)));
    const [cr] = await db.select({ count: sql<number>`count(*)` }).from(classrooms)
      .where(and(eq(classrooms.branch, branch), isNull(classrooms.deletedAt), eq(classrooms.isActive, true)));
    // Schedule count via classroom branch
    const [sc] = await db.select({ count: sql<number>`count(*)` }).from(schedules)
      .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
      .where(and(eq(classrooms.branch, branch), isNull(schedules.deletedAt)));
    
    // Fill rate: average enrolledCount / capacity across classrooms with schedules
    const fillRows = await db.execute(sql`
      SELECT COALESCE(AVG(c.enrolledCount / cr2.capacity * 100), 0) as avgFill
      FROM schedules s
      INNER JOIN courses c ON s.courseId = c.id
      INNER JOIN classrooms cr2 ON s.classroomId = cr2.id
      WHERE cr2.branch = ${branch} AND s.deletedAt IS NULL AND cr2.capacity > 0
    `);
    const fillRate = Math.round(Number((fillRows as any)?.rows?.[0]?.avgFill ?? (fillRows as any)?.[0]?.avgFill ?? 0));

    // Room utilization: actual scheduled slots / (classrooms * 30 available slots per week)
    const maxSlotsPerRoom = 30; // 6 days * 5 time slots approx
    const totalSlots = (cr?.count ?? 0) * maxSlotsPerRoom;
    const utilization = totalSlots > 0 ? Math.round(((sc?.count ?? 0) / totalSlots) * 100) : 0;

    results.push({
      branch,
      teacherCount: tc?.count ?? 0,
      courseCount: cc?.count ?? 0,
      classroomCount: cr?.count ?? 0,
      scheduleCount: sc?.count ?? 0,
      fillRate: Math.min(fillRate, 100),
      utilization: Math.min(utilization, 100),
    });
  }
  return results.sort((a, b) => b.scheduleCount - a.scheduleCount);
}

// ─── Entity Schedules (L3 drill-down) ────────────────────────
export async function getTeacherSchedules(teacherId: number, semester?: string) {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [eq(schedules.teacherId, teacherId), isNull(schedules.deletedAt)];
  if (semester) conditions.push(eq(schedules.semester, semester));
  
  const rows = await db.select({
    id: schedules.id,
    dayOfWeek: schedules.dayOfWeek,
    startTime: schedules.startTime,
    endTime: schedules.endTime,
    semester: schedules.semester,
    status: schedules.status,
    courseName: courses.name,
    courseSubject: courses.subject,
    courseGrade: courses.grade,
    classroomName: classrooms.name,
    classroomBranch: classrooms.branch,
  })
    .from(schedules)
    .innerJoin(courses, eq(schedules.courseId, courses.id))
    .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
    .where(and(...conditions))
    .orderBy(schedules.dayOfWeek, schedules.startTime);
  
  return rows;
}

export async function getCourseSchedules(courseId: number, semester?: string) {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [eq(schedules.courseId, courseId), isNull(schedules.deletedAt)];
  if (semester) conditions.push(eq(schedules.semester, semester));
  
  const rows = await db.select({
    id: schedules.id,
    dayOfWeek: schedules.dayOfWeek,
    startTime: schedules.startTime,
    endTime: schedules.endTime,
    semester: schedules.semester,
    status: schedules.status,
    teacherName: teachers.name,
    teacherDepartment: teachers.department,
    classroomName: classrooms.name,
    classroomBranch: classrooms.branch,
  })
    .from(schedules)
    .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
    .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
    .where(and(...conditions))
    .orderBy(schedules.dayOfWeek, schedules.startTime);
  
  return rows;
}

export async function getClassroomSchedules(classroomId: number, semester?: string) {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [eq(schedules.classroomId, classroomId), isNull(schedules.deletedAt)];
  if (semester) conditions.push(eq(schedules.semester, semester));
  
  const rows = await db.select({
    id: schedules.id,
    dayOfWeek: schedules.dayOfWeek,
    startTime: schedules.startTime,
    endTime: schedules.endTime,
    semester: schedules.semester,
    status: schedules.status,
    teacherName: teachers.name,
    teacherDepartment: teachers.department,
    courseName: courses.name,
    courseSubject: courses.subject,
    courseGrade: courses.grade,
  })
    .from(schedules)
    .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
    .innerJoin(courses, eq(schedules.courseId, courses.id))
    .where(and(...conditions))
    .orderBy(schedules.dayOfWeek, schedules.startTime);
  
  return rows;
}
