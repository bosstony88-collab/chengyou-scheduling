import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import * as db from "../db";

export const schedulePreCheckRouter = router({
    run: protectedProcedure.input(z.object({ semester: z.string() })).mutation(async ({ input }) => {
      const data = await db.getSchedulePreCheckData(input.semester);
      // Analyze conflicts, overloads, capacity issues
      const issues: { type: string; severity: 'error' | 'warning' | 'info'; message: string; details?: string }[] = [];
      
      // 1. Teacher time conflicts
      const teacherSlots = new Map<number, { day: number; start: string; end: string; course: string }[]>();
      for (const s of data.schedules) {
        const slots = teacherSlots.get(s.teacherId) ?? [];
        slots.push({ day: s.dayOfWeek, start: s.startTime, end: s.endTime, course: s.courseName });
        teacherSlots.set(s.teacherId, slots);
      }
      Array.from(teacherSlots.entries()).forEach(([tid, slots]) => {
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            if (slots[i].day === slots[j].day && slots[i].start < slots[j].end && slots[i].end > slots[j].start) {
              const teacher = data.teachers.find(t => t.id === tid);
              issues.push({ type: 'conflict', severity: 'error', message: `教師衝堂：${teacher?.name}`, details: `${slots[i].course} vs ${slots[j].course} (週${slots[i].day} ${slots[i].start}-${slots[i].end})` });
            }
          }
        }
      });
      
      // 2. Classroom conflicts
      const roomSlots = new Map<number, { day: number; start: string; end: string; course: string }[]>();
      for (const s of data.schedules) {
        const slots = roomSlots.get(s.classroomId) ?? [];
        slots.push({ day: s.dayOfWeek, start: s.startTime, end: s.endTime, course: s.courseName });
        roomSlots.set(s.classroomId, slots);
      }
      Array.from(roomSlots.entries()).forEach(([rid, slots]) => {
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            if (slots[i].day === slots[j].day && slots[i].start < slots[j].end && slots[i].end > slots[j].start) {
              const room = data.classrooms.find(c => c.id === rid);
              issues.push({ type: 'conflict', severity: 'error', message: `教室衝堂：${room?.name}`, details: `${slots[i].course} vs ${slots[j].course}` });
            }
          }
        }
      });
      
      // 3. Teacher overload (>20 hours/week)
      Array.from(teacherSlots.entries()).forEach(([tid, slots]) => {
        let totalMinutes = 0;
        for (const s of slots) {
          const [sh, sm] = s.start.split(':').map(Number);
          const [eh, em] = s.end.split(':').map(Number);
          totalMinutes += (eh * 60 + em) - (sh * 60 + sm);
        }
        if (totalMinutes > 1200) { // 20 hours
          const teacher = data.teachers.find(t => t.id === tid);
          issues.push({ type: 'overload', severity: 'warning', message: `教師超載：${teacher?.name}`, details: `週授課 ${(totalMinutes / 60).toFixed(1)} 小時（超過 20h 上限）` });
        }
      });
      
      // 4. Capacity issues
      for (const s of data.schedules) {
        if (s.courseEnrolled && s.classroomCapacity && s.courseEnrolled > s.classroomCapacity) {
          issues.push({ type: 'capacity', severity: 'warning', message: `容量不足：${s.courseName}`, details: `已註冊 ${s.courseEnrolled} 人，教室容量 ${s.classroomCapacity} 人` });
        }
      }
      
      // 5. Unassigned teachers (active but no schedule)
      const scheduledTeacherIds = new Set(data.schedules.map(s => s.teacherId));
      const unassigned = data.teachers.filter(t => !scheduledTeacherIds.has(t.id));
      if (unassigned.length > 0) {
        issues.push({ type: 'idle', severity: 'info', message: `${unassigned.length} 位教師未排課`, details: unassigned.map(t => t.name).join(', ') });
      }
      
      return {
        semester: input.semester,
        totalSchedules: data.schedules.length,
        totalTeachers: data.teachers.length,
        totalClassrooms: data.classrooms.length,
        issues,
        summary: { errors: issues.filter(i => i.severity === 'error').length, warnings: issues.filter(i => i.severity === 'warning').length, info: issues.filter(i => i.severity === 'info').length },
      };
    }),
});
