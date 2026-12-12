import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from './src/middleware/auth.js';
import {
  createComplaint,
  createComputer,
  createLaboratory,
  getWorkspaceState,
  markNotificationsRead,
  updateComplaint,
  upsertUserProfile,
} from './src/db/repository.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Authenticated profile sync & workspace routes (Cloud SQL PostgreSQL)
  app.get('/api/auth/me', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email ?? '';
      const fullName =
        typeof req.user.name === 'string' && req.user.name.trim()
          ? req.user.name
          : email.split('@')[0] || 'LabFix User';
      const user = await upsertUserProfile({ uid, email, fullName });
      res.json({ user });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load profile';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/auth/profile', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email ?? '';
      const { fullName, studentOrStaffId, department, role } = req.body;
      const user = await upsertUserProfile({
        uid,
        email,
        fullName,
        studentOrStaffId,
        department,
        role,
      });
      res.json({ user });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save profile';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/workspace', requireAuth, async (req, res) => {
    try {
      const uid = req.user.uid;
      const email = req.user.email ?? '';
      const fullName =
        typeof req.user.name === 'string' && req.user.name.trim()
          ? req.user.name
          : email.split('@')[0] || 'LabFix User';
      const user = await upsertUserProfile({ uid, email, fullName });
      const workspace = await getWorkspaceState();
      res.json({ user, ...workspace });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load workspace';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/labs', requireAuth, async (req, res) => {
    try {
      const { code, name, building, capacity, leadTechnicianName } = req.body;
      if (!code?.trim() || !name?.trim() || !building?.trim() || !leadTechnicianName?.trim()) {
        res.status(400).json({ error: 'All laboratory fields are required.' });
        return;
      }
      const lab = await createLaboratory({
        code,
        name,
        building,
        capacity: Number(capacity) || 30,
        leadTechnicianName,
      });
      res.status(201).json({ lab });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create laboratory';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/computers', requireAuth, async (req, res) => {
    try {
      const { pcCode, labId, seatLabel, cpu, ram, storage, os } = req.body;
      if (
        !pcCode?.trim() ||
        !labId ||
        !seatLabel?.trim() ||
        !cpu?.trim() ||
        !ram?.trim() ||
        !storage?.trim() ||
        !os?.trim()
      ) {
        res.status(400).json({ error: 'All computer specification fields are required.' });
        return;
      }
      const computer = await createComputer({
        pcCode,
        labId: Number(labId),
        seatLabel,
        cpu,
        ram,
        storage,
        os,
      });
      res.status(201).json({ computer });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to register computer';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/complaints', requireAuth, async (req, res) => {
    try {
      const {
        computerId,
        labId,
        reporterName,
        reporterStudentId,
        category,
        priority,
        title,
        description,
      } = req.body;

      if (
        !computerId ||
        !labId ||
        !reporterName?.trim() ||
        !reporterStudentId?.trim() ||
        !category ||
        !title?.trim() ||
        !description?.trim()
      ) {
        res.status(400).json({ error: 'All complaint fields are required.' });
        return;
      }

      const complaint = await createComplaint({
        computerId: Number(computerId),
        labId: Number(labId),
        reporterUid: req.user.uid,
        reporterName,
        reporterStudentId,
        category,
        priority: priority ?? 'medium',
        title,
        description,
      });
      res.status(201).json({ complaint });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to submit complaint';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/complaints/:id', requireAuth, async (req, res) => {
    try {
      const complaintId = Number(req.params.id);
      if (!Number.isFinite(complaintId)) {
        res.status(400).json({ error: 'Invalid complaint ID.' });
        return;
      }

      const {
        priority,
        status,
        assignedTechnician,
        resolutionSummary,
        comment,
        actorName,
        actorRole,
      } = req.body;

      await updateComplaint(complaintId, {
        priority,
        status,
        assignedTechnician,
        resolutionSummary,
        comment,
        actorName: actorName?.trim() || req.user.email || 'Staff Member',
        actorRole: actorRole ?? 'admin',
      });

      const workspace = await getWorkspaceState();
      res.json(workspace);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update complaint';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/notifications/read', requireAuth, async (req, res) => {
    try {
      const { notificationId } = req.body;
      await markNotificationsRead(
        notificationId !== undefined ? Number(notificationId) : undefined,
      );
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update notifications';
      res.status(500).json({ error: message });
    }
  });

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LabFix server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start LabFix server:', error);
  process.exit(1);
});
