// Схема базы D1 в виде идемпотентных выражений (IF NOT EXISTS).
// Применяется автоматически при первом обращении к базе в каждом экземпляре Worker.
// Источник — src/db/schema.ts. При изменении схемы: npx drizzle-kit generate --dialect sqlite,
// затем добавить IF NOT EXISTS в CREATE-выражения и обновить этот список.
export const DDL: readonly string[] = [
  "CREATE TABLE IF NOT EXISTS `gp_assignments` (\n\t`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,\n\t`teacher_id` integer NOT NULL,\n\t`class_id` integer NOT NULL,\n\t`subject` text DEFAULT 'geography' NOT NULL,\n\t`title` text NOT NULL,\n\t`work_type` text NOT NULL,\n\t`map_region` text NOT NULL,\n\t`map_theme` text NOT NULL,\n\t`show_labels` integer DEFAULT false NOT NULL,\n\t`instructions` text DEFAULT '' NOT NULL,\n\t`tasks` text DEFAULT '[]' NOT NULL,\n\t`assigned_date` text NOT NULL,\n\t`due_date` text NOT NULL,\n\t`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,\n\tFOREIGN KEY (`teacher_id`) REFERENCES `gp_users`(`id`) ON UPDATE no action ON DELETE cascade,\n\tFOREIGN KEY (`class_id`) REFERENCES `gp_classes`(`id`) ON UPDATE no action ON DELETE cascade\n);",
  "CREATE INDEX IF NOT EXISTS `gp_assignments_class_date_idx` ON `gp_assignments` (`class_id`,`assigned_date`);",
  "CREATE TABLE IF NOT EXISTS `gp_classes` (\n\t`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,\n\t`grade` integer NOT NULL,\n\t`letter` text NOT NULL\n);",
  "CREATE UNIQUE INDEX IF NOT EXISTS `gp_classes_grade_letter_uq` ON `gp_classes` (`grade`,`letter`);",
  "CREATE TABLE IF NOT EXISTS `gp_sessions` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` integer NOT NULL,\n\t`expires_at` integer NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `gp_users`(`id`) ON UPDATE no action ON DELETE cascade\n);",
  "CREATE INDEX IF NOT EXISTS `gp_sessions_user_idx` ON `gp_sessions` (`user_id`);",
  "CREATE TABLE IF NOT EXISTS `gp_submissions` (\n\t`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,\n\t`assignment_id` integer NOT NULL,\n\t`student_id` integer NOT NULL,\n\t`status` text DEFAULT 'draft' NOT NULL,\n\t`data` text NOT NULL,\n\t`grade` integer,\n\t`comment` text DEFAULT '' NOT NULL,\n\t`submitted_at` integer,\n\t`graded_at` integer,\n\t`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,\n\tFOREIGN KEY (`assignment_id`) REFERENCES `gp_assignments`(`id`) ON UPDATE no action ON DELETE cascade,\n\tFOREIGN KEY (`student_id`) REFERENCES `gp_users`(`id`) ON UPDATE no action ON DELETE cascade\n);",
  "CREATE UNIQUE INDEX IF NOT EXISTS `gp_submissions_assignment_student_uq` ON `gp_submissions` (`assignment_id`,`student_id`);",
  "CREATE TABLE IF NOT EXISTS `gp_teacher_classes` (\n\t`teacher_id` integer NOT NULL,\n\t`class_id` integer NOT NULL,\n\tPRIMARY KEY(`teacher_id`, `class_id`),\n\tFOREIGN KEY (`teacher_id`) REFERENCES `gp_users`(`id`) ON UPDATE no action ON DELETE cascade,\n\tFOREIGN KEY (`class_id`) REFERENCES `gp_classes`(`id`) ON UPDATE no action ON DELETE cascade\n);",
  "CREATE TABLE IF NOT EXISTS `gp_users` (\n\t`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,\n\t`login` text NOT NULL,\n\t`password_hash` text NOT NULL,\n\t`role` text NOT NULL,\n\t`full_name` text NOT NULL,\n\t`class_id` integer,\n\t`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,\n\tFOREIGN KEY (`class_id`) REFERENCES `gp_classes`(`id`) ON UPDATE no action ON DELETE set null\n);",
  "CREATE UNIQUE INDEX IF NOT EXISTS `gp_users_login_uq` ON `gp_users` (`login`);",
  "CREATE INDEX IF NOT EXISTS `gp_users_class_idx` ON `gp_users` (`class_id`);",
];
