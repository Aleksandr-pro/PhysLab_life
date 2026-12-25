import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import type { SubmissionData } from "@/lib/map-types";

// Таблицы имеют префикс gp_: база D1 может уже содержать таблицы прежнего приложения.
// Все даты хранятся как миллисекунды Unix (integer), булевы — 0/1.

const nowMs = sql`(unixepoch() * 1000)`;

export const classes = sqliteTable(
  "gp_classes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    grade: integer("grade").notNull(),
    letter: text("letter").notNull(),
  },
  (t) => [unique("gp_classes_grade_letter_uq").on(t.grade, t.letter)],
);

export const users = sqliteTable(
  "gp_users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    login: text("login").notNull().unique("gp_users_login_uq"),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["admin", "teacher", "student"] }).notNull(),
    fullName: text("full_name").notNull(),
    classId: integer("class_id").references(() => classes.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(nowMs),
  },
  (t) => [index("gp_users_class_idx").on(t.classId)],
);

export const sessions = sqliteTable(
  "gp_sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("gp_sessions_user_idx").on(t.userId)],
);

export const teacherClasses = sqliteTable(
  "gp_teacher_classes",
  {
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    classId: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.teacherId, t.classId] })],
);

export const assignments = sqliteTable(
  "gp_assignments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    teacherId: integer("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    classId: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    subject: text("subject").notNull().default("geography"),
    title: text("title").notNull(),
    workType: text("work_type", { enum: ["homework", "practical", "lab"] }).notNull(),
    mapRegion: text("map_region", { enum: ["world", "kz"] }).notNull(),
    mapTheme: text("map_theme", { enum: ["contour", "physical", "political", "climate", "zones", "economic"] }).notNull(),
    showLabels: integer("show_labels", { mode: "boolean" }).notNull().default(false),
    instructions: text("instructions").notNull().default(""),
    tasks: text("tasks", { mode: "json" }).$type<string[]>().notNull().default([]),
    assignedDate: text("assigned_date").notNull(),
    dueDate: text("due_date").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(nowMs),
  },
  (t) => [index("gp_assignments_class_date_idx").on(t.classId, t.assignedDate)],
);

export const submissions = sqliteTable(
  "gp_submissions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    assignmentId: integer("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["draft", "submitted", "returned", "graded"] }).notNull().default("draft"),
    data: text("data", { mode: "json" }).$type<SubmissionData>().notNull(),
    grade: integer("grade"),
    comment: text("comment").notNull().default(""),
    submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
    gradedAt: integer("graded_at", { mode: "timestamp_ms" }),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(nowMs),
  },
  (t) => [unique("gp_submissions_assignment_student_uq").on(t.assignmentId, t.studentId)],
);
