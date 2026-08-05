/**
 * AI Auto-Scheduler: Backtracking Constraint Solver
 * 
 * Hard constraints:
 * - No teacher double-booking (same teacher, same time slot)
 * - No classroom double-booking (same classroom, same time slot)
 * 
 * Soft constraints:
 * - Classroom capacity >= course required capacity
 * - Compact scheduling (minimize gaps between classes)
 */

export interface ScheduleRequest {
  courseId: number;
  teacherId: number;
  duration: number; // minutes
  requiredCapacity: number;
}

export interface TimeSlot {
  dayOfWeek: number; // 1-7
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
}

export interface ClassroomInfo {
  id: number;
  capacity: number;
  name: string;
}

export interface ExistingSchedule {
  teacherId: number;
  classroomId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface ScheduleResult {
  courseId: number;
  teacherId: number;
  classroomId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

// Available time slots (Mon-Fri, typical class periods)
const DEFAULT_TIME_SLOTS: TimeSlot[] = [];
for (let day = 1; day <= 6; day++) {
  const periods = [
    { start: "09:00", end: "10:30" },
    { start: "10:40", end: "12:10" },
    { start: "13:30", end: "15:00" },
    { start: "15:10", end: "16:40" },
    { start: "17:00", end: "18:30" },
    { start: "18:40", end: "20:10" },
    { start: "20:20", end: "21:50" },
  ];
  for (const p of periods) {
    DEFAULT_TIME_SLOTS.push({ dayOfWeek: day, startTime: p.start, endTime: p.end });
  }
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function hasTimeOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  return timeToMinutes(s1) < timeToMinutes(e2) && timeToMinutes(e1) > timeToMinutes(s2);
}

export function solveSchedule(
  requests: ScheduleRequest[],
  classrooms: ClassroomInfo[],
  existingSchedules: ExistingSchedule[],
  timeSlots: TimeSlot[] = DEFAULT_TIME_SLOTS
): { success: boolean; results: ScheduleResult[]; unscheduled: number[] } {
  const results: ScheduleResult[] = [];
  const occupied: ExistingSchedule[] = [...existingSchedules];
  const unscheduled: number[] = [];

  // Sort requests by constraints (most constrained first - MRV heuristic)
  const sortedRequests = [...requests].sort((a, b) => b.requiredCapacity - a.requiredCapacity);

  function isTeacherAvailable(teacherId: number, day: number, start: string, end: string): boolean {
    return !occupied.some(
      s => s.teacherId === teacherId && s.dayOfWeek === day && hasTimeOverlap(s.startTime, s.endTime, start, end)
    );
  }

  function isClassroomAvailable(classroomId: number, day: number, start: string, end: string): boolean {
    return !occupied.some(
      s => s.classroomId === classroomId && s.dayOfWeek === day && hasTimeOverlap(s.startTime, s.endTime, start, end)
    );
  }

  function backtrack(index: number): boolean {
    if (index >= sortedRequests.length) return true;

    const req = sortedRequests[index];
    
    // Filter classrooms by capacity (soft constraint made hard for quality)
    const suitableClassrooms = classrooms.filter(c => c.capacity >= req.requiredCapacity);
    if (suitableClassrooms.length === 0) {
      // Fallback: try any classroom
      suitableClassrooms.push(...classrooms);
    }

    for (const slot of timeSlots) {
      if (!isTeacherAvailable(req.teacherId, slot.dayOfWeek, slot.startTime, slot.endTime)) continue;

      for (const classroom of suitableClassrooms) {
        if (!isClassroomAvailable(classroom.id, slot.dayOfWeek, slot.startTime, slot.endTime)) continue;

        // Place this schedule
        const entry: ExistingSchedule = {
          teacherId: req.teacherId,
          classroomId: classroom.id,
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
        };
        occupied.push(entry);
        results.push({
          courseId: req.courseId,
          teacherId: req.teacherId,
          classroomId: classroom.id,
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
        });

        if (backtrack(index + 1)) return true;

        // Backtrack
        occupied.pop();
        results.pop();
      }
    }

    // Could not schedule this request
    unscheduled.push(req.courseId);
    return backtrack(index + 1);
  }

  backtrack(0);

  return { success: unscheduled.length === 0, results, unscheduled };
}
