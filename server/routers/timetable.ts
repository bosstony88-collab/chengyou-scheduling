import { z } from "zod";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import * as db from "../db";
import { teachers, courses, classrooms, schedules } from "../../drizzle/schema";
import { eq, and, sql, isNull } from "drizzle-orm";
import { timeString } from "../../shared/scheduleValidation";
import { computeIntegrity, type IntegrityRow } from "../integrityCheck";

export const timetableRouter = router({
    // 取得完整課表（含教師、課程、教室名稱）
    full: protectedProcedure.input(z.object({
      semester: z.string(),
      branch: z.string().optional(),
      department: z.string().optional(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const conditions: any[] = [eq(schedules.semester, input.semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`];
      const rows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        status: schedules.status,
        semester: schedules.semester,
        courseId: schedules.courseId,
        teacherId: schedules.teacherId,
        classroomId: schedules.classroomId,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        courseBranch: courses.branch,
        courseDepartment: courses.department,
        teacherName: teachers.name,
        teacherDepartment: teachers.department,
        teacherBranch: teachers.branch,
        classroomName: classrooms.name,
        classroomBranch: classrooms.branch,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(...conditions));
      // Apply branch/department filter in memory for flexibility
      let filtered = rows;
      if (input.branch) filtered = filtered.filter(r => r.courseBranch === input.branch || r.classroomBranch === input.branch);
      if (input.department) filtered = filtered.filter(r => r.courseDepartment === input.department);
      return filtered;
    }),
    // 取得所有可用的分校列表
    branches: protectedProcedure.input(z.object({ semester: z.string() })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const rows = await database.select({ branch: courses.branch }).from(courses)
        .innerJoin(schedules, eq(schedules.courseId, courses.id))
        .where(eq(schedules.semester, input.semester))
        .groupBy(courses.branch);
      return rows.map(r => r.branch).filter(Boolean) as string[];
    }),
    // 師資配置分析
    teacherStats: protectedProcedure.input(z.object({
      semester: z.string(),
      branch: z.string().optional(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const rows = await database.select({
        teacherId: schedules.teacherId,
        teacherName: teachers.name,
        teacherBranch: teachers.branch,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        courseName: courses.name,
        courseBranch: courses.branch,
      }).from(schedules)
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .where(and(eq(schedules.semester, input.semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      // Group by teacher
      const teacherMap = new Map<number, { name: string; branch: string | null; totalHours: number; sessionCount: number; branches: Set<string>; sessions: { day: number; start: string; end: string; course: string; branch: string | null }[] }>();
      for (const row of rows) {
        if (input.branch && row.courseBranch !== input.branch) continue;
        if (!teacherMap.has(row.teacherId)) {
          teacherMap.set(row.teacherId, { name: row.teacherName, branch: row.teacherBranch, totalHours: 0, sessionCount: 0, branches: new Set(), sessions: [] });
        }
        const t = teacherMap.get(row.teacherId)!;
        const [sh, sm] = row.startTime.split(':').map(Number);
        const [eh, em] = row.endTime.split(':').map(Number);
        const hours = (eh * 60 + em - sh * 60 - sm) / 60;
        t.totalHours += hours;
        t.sessionCount++;
        if (row.courseBranch) t.branches.add(row.courseBranch);
        t.sessions.push({ day: row.dayOfWeek, start: row.startTime, end: row.endTime, course: row.courseName, branch: row.courseBranch });
      }
      return Array.from(teacherMap.entries()).map(([id, t]) => ({
        teacherId: id,
        name: t.name,
        branch: t.branch,
        totalHours: Math.round(t.totalHours * 10) / 10,
        sessionCount: t.sessionCount,
        crossBranch: t.branches.size > 1,
        branchList: Array.from(t.branches),
        sessions: t.sessions,
      })).sort((a, b) => b.totalHours - a.totalHours);
    }),
    // 調課（移動排課到新時段）
    move: adminProcedure.input(z.object({
      scheduleId: z.number(),
      dayOfWeek: z.number().min(1).max(7),
      startTime: timeString,
      endTime: timeString,
      classroomId: z.number().optional(),
      teacherId: z.number().optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const [existing] = await database.select().from(schedules).where(eq(schedules.id, input.scheduleId));
      if (!existing) throw new Error("排課不存在");
      const newTeacherId = input.teacherId ?? existing.teacherId;
      const newClassroomId = input.classroomId ?? existing.classroomId;
      // Check conflicts
      const conflict = await db.checkConflict(newTeacherId, newClassroomId, input.dayOfWeek, input.startTime, input.endTime, existing.semester, input.scheduleId);
      if (conflict.teacherConflict) throw new Error("教師時段衝突");
      if (conflict.classroomConflict) throw new Error("教室時段衝突");
      await database.update(schedules).set({
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        classroomId: newClassroomId,
        teacherId: newTeacherId,
      }).where(eq(schedules.id, input.scheduleId));
      await db.createAuditLog({ userId: ctx.user.id, action: "move_schedule", entity: "schedule", entityId: input.scheduleId, details: input });
      return { success: true };
    }),
    // ─── 分校 3D 互動課表 ─────────────────────────────────────
    branchTimetable: protectedProcedure.input(z.object({
      semester: z.string(),
      branch: z.string(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return { items: [], teachers: [], classrooms: [], stats: { entries: 0, teachers: 0, classrooms: 0, conflicts: 0 } };
      // Fetch all schedules for this semester
      const allRows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        status: schedules.status,
        courseId: schedules.courseId,
        teacherId: schedules.teacherId,
        classroomId: schedules.classroomId,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        courseDepartment: courses.department,
        courseBranch: courses.branch,
        teacherName: teachers.name,
        teacherBranch: teachers.branch,
        classroomName: classrooms.name,
        classroomBranch: classrooms.branch,
        classroomCapacity: classrooms.capacity,
        enrolledCount: courses.enrolledCount,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(eq(schedules.semester, input.semester), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      // Filter items for this branch (by course or classroom branch)
      const branchItems = allRows.filter(r => r.courseBranch === input.branch || r.classroomBranch === input.branch);
      // Detect conflicts for each item (teacher = cross-branch global, classroom = within branch)
      const items = branchItems.map(item => {
        const conflicts: { type: string; hard: boolean; message: string }[] = [];
        // Teacher conflict: same teacher, same day, overlapping time, different schedule
        const teacherOverlaps = allRows.filter(r => r.id !== item.id && r.teacherId === item.teacherId && r.dayOfWeek === item.dayOfWeek && r.startTime < item.endTime && r.endTime > item.startTime);
        for (const ov of teacherOverlaps) {
          conflicts.push({ type: 'teacher', hard: true, message: `教師 ${item.teacherName} 此時段已排有「${ov.courseName}」（${ov.classroomBranch || ov.courseBranch || ''}）` });
        }
        // Classroom conflict: same classroom, same day, overlapping time (within branch)
        const roomOverlaps = allRows.filter(r => r.id !== item.id && r.classroomId === item.classroomId && r.dayOfWeek === item.dayOfWeek && r.startTime < item.endTime && r.endTime > item.startTime);
        for (const ov of roomOverlaps) {
          conflicts.push({ type: 'classroom', hard: true, message: `教室 ${item.classroomName} 此時段已排有「${ov.courseName}」` });
        }
        // Capacity soft warning
        if (item.enrolledCount && item.classroomCapacity && item.enrolledCount > item.classroomCapacity) {
          conflicts.push({ type: 'capacity', hard: false, message: `預期 ${item.enrolledCount} 人 > 教室容量 ${item.classroomCapacity}` });
        }
        return { ...item, conflicts };
      });
      // Unique teachers and classrooms for this branch
      const teacherSet = new Map<number, string>();
      const classroomSet = new Map<number, { name: string; capacity: number | null }>();
      for (const it of branchItems) {
        if (!teacherSet.has(it.teacherId)) teacherSet.set(it.teacherId, it.teacherName);
        if (!classroomSet.has(it.classroomId)) classroomSet.set(it.classroomId, { name: it.classroomName, capacity: it.classroomCapacity });
      }
      const conflictCount = items.filter(it => it.conflicts.some(c => c.hard)).length;
      return {
        items,
        teachers: Array.from(teacherSet.entries()).map(([id, name]) => ({ id, name })),
        classrooms: Array.from(classroomSet.entries()).map(([id, v]) => ({ id, name: v.name, capacity: v.capacity })),
        stats: { entries: items.length, teachers: teacherSet.size, classrooms: classroomSet.size, conflicts: conflictCount },
      };
    }),
    // 新增排課
    createEntry: adminProcedure.input(z.object({
      semester: z.string(),
      courseId: z.number(),
      teacherId: z.number(),
      classroomId: z.number(),
      dayOfWeek: z.number().min(1).max(7),
      startTime: timeString,
      endTime: timeString,
    })).mutation(async ({ input, ctx }) => {
      if (input.startTime >= input.endTime) throw new Error("結束時間必須晚於開始時間");
      const conflict = await db.checkConflict(input.teacherId, input.classroomId, input.dayOfWeek, input.startTime, input.endTime, input.semester);
      if (conflict.teacherConflict) throw new Error("教師時段衝突：該教師在此時段已有其他課程");
      if (conflict.classroomConflict) throw new Error("教室時段衝突：該教室在此時段已被佔用");
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const result = await database.insert(schedules).values({ ...input, status: 'draft', createdBy: ctx.user.id });
      await db.createAuditLog({ userId: ctx.user.id, action: "create_entry", entity: "schedule", entityId: Number(result[0].insertId), details: input });
      return { id: Number(result[0].insertId) };
    }),
    // 刪除排課
    deleteEntry: adminProcedure.input(z.object({ id: z.number() })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      await database.delete(schedules).where(eq(schedules.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "delete_entry", entity: "schedule", entityId: input.id, details: {} });
      return { success: true };
    }),
    // 更新排課（教師/教室）
    updateEntry: adminProcedure.input(z.object({
      id: z.number(),
      teacherId: z.number().optional(),
      classroomId: z.number().optional(),
      dayOfWeek: z.number().min(1).max(7).optional(),
      startTime: timeString.optional(),
      endTime: timeString.optional(),
    })).mutation(async ({ input, ctx }) => {
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      const [existing] = await database.select().from(schedules).where(eq(schedules.id, input.id));
      if (!existing) throw new Error("排課不存在");
      const newTeacherId = input.teacherId ?? existing.teacherId;
      const newClassroomId = input.classroomId ?? existing.classroomId;
      const newDayOfWeek = input.dayOfWeek ?? existing.dayOfWeek;
      const newStartTime = input.startTime ?? existing.startTime;
      const newEndTime = input.endTime ?? existing.endTime;
      const conflict = await db.checkConflict(newTeacherId, newClassroomId, newDayOfWeek, newStartTime, newEndTime, existing.semester, input.id);
      if (conflict.teacherConflict) throw new Error("教師時段衝突");
      if (conflict.classroomConflict) throw new Error("教室時段衝突");
      const updateData: Record<string, any> = {};
      if (input.teacherId !== undefined) updateData.teacherId = input.teacherId;
      if (input.classroomId !== undefined) updateData.classroomId = input.classroomId;
      if (input.dayOfWeek !== undefined) updateData.dayOfWeek = input.dayOfWeek;
      if (input.startTime !== undefined) updateData.startTime = input.startTime;
      if (input.endTime !== undefined) updateData.endTime = input.endTime;
      await database.update(schedules).set(updateData).where(eq(schedules.id, input.id));
      await db.createAuditLog({ userId: ctx.user.id, action: "update_entry", entity: "schedule", entityId: input.id, details: updateData });
      return { success: true };
    }),
    // 即時衝突檢測（含原因字串）
    checkConflictDetailed: protectedProcedure.input(z.object({
      semester: z.string(),
      teacherId: z.number(),
      classroomId: z.number(),
      dayOfWeek: z.number(),
      startTime: timeString,
      endTime: timeString,
      excludeId: z.number().optional(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return [];
      const conflicts: { type: string; hard: boolean; message: string }[] = [];
      // Only check active (non-cancelled, non-deleted) schedules
      const activeFilter = and(
        sql`${schedules.deletedAt} IS NULL`,
        sql`${schedules.status} != 'cancelled'`
      );
      // Teacher conflicts
      const teacherRows = await database.select({ id: schedules.id, courseName: courses.name, classroomBranch: classrooms.branch })
        .from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(
          eq(schedules.teacherId, input.teacherId),
          eq(schedules.dayOfWeek, input.dayOfWeek),
          eq(schedules.semester, input.semester),
          sql`${schedules.startTime} < ${input.endTime}`,
          sql`${schedules.endTime} > ${input.startTime}`,
          activeFilter,
          input.excludeId ? sql`${schedules.id} != ${input.excludeId}` : sql`1=1`
        ));
      for (const r of teacherRows) {
        conflicts.push({ type: 'teacher', hard: true, message: `教師此時段已排有「${r.courseName}」（${r.classroomBranch || ''}）` });
      }
      // Classroom conflicts
      const roomRows = await database.select({ id: schedules.id, courseName: courses.name })
        .from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .where(and(
          eq(schedules.classroomId, input.classroomId),
          eq(schedules.dayOfWeek, input.dayOfWeek),
          eq(schedules.semester, input.semester),
          sql`${schedules.startTime} < ${input.endTime}`,
          sql`${schedules.endTime} > ${input.startTime}`,
          activeFilter,
          input.excludeId ? sql`${schedules.id} != ${input.excludeId}` : sql`1=1`
        ));
      for (const r of roomRows) {
        conflicts.push({ type: 'classroom', hard: true, message: `教室此時段已排有「${r.courseName}」` });
      }
      return conflicts;
    }),
    // 複製課表到指定月份（以新學期標籤儲存）
    copyToMonths: adminProcedure.input(z.object({
      sourceSemester: z.string(),
      branch: z.string(),
      targetMonths: z.array(z.string().regex(/^\d{4}-\d{2}$/, "月份格式無效，應為 YYYY-MM")).min(1, "請至少選擇一個月份").max(12, "最多選擇 12 個月份"),
    })).mutation(async ({ input, ctx }) => {
      // Validate month range: only allow ±6 months from current date
      const now = new Date();
      const minMonth = new Date(now.getFullYear(), now.getMonth() - 6, 1);
      const maxMonth = new Date(now.getFullYear(), now.getMonth() + 6, 1);
      for (const m of input.targetMonths) {
        const [y, mo] = m.split("-").map(Number);
        const target = new Date(y, mo - 1, 1);
        if (target < minMonth || target > maxMonth) {
          throw new Error(`月份 ${m} 超出允許範圍（前後 6 個月）`);
        }
      }
      const database = await getDb();
      if (!database) throw new Error("Database not available");
      // Fetch all schedules for the source semester + branch
      const sourceRows = await database.select({
        courseId: schedules.courseId,
        teacherId: schedules.teacherId,
        classroomId: schedules.classroomId,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        status: schedules.status,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .where(and(
          eq(schedules.semester, input.sourceSemester),
          eq(courses.branch, input.branch),
          isNull(schedules.deletedAt),
          sql`${schedules.status} != 'cancelled'`
        ));
      if (sourceRows.length === 0) throw new Error("來源課表無資料可複製");
      let totalCopied = 0;
      const results: { month: string; count: number }[] = [];
      for (const month of input.targetMonths) {
        // Use month as the new semester label (e.g. "2025-07")
        const targetSemester = month;
        // Check if target semester already has data for this branch
        const existing = await database.select({ count: sql<number>`count(*)` })
          .from(schedules)
          .innerJoin(courses, eq(schedules.courseId, courses.id))
          .where(and(
            eq(schedules.semester, targetSemester),
            eq(courses.branch, input.branch),
            isNull(schedules.deletedAt)
          ));
        if (existing[0]?.count > 0) {
          // Skip if already has data - don't overwrite
          results.push({ month, count: 0 });
          continue;
        }
        // Bulk insert
        const insertValues = sourceRows.map(row => ({
          courseId: row.courseId,
          teacherId: row.teacherId,
          classroomId: row.classroomId,
          dayOfWeek: row.dayOfWeek,
          startTime: row.startTime,
          endTime: row.endTime,
          semester: targetSemester,
          status: 'draft' as const,
          createdBy: ctx.user.id,
        }));
        await database.insert(schedules).values(insertValues);
        totalCopied += insertValues.length;
        results.push({ month, count: insertValues.length });
      }
      await db.createAuditLog({
        userId: ctx.user.id,
        action: "copy_schedule_to_months",
        entity: "schedule",
        details: { sourceSemester: input.sourceSemester, branch: input.branch, targetMonths: input.targetMonths, totalCopied },
      });
      return { success: true, totalCopied, results };
    }),
    // ─── 完備性體檢（主任一鍵檢核）─────────────────────
    integrityCheck: protectedProcedure
      .input(z.object({ semester: z.string(), branch: z.string().optional() }))
      .query(async ({ input }) => {
        const database = await getDb();
        if (!database) throw new Error("Database not available");
        const allRows = await database.select({
          id: schedules.id, courseId: schedules.courseId, teacherId: schedules.teacherId,
          classroomId: schedules.classroomId, dayOfWeek: schedules.dayOfWeek,
          startTime: schedules.startTime, endTime: schedules.endTime,
          courseName: courses.name, teacherName: teachers.name, classroomName: classrooms.name,
          courseBranch: courses.branch, classroomBranch: classrooms.branch,
          enrolledCount: courses.enrolledCount, classroomCapacity: classrooms.capacity,
        }).from(schedules)
          .innerJoin(courses, eq(schedules.courseId, courses.id))
          .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
          .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
          .where(and(
            eq(schedules.semester, input.semester),
            isNull(schedules.deletedAt),
            sql`${schedules.status} != 'cancelled'`
          ));
        const rows = input.branch
          ? allRows.filter(r => r.courseBranch === input.branch || r.classroomBranch === input.branch)
          : allRows;
        return computeIntegrity(rows as IntegrityRow[], allRows as IntegrityRow[]);
      }),
    // ─── 快速查詢：按教師 ─────────────────────────────────
    queryByTeacher: protectedProcedure.input(z.object({
      semester: z.string(),
      teacherId: z.number(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return { teacher: null, entries: [] };
      const [teacher] = await database.select().from(teachers).where(eq(teachers.id, input.teacherId));
      if (!teacher) return { teacher: null, entries: [] };
      const rows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        courseBranch: courses.branch,
        classroomName: classrooms.name,
        classroomBranch: classrooms.branch,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(classrooms, eq(schedules.classroomId, classrooms.id))
        .where(and(eq(schedules.semester, input.semester), eq(schedules.teacherId, input.teacherId), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      return { teacher: { id: teacher.id, name: teacher.name, branch: teacher.branch, subjects: teacher.subjects }, entries: rows };
    }),
    // ─── 快速查詢：按教室（班級） ─────────────────────────────────
    queryByClassroom: protectedProcedure.input(z.object({
      semester: z.string(),
      classroomId: z.number(),
    })).query(async ({ input }) => {
      const database = await getDb();
      if (!database) return { classroom: null, entries: [] };
      const [classroom] = await database.select().from(classrooms).where(eq(classrooms.id, input.classroomId));
      if (!classroom) return { classroom: null, entries: [] };
      const rows = await database.select({
        id: schedules.id,
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
        courseName: courses.name,
        courseSubject: courses.subject,
        courseGrade: courses.grade,
        teacherName: teachers.name,
        teacherBranch: teachers.branch,
      }).from(schedules)
        .innerJoin(courses, eq(schedules.courseId, courses.id))
        .innerJoin(teachers, eq(schedules.teacherId, teachers.id))
        .where(and(eq(schedules.semester, input.semester), eq(schedules.classroomId, input.classroomId), isNull(schedules.deletedAt), sql`${schedules.status} != 'cancelled'`));
      return { classroom: { id: classroom.id, name: classroom.name, branch: classroom.branch, capacity: classroom.capacity }, entries: rows };
    }),
});
