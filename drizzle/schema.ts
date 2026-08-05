import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, json, double, uniqueIndex } from "drizzle-orm/mysql-core";

// ─── 用戶表 ───────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["super_admin", "hr_admin", "scheduler_admin", "teacher", "parent", "user"]).default("user").notNull(),
  avatarUrl: text("avatarUrl"),
  phone: varchar("phone", { length: 32 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── 教師表 ───────────────────────────────────────────────
export const teachers = mysqlTable("teachers", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id),
  name: varchar("name", { length: 128 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 32 }),
  department: mysqlEnum("department", ["junior_high", "senior_high", "english", "elementary", "other"]).default("junior_high").notNull(),
  subjects: json("subjects").$type<string[]>(),
  hourlyRate: int("hourlyRate"),
  rateEstimated: boolean("rateEstimated").default(false),
  status: mysqlEnum("status", ["active", "inactive", "on_leave"]).default("active").notNull(),
  branch: varchar("branch", { length: 64 }),
  deletedAt: timestamp("deletedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Teacher = typeof teachers.$inferSelect;
export type InsertTeacher = typeof teachers.$inferInsert;

// ─── 課程表 ───────────────────────────────────────────────
export const courses = mysqlTable("courses", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  subject: varchar("subject", { length: 128 }).notNull(),
  grade: varchar("grade", { length: 64 }),
  department: mysqlEnum("department", ["junior_high", "senior_high", "english", "elementary", "other"]).default("junior_high").notNull(),
  duration: int("duration").default(90).notNull(), // minutes
  requiredCapacity: int("requiredCapacity").default(30),
  branch: varchar("branch", { length: 64 }),
  enrolledCount: int("enrolledCount").default(0),
  minEnrollment: int("minEnrollment"),
  isActive: boolean("isActive").default(true).notNull(),
  deletedAt: timestamp("deletedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Course = typeof courses.$inferSelect;
export type InsertCourse = typeof courses.$inferInsert;

// ─── 教室表 ───────────────────────────────────────────────
export const classrooms = mysqlTable("classrooms", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  capacity: int("capacity").default(40).notNull(),
  branch: varchar("branch", { length: 64 }),
  floor: varchar("floor", { length: 16 }),
  equipment: json("equipment").$type<string[]>(),
  isActive: boolean("isActive").default(true).notNull(),
  /** 選填，設定後老師打卡時會做地理圍籬檢查；null = 不強制檢查地點 */
  latitude: double("latitude"),
  longitude: double("longitude"),
  deletedAt: timestamp("deletedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Classroom = typeof classrooms.$inferSelect;
export type InsertClassroom = typeof classrooms.$inferInsert;

// ─── 排課表 ───────────────────────────────────────────────
export const schedules = mysqlTable("schedules", {
  id: int("id").autoincrement().primaryKey(),
  courseId: int("courseId").references(() => courses.id).notNull(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  classroomId: int("classroomId").references(() => classrooms.id).notNull(),
  dayOfWeek: int("dayOfWeek").notNull(), // 1=Mon, 7=Sun
  startTime: varchar("startTime", { length: 8 }).notNull(), // HH:mm
  endTime: varchar("endTime", { length: 8 }).notNull(), // HH:mm
  semester: varchar("semester", { length: 32 }).notNull(), // e.g. "114-2"
  status: mysqlEnum("status", ["draft", "confirmed", "cancelled"]).default("draft").notNull(),
  createdBy: int("createdBy").references(() => users.id),
  deletedAt: timestamp("deletedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Schedule = typeof schedules.$inferSelect;
export type InsertSchedule = typeof schedules.$inferInsert;

// ─── 排課確認表 ───────────────────────────────────────────
export const scheduleConfirmations = mysqlTable("schedule_confirmations", {
  id: int("id").autoincrement().primaryKey(),
  scheduleId: int("scheduleId").references(() => schedules.id).notNull(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  token: varchar("token", { length: 128 }).notNull().unique(),
  status: mysqlEnum("status", ["pending", "confirmed", "disputed"]).default("pending").notNull(),
  disputeReason: text("disputeReason"),
  emailSentAt: timestamp("emailSentAt"),
  respondedAt: timestamp("respondedAt"),
  reminderCount: int("reminderCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ScheduleConfirmation = typeof scheduleConfirmations.$inferSelect;
export type InsertScheduleConfirmation = typeof scheduleConfirmations.$inferInsert;

// ─── 候選人表 ───────────────────────────────────────────────
export const candidates = mysqlTable("candidates", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 32 }),
  position: varchar("position", { length: 128 }),
  stage: mysqlEnum("stage", ["applied", "screening", "interview", "offer", "hired", "rejected"]).default("applied").notNull(),
  resumeUrl: text("resumeUrl"),
  notes: text("notes"),
  referredBy: varchar("referredBy", { length: 128 }),
  branch: varchar("branch", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Candidate = typeof candidates.$inferSelect;
export type InsertCandidate = typeof candidates.$inferInsert;

// ─── 面試評分表 ───────────────────────────────────────────
export const interviewScores = mysqlTable("interview_scores", {
  id: int("id").autoincrement().primaryKey(),
  candidateId: int("candidateId").references(() => candidates.id).notNull(),
  interviewerId: int("interviewerId").references(() => users.id).notNull(),
  transcript: text("transcript"),
  rubricScores: json("rubricScores").$type<Record<string, number>>(),
  llmDraft: text("llmDraft"),
  finalScore: int("finalScore"),
  comments: text("comments"),
  status: mysqlEnum("status", ["draft", "llm_generated", "reviewed", "submitted"]).default("draft").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type InterviewScore = typeof interviewScores.$inferSelect;
export type InsertInterviewScore = typeof interviewScores.$inferInsert;

// ─── 學生表 ───────────────────────────────────────────────
export const students = mysqlTable("students", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  grade: varchar("grade", { length: 32 }),
  branch: varchar("branch", { length: 64 }),
  parentId: int("parentId").references(() => users.id),
  enrolledCourses: json("enrolledCourses").$type<number[]>(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Student = typeof students.$inferSelect;
export type InsertStudent = typeof students.$inferInsert;

// ─── 出席記錄表 ───────────────────────────────────────────
export const attendance = mysqlTable("attendance", {
  id: int("id").autoincrement().primaryKey(),
  studentId: int("studentId").references(() => students.id).notNull(),
  scheduleId: int("scheduleId").references(() => schedules.id).notNull(),
  date: timestamp("date").notNull(),
  status: mysqlEnum("status", ["present", "absent", "late", "excused"]).default("present").notNull(),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Attendance = typeof attendance.$inferSelect;
export type InsertAttendance = typeof attendance.$inferInsert;

// ─── 教師評語表 ───────────────────────────────────────────
export const teacherComments = mysqlTable("teacher_comments", {
  id: int("id").autoincrement().primaryKey(),
  studentId: int("studentId").references(() => students.id).notNull(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  courseId: int("courseId").references(() => courses.id),
  content: text("content").notNull(),
  semester: varchar("semester", { length: 32 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TeacherComment = typeof teacherComments.$inferSelect;
export type InsertTeacherComment = typeof teacherComments.$inferInsert;

// ─── 稽核日誌表 ───────────────────────────────────────────
export const auditLogs = mysqlTable("audit_logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id),
  action: varchar("action", { length: 128 }).notNull(),
  entity: varchar("entity", { length: 64 }).notNull(),
  entityId: int("entityId"),
  details: json("details").$type<Record<string, unknown>>(),
  ipAddress: varchar("ipAddress", { length: 64 }),
  userAgent: text("userAgent"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = typeof auditLogs.$inferInsert;

// ─── 教師鐘點費率（歷史區間，費率調整不影響過去月份已結算的金額） ─────
export const teacherRates = mysqlTable("teacher_rates", {
  id: int("id").autoincrement().primaryKey(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  /** null = 該老師的預設費率，適用所有課程；有值 = 只適用該課程 */
  courseId: int("courseId").references(() => courses.id),
  ratePerSession: int("ratePerSession").notNull(),
  effectiveFrom: timestamp("effectiveFrom").notNull(),
  /** null = 目前生效中 */
  effectiveTo: timestamp("effectiveTo"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TeacherRate = typeof teacherRates.$inferSelect;
export type InsertTeacherRate = typeof teacherRates.$inferInsert;

// ─── 教師打卡記錄（每筆對應排課表某一天的實際發生場次） ─────────
export const teacherClockRecords = mysqlTable("teacher_clock_records", {
  id: int("id").autoincrement().primaryKey(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  scheduleId: int("scheduleId").references(() => schedules.id).notNull(),
  /** 這堂課實際發生的日期（schedules 是週期性範本，這裡才是具體哪一天） */
  classDate: timestamp("classDate").notNull(),
  clockInAt: timestamp("clockInAt"),
  clockInLat: double("clockInLat"),
  clockInLng: double("clockInLng"),
  clockInAccuracyM: int("clockInAccuracyM"),
  clockInDeviceId: varchar("clockInDeviceId", { length: 128 }),
  clockOutAt: timestamp("clockOutAt"),
  clockOutLat: double("clockOutLat"),
  clockOutLng: double("clockOutLng"),
  clockOutDeviceId: varchar("clockOutDeviceId", { length: 128 }),
  /** pending: 剛打卡未覆核 / verified: 計入結算 / flagged: 有異常待主任覆核 / rejected: 主任判定不計入 */
  status: mysqlEnum("status", ["pending", "verified", "flagged", "rejected"]).default("pending").notNull(),
  /** geofence_fail | new_device | late | early_leave | no_clockout | out_of_window */
  flagReason: varchar("flagReason", { length: 32 }),
  verifiedBy: int("verifiedBy").references(() => users.id),
  verifiedAt: timestamp("verifiedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  // 同一堂排定課同一天最多一筆打卡記錄——擋住重複打卡灌水結算次數的資料層防線，
  // 不只靠應用層邏輯（應用層也會擋，這是雙重保險，資料完整性不該只靠 app code）。
  uniqueSchedulePerDate: uniqueIndex("teacher_clock_records_schedule_date_unique").on(table.scheduleId, table.classDate),
}));

export type TeacherClockRecord = typeof teacherClockRecords.$inferSelect;
export type InsertTeacherClockRecord = typeof teacherClockRecords.$inferInsert;

// ─── 薪資結算批次（每分校每月一批，核准後鎖定不可再改） ─────────
export const payrollRuns = mysqlTable("payroll_runs", {
  id: int("id").autoincrement().primaryKey(),
  branch: varchar("branch", { length: 64 }),
  periodYear: int("periodYear").notNull(),
  periodMonth: int("periodMonth").notNull(),
  status: mysqlEnum("status", ["draft", "reviewing", "approved", "paid"]).default("draft").notNull(),
  generatedAt: timestamp("generatedAt").defaultNow().notNull(),
  approvedBy: int("approvedBy").references(() => users.id),
  approvedAt: timestamp("approvedAt"),
  totalAmount: int("totalAmount").default(0).notNull(),
});

export type PayrollRun = typeof payrollRuns.$inferSelect;
export type InsertPayrollRun = typeof payrollRuns.$inferInsert;

// ─── 薪資結算明細（每批次每老師一筆） ───────────────────────────
export const payrollLineItems = mysqlTable("payroll_line_items", {
  id: int("id").autoincrement().primaryKey(),
  payrollRunId: int("payrollRunId").references(() => payrollRuns.id).notNull(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  sessionCount: int("sessionCount").default(0).notNull(),
  /** 結算當下的費率快照，之後費率再調整不會回溯改變已結算月份 */
  ratePerSession: int("ratePerSession").notNull(),
  subtotal: int("subtotal").notNull(),
  /** 主任覆核調整金額（可正可負），必須搭配 adjustmentReason */
  adjustment: int("adjustment").default(0).notNull(),
  adjustmentReason: text("adjustmentReason"),
  finalAmount: int("finalAmount").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PayrollLineItem = typeof payrollLineItems.$inferSelect;
export type InsertPayrollLineItem = typeof payrollLineItems.$inferInsert;

// ─── 教師合約（電子簽署，內部留存等級，非對外具強法律效力簽章） ─────
export const teacherContracts = mysqlTable("teacher_contracts", {
  id: int("id").autoincrement().primaryKey(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  contractType: varchar("contractType", { length: 32 }).notNull(),
  fileUrl: text("fileUrl"),
  startDate: timestamp("startDate"),
  endDate: timestamp("endDate"),
  status: mysqlEnum("status", ["draft", "pending_signature", "signed", "terminated"]).default("draft").notNull(),
  signedAt: timestamp("signedAt"),
  signatureName: varchar("signatureName", { length: 128 }),
  signatureIp: varchar("signatureIp", { length: 64 }),
  signatureUserAgent: text("signatureUserAgent"),
  createdBy: int("createdBy").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TeacherContract = typeof teacherContracts.$inferSelect;
export type InsertTeacherContract = typeof teacherContracts.$inferInsert;

// ─── 教師證照（到期日獨立計算，不存快取狀態避免資料過期） ─────────
export const teacherCertificates = mysqlTable("teacher_certificates", {
  id: int("id").autoincrement().primaryKey(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  certType: varchar("certType", { length: 64 }).notNull(),
  certNumber: varchar("certNumber", { length: 128 }),
  issuedDate: timestamp("issuedDate"),
  expiryDate: timestamp("expiryDate"),
  fileUrl: text("fileUrl"),
  /** 僅代表人資是否已核實這張證照的真偽，到期與否一律用 expiryDate 現算，不存快取狀態 */
  verificationStatus: mysqlEnum("verificationStatus", ["pending_verification", "verified", "rejected"]).default("pending_verification").notNull(),
  verifiedBy: int("verifiedBy").references(() => users.id),
  verifiedAt: timestamp("verifiedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TeacherCertificate = typeof teacherCertificates.$inferSelect;
export type InsertTeacherCertificate = typeof teacherCertificates.$inferInsert;

// ─── 教學評鑑（雙向留痕：評鑑人打分 + 老師可回覆） ───────────────
export const teacherEvaluations = mysqlTable("teacher_evaluations", {
  id: int("id").autoincrement().primaryKey(),
  teacherId: int("teacherId").references(() => teachers.id).notNull(),
  evaluatorId: int("evaluatorId").references(() => users.id).notNull(),
  period: varchar("period", { length: 32 }).notNull(),
  rubricScores: json("rubricScores").$type<Record<string, number>>(),
  finalScore: int("finalScore"),
  comments: text("comments"),
  status: mysqlEnum("status", ["draft", "submitted", "acknowledged"]).default("draft").notNull(),
  teacherResponse: text("teacherResponse"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type TeacherEvaluation = typeof teacherEvaluations.$inferSelect;
export type InsertTeacherEvaluation = typeof teacherEvaluations.$inferInsert;
