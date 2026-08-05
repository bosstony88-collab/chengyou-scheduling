/**
 * 排課三要素驗證（老師・上課時間・教室）——共用 zod 結構
 *
 * 【為什麼需要】
 * 現行系統的 startTime / endTime 只是 z.string()，沒有格式與起訖驗證。
 * 而衝突偵測（db.checkConflict 與 SchedulePreCheck）是用「字串比較」判斷時間重疊：
 *     startTime < endTime  且  endTime > startTime
 * 這種比較只有在時間為「零填充 24 小時制 HH:mm」時才正確。
 * 一旦有人輸入 "9:00"（非零填充）或匯入非標準格式，字串比較會失效：
 *     "9:00" > "10:00"  （字典序，錯誤！）
 * → 衝突偵測會「靜默失效」，主任以為零衝突、實際上撞課。
 *
 * 本檔提供單一事實來源（single source of truth）的時間驗證，供前後端共用，
 * 從根源保證「上課時間」這一要素永遠完備且可正確比較。
 *
 * 放置位置：shared/scheduleValidation.ts
 */
import { z } from "zod";

/** 零填充 24 小時制 HH:mm（00:00 ~ 23:59） */
export const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 單一時間欄位：必須是 HH:mm 且零填充 */
export const timeString = z
  .string()
  .regex(HHMM_REGEX, "時間格式須為 24 小時制 HH:mm（例如 09:00、18:30），且需零填充");

/** 星期：1=週一 … 7=週日 */
export const dayOfWeek = z.number().int().min(1).max(7);

/**
 * 三要素 + 時段的完整驗證（含起訖檢查）。
 * 用 superRefine 確保 endTime 嚴格大於 startTime。
 */
export const scheduleCoreInput = z
  .object({
    courseId: z.number().int().positive(),
    teacherId: z.number().int().positive(),      // ① 老師
    classroomId: z.number().int().positive(),    // ③ 教室
    dayOfWeek,                                    // ② 上課時間（星期）
    startTime: timeString,                        // ② 上課時間（起）
    endTime: timeString,                          // ② 上課時間（訖）
    semester: z.string().min(1),
  })
  .superRefine((v, ctx) => {
    if (v.startTime >= v.endTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endTime"],
        message: "結束時間必須晚於開始時間",
      });
    }
  });

/** 純工具：驗證單筆時段是否完備（給批次體檢用，回傳錯誤原因陣列） */
export function validateTimeFields(startTime: string, endTime: string): string[] {
  const errors: string[] = [];
  if (!HHMM_REGEX.test(startTime)) errors.push(`開始時間「${startTime}」格式錯誤（須 HH:mm 零填充）`);
  if (!HHMM_REGEX.test(endTime)) errors.push(`結束時間「${endTime}」格式錯誤（須 HH:mm 零填充）`);
  if (HHMM_REGEX.test(startTime) && HHMM_REGEX.test(endTime) && startTime >= endTime) {
    errors.push(`結束時間（${endTime}）須晚於開始時間（${startTime}）`);
  }
  return errors;
}

/** 把可能非零填充的時間正規化成 HH:mm（供匯入前清洗）。無法解析則原樣回傳。 */
export function normalizeTime(t: string): string {
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(t.trim());
  if (!m) return t;
  const hh = String(Math.min(23, parseInt(m[1], 10))).padStart(2, "0");
  const mm = String(Math.min(59, parseInt(m[2], 10))).padStart(2, "0");
  return `${hh}:${mm}`;
}
