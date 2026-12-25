import { boolean, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, unique } from "drizzle-orm/pg-core";
import type { SubmissionData } from "@/lib/map-types";

export const classes = pgTable(
  "classes",
  {
    id: serial("id").primaryKey(),
    grade: integer("grade").notNull(),
    letter: text("letter").notNull(),
  },
  (t) => [unique().on(t.grade, t.letter)],
);

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    login: text("login").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["admin", "teacher", "student"] }).notNull(),
    fullName: text("full_name").notNull(),
    classId: integer("class_id").references(() => classes.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("users_class_idx").on(t.classId)],
);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const teacherClasses = pgTable(
  "teacher_classes",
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

export const assignments = pgTable(
  "assignments",
  {
    id: serial("id").primaryKey(),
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
    showLabels: boolean("show_labels").notNull().default(false),
    instructions: text("instructions").notNull().default(""),
    tasks: jsonb("tasks").$type<string[]>().notNull().default([]),
    assignedDate: date("assigned_date", { mode: "string" }).notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("assignments_class_date_idx").on(t.classId, t.assignedDate)],
);

export const submissions = pgTable(
  "submissions",
  {
    id: serial("id").primaryKey(),
    assignmentId: integer("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["draft", "submitted", "returned", "graded"] }).notNull().default("draft"),
    data: jsonb("data").$type<SubmissionData>().notNull(),
    grade: integer("grade"),
    comment: text("comment").notNull().default(""),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique().on(t.assignmentId, t.studentId)],
);
