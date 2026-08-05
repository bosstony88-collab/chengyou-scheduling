/**
 * 排課「完備性體檢」——主任發布/發確認信前的一鍵總檢核
 *
 * 【解決什麼問題】
 * create 路徑雖已擋衝突，但「批次匯入 / 複製到多月 / 舊資料」會繞過那道檢查，
 * 所以整份資料仍可能存在：三要素缺漏、時間格式錯誤、起訖顛倒、教師/教室撞課。
 * 主任需要「一個數字、一份報告」來確認整學期課表真的乾淨，才敢發確認信或公告。
 *
 * 本模組為純函式（不依賴 DB），吃 join 後的排課列，輸出完整體檢報告。
 * 放置位置：server/integrityCheck.ts
 */
import { validateTimeFields, HHMM_REGEX } from "../shared/scheduleValidation";

export interface IntegrityRow {
  id: number;
  courseId: number | null;
  teacherId: number | null;
  classroomId: number | null;
  dayOfWeek: number | null;
  startTime: string | null;
  endTime: string | null;
  courseName?: string | null;
  teacherName?: string | null;
  classroomName?: string | null;
  courseBranch?: string | null;
  classroomBranch?: string | null;
  enrolledCount?: number | null;
  classroomCapacity?: number | null;
}

export interface IntegrityIssue {
  id: number;
  label: string;                 // 這筆課的可讀標籤
  kind: "missing" | "time" | "teacher_conflict" | "classroom_conflict" | "capacity";
  hard: boolean;                 // true=必須修正；false=軟性提醒
  message: string;
}

export interface IntegrityReport {
  clean: boolean;                // 沒有任何 hard 問題才為 true
  total: number;
  summary: {
    missing: number;             // 三要素缺漏
    invalidTime: number;         // 時間格式/起訖錯誤
    teacherConflicts: number;
    classroomConflicts: number;
    capacityWarnings: number;
    hardTotal: number;           // 必須修正的問題總數
  };
  issues: IntegrityIssue[];
}

function labelOf(r: IntegrityRow): string {
  return `${r.courseName ?? `課程#${r.courseId}`}（${r.teacherName ?? "?"} / ${r.classroomName ?? "?"} / 週${r.dayOfWeek ?? "?"} ${r.startTime ?? "?"}-${r.endTime ?? "?"}）`;
}

/** 兩筆是否時段重疊（需時間為合法 HH:mm 才可靠比較） */
function overlaps(a: IntegrityRow, b: IntegrityRow): boolean {
  if (a.dayOfWeek !== b.dayOfWeek) return false;
  if (!a.startTime || !a.endTime || !b.startTime || !b.endTime) return false;
  if (![a.startTime, a.endTime, b.startTime, b.endTime].every((t) => HHMM_REGEX.test(t!))) return false;
  return a.startTime! < b.endTime! && a.endTime! > b.startTime!;
}

/**
 * @param rows       目標學期（可再限定分校）的 join 後排課列
 * @param allRows    全學期所有排課（教師衝突需跨分校全域比對）；預設同 rows
 */
export function computeIntegrity(rows: IntegrityRow[], allRows: IntegrityRow[] = rows): IntegrityReport {
  const issues: IntegrityIssue[] = [];
  let missing = 0, invalidTime = 0, teacherConflicts = 0, classroomConflicts = 0, capacityWarnings = 0;

  for (const r of rows) {
    const label = labelOf(r);

    // ① 三要素完備（防禦性；schema 為 NOT NULL，但 join 後仍可能孤兒參照）
    const miss: string[] = [];
    if (!r.teacherId || !r.teacherName) miss.push("老師");
    if (r.dayOfWeek == null || !r.startTime || !r.endTime) miss.push("上課時間");
    if (!r.classroomId || !r.classroomName) miss.push("教室");
    if (!r.courseId || !r.courseName) miss.push("課程");
    if (miss.length) {
      missing++;
      issues.push({ id: r.id, label, kind: "missing", hard: true, message: `缺少：${miss.join("、")}` });
    }

    // ② 上課時間格式與起訖
    if (r.startTime && r.endTime) {
      const errs = validateTimeFields(r.startTime, r.endTime);
      if (errs.length) {
        invalidTime++;
        issues.push({ id: r.id, label, kind: "time", hard: true, message: errs.join("；") });
      }
    }

    // ③ 教師衝突（跨分校全域）
    const tOv = allRows.filter((o) => o.id !== r.id && o.teacherId === r.teacherId && overlaps(r, o));
    for (const o of tOv) {
      teacherConflicts++;
      issues.push({ id: r.id, label, kind: "teacher_conflict", hard: true, message: `教師 ${r.teacherName} 此時段已排有「${o.courseName ?? `課程#${o.courseId}`}」` });
    }

    // ④ 教室衝突（分校內）
    const cOv = allRows.filter((o) => o.id !== r.id && o.classroomId === r.classroomId && overlaps(r, o));
    for (const o of cOv) {
      classroomConflicts++;
      issues.push({ id: r.id, label, kind: "classroom_conflict", hard: true, message: `教室 ${r.classroomName} 此時段已排有「${o.courseName ?? `課程#${o.courseId}`}」` });
    }

    // ⑤ 容量（軟性）
    if (r.enrolledCount && r.classroomCapacity && r.enrolledCount > r.classroomCapacity) {
      capacityWarnings++;
      issues.push({ id: r.id, label, kind: "capacity", hard: false, message: `預期 ${r.enrolledCount} 人 > 教室容量 ${r.classroomCapacity}` });
    }
  }

  const hardTotal = missing + invalidTime + teacherConflicts + classroomConflicts;
  return {
    clean: hardTotal === 0,
    total: rows.length,
    summary: { missing, invalidTime, teacherConflicts, classroomConflicts, capacityWarnings, hardTotal },
    issues,
  };
}
