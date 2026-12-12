import { asc, desc, eq } from 'drizzle-orm';
import { db } from './index.js';
import {
  complaints,
  computers,
  laboratories,
  maintenanceLogs,
  notifications,
  users,
} from './schema.js';
import {
  SEED_COMPLAINTS,
  SEED_COMPUTERS,
  SEED_LABS,
  SEED_NOTIFICATIONS,
} from '../lib/seed-data.js';
import { computeComputerStatusAfterComplaintChange } from '../lib/labfix-logic.js';

let seedPromise = null;

export async function ensureSeededDatabase() {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty() {
  try {
    const existingLabs = await db.select({ id: laboratories.id }).from(laboratories).limit(1);
    if (existingLabs.length > 0) return;

    const labIdMap = new Map();
    for (const lab of SEED_LABS) {
      const [inserted] = await db
        .insert(laboratories)
        .values({
          code: lab.code,
          name: lab.name,
          building: lab.building,
          capacity: lab.capacity,
          leadTechnicianName: lab.leadTechnicianName,
          createdAt: new Date(lab.createdAt),
        })
        .onConflictDoNothing()
        .returning();
      if (inserted) {
        labIdMap.set(lab.id, inserted.id);
      }
    }

    const pcIdMap = new Map();
    for (const pc of SEED_COMPUTERS) {
      const targetLabId = labIdMap.get(pc.labId);
      if (!targetLabId) continue;
      const [inserted] = await db
        .insert(computers)
        .values({
          pcCode: pc.pcCode,
          labId: targetLabId,
          seatLabel: pc.seatLabel,
          cpu: pc.cpu,
          ram: pc.ram,
          storage: pc.storage,
          os: pc.os,
          qrToken: pc.qrToken,
          status: pc.status,
          createdAt: new Date(pc.createdAt),
        })
        .onConflictDoNothing()
        .returning();
      if (inserted) {
        pcIdMap.set(pc.id, inserted.id);
      }
    }

    const complaintIdMap = new Map();
    for (const item of SEED_COMPLAINTS) {
      const targetLabId = labIdMap.get(item.labId);
      const targetPcId = pcIdMap.get(item.computerId);
      if (!targetLabId || !targetPcId) continue;

      const [inserted] = await db
        .insert(complaints)
        .values({
          ticketNumber: item.ticketNumber,
          computerId: targetPcId,
          labId: targetLabId,
          reporterUid: item.reporterUid,
          reporterName: item.reporterName,
          reporterStudentId: item.reporterStudentId,
          category: item.category,
          priority: item.priority,
          status: item.status,
          title: item.title,
          description: item.description,
          assignedTechnician: item.assignedTechnician,
          resolutionSummary: item.resolutionSummary,
          createdAt: new Date(item.createdAt),
          updatedAt: new Date(item.updatedAt),
          resolvedAt: item.resolvedAt ? new Date(item.resolvedAt) : null,
        })
        .onConflictDoNothing()
        .returning();

      if (inserted) {
        complaintIdMap.set(item.id, inserted.id);
        for (const log of item.logs) {
          await db.insert(maintenanceLogs).values({
            complaintId: inserted.id,
            authorName: log.authorName,
            authorRole: log.authorRole,
            actionType: log.actionType,
            message: log.message,
            createdAt: new Date(log.createdAt),
          });
        }
      }
    }

    for (const note of SEED_NOTIFICATIONS) {
      await db.insert(notifications).values({
        recipientRole: note.recipientRole,
        recipientUid: note.recipientUid,
        complaintId: note.complaintId ? complaintIdMap.get(note.complaintId) ?? null : null,
        ticketNumber: note.ticketNumber,
        title: note.title,
        message: note.message,
        isRead: note.isRead,
        createdAt: new Date(note.createdAt),
      });
    }
  } catch (error) {
    console.error('Failed to seed Cloud SQL database:', error);
    throw new Error('Failed to initialize workspace data.', { cause: error });
  }
}

export async function upsertUserProfile(input) {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, input.uid)).limit(1);
    const current = existing[0];

    const result = await db
      .insert(users)
      .values({
        uid: input.uid,
        email: input.email,
        fullName: input.fullName || input.email.split('@')[0] || 'LabFix User',
        studentOrStaffId: input.studentOrStaffId ?? '',
        department: input.department ?? 'CSE',
        role: input.role ?? 'student',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: input.email,
          fullName: input.fullName ?? current?.fullName ?? (input.email.split('@')[0] || 'LabFix User'),
          studentOrStaffId: input.studentOrStaffId ?? current?.studentOrStaffId ?? '',
          department: input.department ?? current?.department ?? 'CSE',
          role: input.role ?? current?.role ?? 'student',
        },
      })
      .returning();

    const row = result[0];
    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      studentOrStaffId: row.studentOrStaffId,
      department: row.department,
      role: row.role,
    };
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function getWorkspaceState() {
  try {
    await ensureSeededDatabase();

    const [labRows, pcRows, complaintRows, logRows, notificationRows] = await Promise.all([
      db.select().from(laboratories).orderBy(asc(laboratories.code)),
      db.select().from(computers).orderBy(asc(computers.pcCode)),
      db.select().from(complaints).orderBy(desc(complaints.createdAt)),
      db.select().from(maintenanceLogs).orderBy(asc(maintenanceLogs.createdAt)),
      db.select().from(notifications).orderBy(desc(notifications.createdAt)),
    ]);

    const logsByComplaint = new Map();
    for (const log of logRows) {
      const list = logsByComplaint.get(log.complaintId) ?? [];
      list.push({
        id: log.id,
        complaintId: log.complaintId,
        authorName: log.authorName,
        authorRole: log.authorRole,
        actionType: log.actionType,
        message: log.message,
        createdAt: log.createdAt.toISOString(),
      });
      logsByComplaint.set(log.complaintId, list);
    }

    return {
      labs: labRows.map((l) => ({
        id: l.id,
        code: l.code,
        name: l.name,
        building: l.building,
        capacity: l.capacity,
        leadTechnicianName: l.leadTechnicianName,
        createdAt: l.createdAt.toISOString(),
      })),
      computers: pcRows.map((pc) => ({
        id: pc.id,
        pcCode: pc.pcCode,
        labId: pc.labId,
        seatLabel: pc.seatLabel,
        cpu: pc.cpu,
        ram: pc.ram,
        storage: pc.storage,
        os: pc.os,
        qrToken: pc.qrToken,
        status: pc.status,
        createdAt: pc.createdAt.toISOString(),
      })),
      complaints: complaintRows.map((c) => ({
        id: c.id,
        ticketNumber: c.ticketNumber,
        computerId: c.computerId,
        labId: c.labId,
        reporterUid: c.reporterUid,
        reporterName: c.reporterName,
        reporterStudentId: c.reporterStudentId,
        category: c.category,
        priority: c.priority,
        status: c.status,
        title: c.title,
        description: c.description,
        assignedTechnician: c.assignedTechnician,
        resolutionSummary: c.resolutionSummary,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
        logs: logsByComplaint.get(c.id) ?? [],
      })),
      notifications: notificationRows.map((n) => ({
        id: n.id,
        recipientRole: n.recipientRole,
        recipientUid: n.recipientUid,
        complaintId: n.complaintId,
        ticketNumber: n.ticketNumber,
        title: n.title,
        message: n.message,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error('Failed to load workspace state:', error);
    throw new Error('Failed to load workspace records.', { cause: error });
  }
}

export async function createLaboratory(input) {
  try {
    const [inserted] = await db
      .insert(laboratories)
      .values({
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        building: input.building.trim(),
        capacity: input.capacity,
        leadTechnicianName: input.leadTechnicianName.trim(),
      })
      .returning();

    return {
      id: inserted.id,
      code: inserted.code,
      name: inserted.name,
      building: inserted.building,
      capacity: inserted.capacity,
      leadTechnicianName: inserted.leadTechnicianName,
      createdAt: inserted.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Create laboratory failed:', error);
    throw new Error('Could not create laboratory. Ensure the room code is unique.', {
      cause: error,
    });
  }
}

export async function createComputer(input) {
  try {
    const code = input.pcCode.trim().toUpperCase();
    const [inserted] = await db
      .insert(computers)
      .values({
        pcCode: code,
        labId: input.labId,
        seatLabel: input.seatLabel.trim(),
        cpu: input.cpu.trim(),
        ram: input.ram.trim(),
        storage: input.storage.trim(),
        os: input.os.trim(),
        qrToken: `LABFIX:${code}`,
        status: 'operational',
      })
      .returning();

    return {
      id: inserted.id,
      pcCode: inserted.pcCode,
      labId: inserted.labId,
      seatLabel: inserted.seatLabel,
      cpu: inserted.cpu,
      ram: inserted.ram,
      storage: inserted.storage,
      os: inserted.os,
      qrToken: inserted.qrToken,
      status: inserted.status,
      createdAt: inserted.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Create computer failed:', error);
    throw new Error('Could not register workstation. Ensure the PC code is unique.', {
      cause: error,
    });
  }
}

async function syncComputerStatusFromDb(computerId) {
  const rows = await db
    .select({ status: complaints.status })
    .from(complaints)
    .where(eq(complaints.computerId, computerId));

  const nextStatus = computeComputerStatusAfterComplaintChange(
    rows.map((r) => ({ status: r.status })),
  );

  await db
    .update(computers)
    .set({ status: nextStatus })
    .where(eq(computers.id, computerId));
}

export async function createComplaint(input) {
  try {
    const allExisting = await db.select({ id: complaints.id }).from(complaints);
    const nextNum = 1001 + allExisting.length;
    const ticketNumber = `LF-${nextNum}`;

    const [pcRow] = await db
      .select()
      .from(computers)
      .where(eq(computers.id, input.computerId))
      .limit(1);

    const [inserted] = await db
      .insert(complaints)
      .values({
        ticketNumber,
        computerId: input.computerId,
        labId: input.labId,
        reporterUid: input.reporterUid,
        reporterName: input.reporterName.trim(),
        reporterStudentId: input.reporterStudentId.trim(),
        category: input.category,
        priority: input.priority,
        status: 'pending',
        title: input.title.trim(),
        description: input.description.trim(),
      })
      .returning();

    const [logRow] = await db
      .insert(maintenanceLogs)
      .values({
        complaintId: inserted.id,
        authorName: input.reporterName.trim(),
        authorRole: 'student',
        actionType: 'reported',
        message: `Issue submitted via Student Portal for ${pcRow?.pcCode ?? 'workstation'}.`,
      })
      .returning();

    await syncComputerStatusFromDb(input.computerId);

    await db.insert(notifications).values({
      recipientRole: 'admin',
      recipientUid: null,
      complaintId: inserted.id,
      ticketNumber: inserted.ticketNumber,
      title: `New ${inserted.priority} complaint`,
      message: `${pcRow?.pcCode ?? 'Workstation'}: ${inserted.title}`,
      isRead: false,
    });

    return {
      id: inserted.id,
      ticketNumber: inserted.ticketNumber,
      computerId: inserted.computerId,
      labId: inserted.labId,
      reporterUid: inserted.reporterUid,
      reporterName: inserted.reporterName,
      reporterStudentId: inserted.reporterStudentId,
      category: inserted.category,
      priority: inserted.priority,
      status: inserted.status,
      title: inserted.title,
      description: inserted.description,
      assignedTechnician: inserted.assignedTechnician,
      resolutionSummary: inserted.resolutionSummary,
      createdAt: inserted.createdAt.toISOString(),
      updatedAt: inserted.updatedAt.toISOString(),
      resolvedAt: inserted.resolvedAt ? inserted.resolvedAt.toISOString() : null,
      logs: [
        {
          id: logRow.id,
          complaintId: logRow.complaintId,
          authorName: logRow.authorName,
          authorRole: logRow.authorRole,
          actionType: logRow.actionType,
          message: logRow.message,
          createdAt: logRow.createdAt.toISOString(),
        },
      ],
    };
  } catch (error) {
    console.error('Create complaint failed:', error);
    throw new Error('Could not submit complaint. Please try again.', { cause: error });
  }
}

export async function updateComplaint(complaintId, updates) {
  try {
    const [existing] = await db
      .select()
      .from(complaints)
      .where(eq(complaints.id, complaintId))
      .limit(1);

    if (!existing) {
      throw new Error('Complaint not found.');
    }

    const nextStatus = updates.status ?? existing.status;
    const nextPriority = updates.priority ?? existing.priority;
    const nextTech =
      updates.assignedTechnician !== undefined
        ? updates.assignedTechnician
        : existing.assignedTechnician;
    const nextResolution =
      updates.resolutionSummary !== undefined
        ? updates.resolutionSummary
        : existing.resolutionSummary;

    const resolvedAt =
      nextStatus === 'resolved'
        ? existing.resolvedAt ?? new Date()
        : nextStatus === 'pending' || nextStatus === 'in_progress'
          ? null
          : existing.resolvedAt;

    await db
      .update(complaints)
      .set({
        priority: nextPriority,
        status: nextStatus,
        assignedTechnician: nextTech,
        resolutionSummary: nextResolution,
        updatedAt: new Date(),
        resolvedAt,
      })
      .where(eq(complaints.id, complaintId));

    const logMessages = [];

    if (
      updates.assignedTechnician !== undefined &&
      updates.assignedTechnician !== existing.assignedTechnician
    ) {
      logMessages.push({
        actionType: 'assigned',
        message: updates.assignedTechnician
          ? `Assigned to ${updates.assignedTechnician}.`
          : 'Unassigned technician.',
      });
      if (updates.assignedTechnician) {
        await db.insert(notifications).values({
          recipientRole: 'technician',
          recipientUid: null,
          complaintId,
          ticketNumber: existing.ticketNumber,
          title: `Task assigned (${existing.ticketNumber})`,
          message: `Assigned to ${updates.assignedTechnician}: ${existing.title}`,
          isRead: false,
        });
        await db.insert(notifications).values({
          recipientRole: 'student',
          recipientUid: existing.reporterUid,
          complaintId,
          ticketNumber: existing.ticketNumber,
          title: 'Technician assigned',
          message: `${updates.assignedTechnician} was assigned to your ticket ${existing.ticketNumber}.`,
          isRead: false,
        });
      }
    }

    if (updates.priority && updates.priority !== existing.priority) {
      logMessages.push({
        actionType: 'priority_changed',
        message: `Priority updated from ${existing.priority} to ${updates.priority}.`,
      });
    }

    if (updates.status && updates.status !== existing.status) {
      const isResolved = updates.status === 'resolved';
      logMessages.push({
        actionType: isResolved ? 'resolved' : 'status_updated',
        message: isResolved
          ? updates.resolutionSummary?.trim() || 'Marked issue as resolved.'
          : `Status changed to ${updates.status.replace('_', ' ')}.`,
      });

      await db.insert(notifications).values({
        recipientRole: 'student',
        recipientUid: existing.reporterUid,
        complaintId,
        ticketNumber: existing.ticketNumber,
        title: isResolved ? 'Issue resolved' : 'Repair status updated',
        message: isResolved
          ? `${existing.ticketNumber} has been resolved: ${updates.resolutionSummary?.trim() || existing.title}`
          : `${existing.ticketNumber} is now ${updates.status.replace('_', ' ')}.`,
        isRead: false,
      });
    }

    if (updates.comment && updates.comment.trim()) {
      logMessages.push({
        actionType: 'comment',
        message: updates.comment.trim(),
      });
      await db.insert(notifications).values({
        recipientRole: 'student',
        recipientUid: existing.reporterUid,
        complaintId,
        ticketNumber: existing.ticketNumber,
        title: 'New repair comment',
        message: `${updates.actorName} commented on ${existing.ticketNumber}: ${updates.comment.trim()}`,
        isRead: false,
      });
    }

    for (const entry of logMessages) {
      await db.insert(maintenanceLogs).values({
        complaintId,
        authorName: updates.actorName,
        authorRole: updates.actorRole,
        actionType: entry.actionType,
        message: entry.message,
      });
    }

    await syncComputerStatusFromDb(existing.computerId);
  } catch (error) {
    console.error('Update complaint failed:', error);
    throw new Error('Could not update complaint.', { cause: error });
  }
}

export async function markNotificationsRead(notificationId) {
  try {
    if (notificationId !== undefined) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.id, notificationId));
    } else {
      await db.update(notifications).set({ isRead: true });
    }
  } catch (error) {
    console.error('Failed to mark notifications read:', error);
    throw new Error('Could not update notifications.', { cause: error });
  }
}
