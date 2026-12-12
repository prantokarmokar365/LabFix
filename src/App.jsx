import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthProfileModal } from './components/AuthProfileModal';
import { ComplaintDetailModal } from './components/ComplaintDetailModal';
import { QrBadgeModal } from './components/QrBadgeModal';
import { StudentPortal } from './components/StudentPortal';
import { TechnicianWorkbench } from './components/TechnicianWorkbench';
import { WorkspaceShell } from './components/WorkspaceShell';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import {
  ALLOWED_SIGNIN_DOMAIN,
  computeComputerStatusAfterComplaintChange,
  isAllowedDiuEmail,
} from './lib/labfix-logic';
import {
  SEED_COMPLAINTS,
  SEED_COMPUTERS,
  SEED_LABS,
  SEED_NOTIFICATIONS,
} from './lib/seed-data';

const DEMO_STORAGE_KEY = 'labfix_preview_workspace_v1';

const DEFAULT_DEMO_PROFILE = {
  id: 1,
  uid: 'demo-student',
  email: '251-35-118@diu.edu.bd',
  fullName: 'Mehedi Hasan Abid',
  studentOrStaffId: '251-35-118',
  department: 'CSE',
  role: 'student',
};

function loadDemoSnapshot() {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      return {
        profile: DEFAULT_DEMO_PROFILE,
        labs: SEED_LABS,
        computers: SEED_COMPUTERS,
        complaints: SEED_COMPLAINTS,
        notifications: SEED_NOTIFICATIONS,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      profile: parsed.profile ?? DEFAULT_DEMO_PROFILE,
      labs: parsed.labs?.length ? parsed.labs : SEED_LABS,
      computers: parsed.computers?.length ? parsed.computers : SEED_COMPUTERS,
      complaints: parsed.complaints ?? SEED_COMPLAINTS,
      notifications: parsed.notifications ?? SEED_NOTIFICATIONS,
    };
  } catch {
    return {
      profile: DEFAULT_DEMO_PROFILE,
      labs: SEED_LABS,
      computers: SEED_COMPUTERS,
      complaints: SEED_COMPLAINTS,
      notifications: SEED_NOTIFICATIONS,
    };
  }
}

