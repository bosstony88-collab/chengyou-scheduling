CREATE TABLE `payroll_line_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`payrollRunId` int NOT NULL,
	`teacherId` int NOT NULL,
	`sessionCount` int NOT NULL DEFAULT 0,
	`ratePerSession` int NOT NULL,
	`subtotal` int NOT NULL,
	`adjustment` int NOT NULL DEFAULT 0,
	`adjustmentReason` text,
	`finalAmount` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payroll_line_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payroll_runs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`branch` varchar(64),
	`periodYear` int NOT NULL,
	`periodMonth` int NOT NULL,
	`status` enum('draft','reviewing','approved','paid') NOT NULL DEFAULT 'draft',
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	`approvedBy` int,
	`approvedAt` timestamp,
	`totalAmount` int NOT NULL DEFAULT 0,
	CONSTRAINT `payroll_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `teacher_certificates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`certType` varchar(64) NOT NULL,
	`certNumber` varchar(128),
	`issuedDate` timestamp,
	`expiryDate` timestamp,
	`fileUrl` text,
	`verificationStatus` enum('pending_verification','verified','rejected') NOT NULL DEFAULT 'pending_verification',
	`verifiedBy` int,
	`verifiedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `teacher_certificates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `teacher_clock_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`scheduleId` int NOT NULL,
	`classDate` timestamp NOT NULL,
	`clockInAt` timestamp,
	`clockInLat` double,
	`clockInLng` double,
	`clockInAccuracyM` int,
	`clockInDeviceId` varchar(128),
	`clockOutAt` timestamp,
	`clockOutLat` double,
	`clockOutLng` double,
	`clockOutDeviceId` varchar(128),
	`status` enum('pending','verified','flagged','rejected') NOT NULL DEFAULT 'pending',
	`flagReason` varchar(32),
	`verifiedBy` int,
	`verifiedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `teacher_clock_records_id` PRIMARY KEY(`id`),
	CONSTRAINT `teacher_clock_records_schedule_date_unique` UNIQUE(`scheduleId`,`classDate`)
);
--> statement-breakpoint
CREATE TABLE `teacher_contracts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`contractType` varchar(32) NOT NULL,
	`fileUrl` text,
	`startDate` timestamp,
	`endDate` timestamp,
	`status` enum('draft','pending_signature','signed','terminated') NOT NULL DEFAULT 'draft',
	`signedAt` timestamp,
	`signatureName` varchar(128),
	`signatureIp` varchar(64),
	`signatureUserAgent` text,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `teacher_contracts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `teacher_evaluations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`evaluatorId` int NOT NULL,
	`period` varchar(32) NOT NULL,
	`rubricScores` json,
	`finalScore` int,
	`comments` text,
	`status` enum('draft','submitted','acknowledged') NOT NULL DEFAULT 'draft',
	`teacherResponse` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `teacher_evaluations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `teacher_rates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`courseId` int,
	`ratePerSession` int NOT NULL,
	`effectiveFrom` timestamp NOT NULL,
	`effectiveTo` timestamp,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `teacher_rates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `classrooms` ADD `latitude` double;--> statement-breakpoint
ALTER TABLE `classrooms` ADD `longitude` double;--> statement-breakpoint
ALTER TABLE `payroll_line_items` ADD CONSTRAINT `payroll_line_items_payrollRunId_payroll_runs_id_fk` FOREIGN KEY (`payrollRunId`) REFERENCES `payroll_runs`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_line_items` ADD CONSTRAINT `payroll_line_items_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payroll_runs` ADD CONSTRAINT `payroll_runs_approvedBy_users_id_fk` FOREIGN KEY (`approvedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_certificates` ADD CONSTRAINT `teacher_certificates_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_certificates` ADD CONSTRAINT `teacher_certificates_verifiedBy_users_id_fk` FOREIGN KEY (`verifiedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_clock_records` ADD CONSTRAINT `teacher_clock_records_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_clock_records` ADD CONSTRAINT `teacher_clock_records_scheduleId_schedules_id_fk` FOREIGN KEY (`scheduleId`) REFERENCES `schedules`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_clock_records` ADD CONSTRAINT `teacher_clock_records_verifiedBy_users_id_fk` FOREIGN KEY (`verifiedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_contracts` ADD CONSTRAINT `teacher_contracts_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_contracts` ADD CONSTRAINT `teacher_contracts_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_evaluations` ADD CONSTRAINT `teacher_evaluations_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_evaluations` ADD CONSTRAINT `teacher_evaluations_evaluatorId_users_id_fk` FOREIGN KEY (`evaluatorId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_rates` ADD CONSTRAINT `teacher_rates_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_rates` ADD CONSTRAINT `teacher_rates_courseId_courses_id_fk` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacher_rates` ADD CONSTRAINT `teacher_rates_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;