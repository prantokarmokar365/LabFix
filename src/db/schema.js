import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  studentOrStaffId: text('student_or_staff_id').notNull().default(''),
  department: text('department').notNull().default('CSE'),
  role: text('role').notNull().default('student'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const laboratories = pgTable('laboratories', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  building: text('building').notNull(),
  capacity: integer('capacity').notNull().default(30),
  leadTechnicianName: text('lead_technician_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const computers = pgTable('computers', {
  id: serial('id').primaryKey(),
  pcCode: text('pc_code').notNull().unique(),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  seatLabel: text('seat_label').notNull(),
  cpu: text('cpu').notNull(),
  ram: text('ram').notNull(),
  storage: text('storage').notNull(),
  os: text('os').notNull(),
  qrToken: text('qr_token').notNull().unique(),
  status: text('status').notNull().default('operational'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const complaints = pgTable('complaints', {
  id: serial('id').primaryKey(),
  ticketNumber: text('ticket_number').notNull().unique(),
  computerId: integer('computer_id')
    .references(() => computers.id, { onDelete: 'cascade' })
    .notNull(),
  labId: integer('lab_id')
    .references(() => laboratories.id, { onDelete: 'cascade' })
    .notNull(),
  reporterUid: text('reporter_uid').notNull(),
  reporterName: text('reporter_name').notNull(),
  reporterStudentId: text('reporter_student_id').notNull(),
  category: text('category').notNull(),
  priority: text('priority').notNull().default('medium'),
  status: text('status').notNull().default('pending'),
  title: text('title').notNull(),
  description: text('description').notNull(),
  assignedTechnician: text('assigned_technician'),
  resolutionSummary: text('resolution_summary'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
});

export const maintenanceLogs = pgTable('maintenance_logs', {
  id: serial('id').primaryKey(),
  complaintId: integer('complaint_id')
    .references(() => complaints.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  actionType: text('action_type').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  recipientRole: text('recipient_role').notNull(),
  recipientUid: text('recipient_uid'),
  complaintId: integer('complaint_id'),
  ticketNumber: text('ticket_number').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const laboratoriesRelations = relations(laboratories, ({ many }) => ({
  computers: many(computers),
  complaints: many(complaints),
}));

export const computersRelations = relations(computers, ({ one, many }) => ({
  laboratory: one(laboratories, {
    fields: [computers.labId],
    references: [laboratories.id],
  }),
  complaints: many(complaints),
}));

export const complaintsRelations = relations(complaints, ({ one, many }) => ({
  computer: one(computers, {
    fields: [complaints.computerId],
    references: [computers.id],
  }),
  laboratory: one(laboratories, {
    fields: [complaints.labId],
    references: [laboratories.id],
  }),
  logs: many(maintenanceLogs),
}));

export const maintenanceLogsRelations = relations(maintenanceLogs, ({ one }) => ({
  complaint: one(complaints, {
    fields: [maintenanceLogs.complaintId],
    references: [complaints.id],
  }),
}));