export default function App() {
  const initialDemo = useMemo(() => loadDemoSnapshot(), []);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState(initialDemo.profile);
  const [labs, setLabs] = useState(initialDemo.labs);
  const [computers, setComputers] = useState(initialDemo.computers);
  const [complaints, setComplaints] = useState(initialDemo.complaints);
  const [notifications, setNotifications] = useState(initialDemo.notifications);

  const [activeRole, setActiveRole] = useState('student');
  const [activeView, setActiveView] = useState('student:report');
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [bannerError, setBannerError] = useState(null);

  // Modals
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [selectedComplaintForModal, setSelectedComplaintForModal] = useState(null);
  const [selectedComputerForQr, setSelectedComputerForQr] = useState(null);
  const [preselectedComputerForReport, setPreselectedComputerForReport] = useState(null);

  // Sync local preview state to localStorage when unauthenticated
  useEffect(() => {
    if (firebaseUser) return;
    try {
      const payload = {
        profile,
        labs,
        computers,
        complaints,
        notifications,
      };
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [firebaseUser, profile, labs, computers, complaints, notifications]);

  const loadCloudWorkspace = useCallback(async () => {
    setLoadingCloud(true);
    setBannerError(null);
    try {
      const res = await authFetch('/api/workspace');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Unable to load Cloud SQL workspace.');
      }
      const data = await res.json();
      setProfile(data.user);
      setLabs(data.labs);
      setComputers(data.computers);
      setComplaints(data.complaints);
      setNotifications(data.notifications);
    } catch (err) {
      setBannerError(
        err instanceof Error
          ? err.message
          : 'Could not reach Cloud SQL backend.',
      );
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && !isAllowedDiuEmail(user.email)) {
        void logOut();
        setFirebaseUser(null);
        setAuthReady(true);
        setBannerError(
          `Only @${ALLOWED_SIGNIN_DOMAIN} Google accounts are allowed to sign in.`,
        );
        return;
      }
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void loadCloudWorkspace();
      }
    });
    return () => unsubscribe();
  }, [loadCloudWorkspace]);

  const handleSwitchRole = (role) => {
    setActiveRole(role);
    if (role === 'student') setActiveView('student:report');
    else if (role === 'admin') setActiveView('admin:overview');
    else setActiveView('technician:workbench');
  };

  const handlePrimaryCta = () => {
    if (activeRole === 'student') {
      setActiveView('student:report');
    } else if (activeRole === 'admin') {
      setActiveView(activeView === 'admin:queue' ? 'admin:assets' : 'admin:queue');
    } else {
      setActiveView('technician:workbench');
    }
  };

  const primaryCtaLabel =
    activeRole === 'student'
      ? 'Report Issue'
      : activeRole === 'admin'
        ? activeView === 'admin:queue'
          ? 'Labs & PCs'
          : 'Triage Queue'
        : 'Open Queue';

  const handleGoogleSignIn = async () => {
    setBannerError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      setBannerError(message);
      throw err;
    }
  };

  const handleGoogleSignOut = async () => {
    await logOut();
    const demo = loadDemoSnapshot();
    setProfile(demo.profile);
    setLabs(demo.labs);
    setComputers(demo.computers);
    setComplaints(demo.complaints);
    setNotifications(demo.notifications);
  };

  const handleSaveProfile = async (updates) => {
    if (firebaseUser) {
      const res = await authFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to save profile.');
      }
      const data = await res.json();
      setProfile(data.user);
      handleSwitchRole(data.user.role);
    } else {
      setProfile((prev) => ({ ...prev, ...updates }));
      handleSwitchRole(updates.role);
    }
  };

  const handleSubmitComplaint = async (input) => {
    if (firebaseUser) {
      const res = await authFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to submit complaint.');
      }
      const data = await res.json();
      await loadCloudWorkspace();
      return data.complaint;
    }

    const nowIso = new Date().toISOString();
    const nextId = Math.max(0, ...complaints.map((c) => c.id)) + 1;
    const ticketNumber = `LF-${1000 + nextId}`;
    const pc = computers.find((c) => c.id === input.computerId);
    const created = {
      id: nextId,
      ticketNumber,
      computerId: input.computerId,
      labId: input.labId,
      reporterUid: profile.uid,
      reporterName: input.reporterName,
      reporterStudentId: input.reporterStudentId,
      category: input.category,
      priority: input.priority,
      status: 'pending',
      title: input.title,
      description: input.description,
      assignedTechnician: null,
      resolutionSummary: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      resolvedAt: null,
      logs: [
        {
          id: Date.now(),
          complaintId: nextId,
          authorName: input.reporterName,
          authorRole: 'student',
          actionType: 'reported',
          message: `Issue submitted via Student Portal for ${pc?.pcCode ?? 'workstation'}.`,
          createdAt: nowIso,
        },
      ],
    };

    const nextComplaints = [created, ...complaints];
    setComplaints(nextComplaints);
    setComputers((prev) =>
      prev.map((item) =>
        item.id === input.computerId
          ? {
              ...item,
              status: computeComputerStatusAfterComplaintChange(
                nextComplaints.filter((c) => c.computerId === item.id),
              ),
            }
          : item,
      ),
    );
    setNotifications((prev) => [
      {
        id: Date.now(),
        recipientRole: 'admin',
        recipientUid: null,
        complaintId: created.id,
        ticketNumber: created.ticketNumber,
        title: `New ${created.priority} complaint`,
        message: `${pc?.pcCode ?? 'Workstation'}: ${created.title}`,
        isRead: false,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    return created;
  };

  const handleUpdateComplaint = async (complaintId, updates) => {
    const targetComplaint = complaints.find((c) => c.id === complaintId);
    const actorName =
      activeRole === 'admin'
        ? 'Department Admin'
        : activeRole === 'technician'
          ? (!firebaseUser
              ? targetComplaint?.assignedTechnician || 'Abdullah Al Nafi'
              : profile.fullName || 'Lab Technician')
          : profile.fullName;

    if (firebaseUser) {
      const res = await authFetch(`/api/complaints/${complaintId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...updates,
          actorName,
          actorRole: activeRole,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to update complaint.');
      }
      const data = await res.json();
      setLabs(data.labs);
      setComputers(data.computers);
      setComplaints(data.complaints);
      setNotifications(data.notifications);
      const updatedTarget = data.complaints.find((c) => c.id === complaintId) ?? null;
      if (selectedComplaintForModal?.id === complaintId) {
        setSelectedComplaintForModal(updatedTarget);
      }
      return;
    }

    const nowIso = new Date().toISOString();
    const newNotifications = [];
    let affectedComputerId = null;

    const nextComplaints = complaints.map((item) => {
      if (item.id !== complaintId) return item;
      affectedComputerId = item.computerId;

      const addedLogs = [];
      let logSeq = Date.now();

      if (
        updates.assignedTechnician !== undefined &&
        updates.assignedTechnician !== item.assignedTechnician
      ) {
        addedLogs.push({
          id: logSeq++,
          complaintId: item.id,
          authorName: actorName,
          authorRole: activeRole,
          actionType: 'assigned',
          message: updates.assignedTechnician
            ? `Assigned to ${updates.assignedTechnician}.`
            : 'Unassigned technician.',
          createdAt: nowIso,
        });
        if (updates.assignedTechnician) {
          newNotifications.push({
            id: logSeq++,
            recipientRole: 'student',
            recipientUid: item.reporterUid,
            complaintId: item.id,
            ticketNumber: item.ticketNumber,
            title: 'Technician assigned',
            message: `${updates.assignedTechnician} was assigned to ${item.ticketNumber}.`,
            isRead: false,
            createdAt: nowIso,
          });
        }
      }

      if (updates.priority && updates.priority !== item.priority) {
        addedLogs.push({
          id: logSeq++,
          complaintId: item.id,
          authorName: actorName,
          authorRole: activeRole,
          actionType: 'priority_changed',
          message: `Priority updated from ${item.priority} to ${updates.priority}.`,
          createdAt: nowIso,
        });
      }

      if (updates.status && updates.status !== item.status) {
        const isResolved = updates.status === 'resolved';
        addedLogs.push({
          id: logSeq++,
          complaintId: item.id,
          authorName: actorName,
          authorRole: activeRole,
          actionType: isResolved ? 'resolved' : 'status_updated',
          message: isResolved
            ? updates.resolutionSummary?.trim() || 'Marked issue as resolved.'
            : `Status changed to ${updates.status.replace('_', ' ')}.`,
          createdAt: nowIso,
        });
        newNotifications.push({
          id: logSeq++,
          recipientRole: 'student',
          recipientUid: item.reporterUid,
          complaintId: item.id,
          ticketNumber: item.ticketNumber,
          title: isResolved ? 'Issue resolved' : 'Repair status updated',
          message: isResolved
            ? `${item.ticketNumber} resolved: ${updates.resolutionSummary?.trim() || item.title}`
            : `${item.ticketNumber} is now ${updates.status.replace('_', ' ')}.`,
          isRead: false,
          createdAt: nowIso,
        });
      }

      if (updates.comment?.trim()) {
        addedLogs.push({
          id: logSeq++,
          complaintId: item.id,
          authorName: actorName,
          authorRole: activeRole,
          actionType: 'comment',
          message: updates.comment.trim(),
          createdAt: nowIso,
        });
        newNotifications.push({
          id: logSeq++,
          recipientRole: 'student',
          recipientUid: item.reporterUid,
          complaintId: item.id,
          ticketNumber: item.ticketNumber,
          title: 'New repair note',
          message: `${actorName} commented on ${item.ticketNumber}: ${updates.comment.trim()}`,
          isRead: false,
          createdAt: nowIso,
        });
      }

      const nextStatus = updates.status ?? item.status;
      return {
        ...item,
        priority: updates.priority ?? item.priority,
        status: nextStatus,
        assignedTechnician:
          updates.assignedTechnician !== undefined
            ? updates.assignedTechnician
            : item.assignedTechnician,
        resolutionSummary:
          updates.resolutionSummary !== undefined
            ? updates.resolutionSummary
            : item.resolutionSummary,
        updatedAt: nowIso,
        resolvedAt:
          nextStatus === 'resolved' ? item.resolvedAt ?? nowIso : null,
        logs: [...item.logs, ...addedLogs],
      };
    });

    setComplaints(nextComplaints);
    if (affectedComputerId !== null) {
      setComputers((prev) =>
        prev.map((pc) =>
          pc.id === affectedComputerId
            ? {
                ...pc,
                status: computeComputerStatusAfterComplaintChange(
                  nextComplaints.filter((c) => c.computerId === pc.id),
                ),
              }
            : pc,
        ),
      );
    }
    if (newNotifications.length > 0) {
      setNotifications((prev) => [...newNotifications, ...prev]);
    }
    if (selectedComplaintForModal?.id === complaintId) {
      setSelectedComplaintForModal(
        nextComplaints.find((c) => c.id === complaintId) ?? null,
      );
    }
  };

  const handleCreateLab = async (input) => {
    if (firebaseUser) {
      const res = await authFetch('/api/labs', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to create laboratory.');
      }
      await loadCloudWorkspace();
      return;
    }

    const nextId = Math.max(0, ...labs.map((l) => l.id)) + 1;
    setLabs((prev) => [
      ...prev,
      {
        id: nextId,
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        building: input.building.trim(),
        capacity: input.capacity,
        leadTechnicianName: input.leadTechnicianName.trim(),
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const handleCreateComputer = async (input) => {
    if (firebaseUser) {
      const res = await authFetch('/api/computers', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to register workstation.');
      }
      await loadCloudWorkspace();
      return;
    }

    const code = input.pcCode.trim().toUpperCase();
    const nextId = Math.max(0, ...computers.map((pc) => pc.id)) + 1;
    setComputers((prev) => [
      ...prev,
      {
        id: nextId,
        pcCode: code,
        labId: input.labId,
        seatLabel: input.seatLabel.trim(),
        cpu: input.cpu.trim(),
        ram: input.ram.trim(),
        storage: input.storage.trim(),
        os: input.os.trim(),
        qrToken: `LABFIX:${code}`,
        status: 'operational',
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (firebaseUser) {
      await authFetch('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify({}),
      }).catch(() => undefined);
    }
  };

  const handleSelectNotification = async (item) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
    );
    if (firebaseUser) {
      await authFetch('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ notificationId: item.id }),
      }).catch(() => undefined);
    }
    const target = complaints.find(
      (c) => c.id === item.complaintId || c.ticketNumber === item.ticketNumber,
    );
    if (target) {
      setSelectedComplaintForModal(target);
    }
  };

  const computersById = useMemo(
    () => new Map(computers.map((pc) => [pc.id, pc])),
    [computers],
  );
  const labsById = useMemo(
    () => new Map(labs.map((lab) => [lab.id, lab])),
    [labs],
  );

  return (
    <WorkspaceShell
      activeRole={activeRole}
      activeView={activeView}
      profile={profile}
      isSignedIn={Boolean(firebaseUser)}
      notifications={notifications}
      onSwitchRole={handleSwitchRole}
      onSelectView={setActiveView}
      onPrimaryCta={handlePrimaryCta}
      primaryCtaLabel={primaryCtaLabel}
      onOpenProfileModal={() => setProfileModalOpen(true)}
      onMarkAllNotificationsRead={() => void handleMarkAllRead()}
      onSelectNotification={(item) => void handleSelectNotification(item)}
    >
      {bannerError ? (
        <div
          role="alert"
          className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-4 text-xs text-red-800"
        >
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="font-medium underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {authReady && !firebaseUser ? (
        <div className="mb-5 px-4 py-2.5 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            Preview mode is active with seeded DIU lab records saved locally. Sign in with your @{ALLOWED_SIGNIN_DOMAIN} Google account to sync all complaints and repairs to Cloud SQL.
          </p>
          <button
            type="button"
            onClick={() => void handleGoogleSignIn().catch(() => undefined)}
            className="px-3 py-1.5 text-xs font-medium text-blue-900 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Sign in (@{ALLOWED_SIGNIN_DOMAIN})
          </button>
        </div>
      ) : null}

      {loadingCloud ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading workspace">
          <div className="h-24 bg-slate-200/70 rounded-xl animate-pulse" />
          <div className="h-64 bg-slate-200/70 rounded-xl animate-pulse" />
        </div>
      ) : activeRole === 'student' ? (
        <StudentPortal
          activeTab={activeView === 'student:my-complaints' ? 'my-complaints' : 'report'}
          profile={profile}
          labs={labs}
          computers={computers}
          complaints={complaints}
          preselectedComputer={preselectedComputerForReport}
          onClearPreselectedComputer={() => setPreselectedComputerForReport(null)}
          onNavigateTab={(tab) =>
            setActiveView(
              tab === 'my-complaints' ? 'student:my-complaints' : 'student:report',
            )
          }
          onSubmitComplaint={handleSubmitComplaint}
          onOpenComplaint={setSelectedComplaintForModal}
          onOpenQrModal={setSelectedComputerForQr}
        />
      ) : activeRole === 'admin' ? (
        <AdminDashboard
          activeTab={
            activeView === 'admin:queue'
              ? 'queue'
              : activeView === 'admin:assets'
                ? 'assets'
                : 'overview'
          }
          labs={labs}
          computers={computers}
          complaints={complaints}
          onNavigateTab={(tab) =>
            setActiveView(
              tab === 'queue'
                ? 'admin:queue'
                : tab === 'assets'
                  ? 'admin:assets'
                  : 'admin:overview',
            )
          }
          onUpdateComplaint={handleUpdateComplaint}
          onCreateLab={handleCreateLab}
          onCreateComputer={handleCreateComputer}
          onOpenComplaint={setSelectedComplaintForModal}
          onOpenQrModal={setSelectedComputerForQr}
        />
      ) : (
        <TechnicianWorkbench
          activeTab={activeView === 'technician:lookup' ? 'lookup' : 'workbench'}
          labs={labs}
          computers={computers}
          complaints={complaints}
          onUpdateComplaint={handleUpdateComplaint}
          onOpenQrModal={setSelectedComputerForQr}
        />
      )}

      <AuthProfileModal
        open={profileModalOpen}
        profile={profile}
        isSignedIn={Boolean(firebaseUser)}
        onClose={() => setProfileModalOpen(false)}
        onSaveProfile={handleSaveProfile}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
      />

      <ComplaintDetailModal
        complaint={selectedComplaintForModal}
        computer={
          selectedComplaintForModal
            ? computersById.get(selectedComplaintForModal.computerId)
            : undefined
        }
        laboratory={
          selectedComplaintForModal
            ? labsById.get(selectedComplaintForModal.labId)
            : undefined
        }
        viewerRole={activeRole}
        onClose={() => setSelectedComplaintForModal(null)}
        onUpdateComplaint={handleUpdateComplaint}
      />

      <QrBadgeModal
        computer={selectedComputerForQr}
        laboratory={
          selectedComputerForQr ? labsById.get(selectedComputerForQr.labId) : undefined
        }
        complaints={complaints}
        onClose={() => setSelectedComputerForQr(null)}
        onReportForComputer={(pc) => {
          setActiveRole('student');
          setActiveView('student:report');
          setPreselectedComputerForReport(pc);
        }}
      />
    </WorkspaceShell>
  );
}
