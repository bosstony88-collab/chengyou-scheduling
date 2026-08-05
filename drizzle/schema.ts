import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, json } from "drizzle-orm/mysql-core";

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
