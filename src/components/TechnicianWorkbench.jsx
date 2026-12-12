import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, QrCode, Search, Wrench } from 'lucide-react';
import {
  TECHNICIAN_ROSTER,
  filterComplaints,
  formatRelativeTime,
} from '../lib/labfix-logic';
import {
  ComplaintStatusLabel,
  ComputerStatusLabel,
  PriorityLabel,
} from './StatusLabel';

export function TechnicianWorkbench({
  activeTab,
  labs,
  computers,
  complaints,
  onUpdateComplaint,
  onOpenQrModal,
}) {
  const [techFilter, setTechFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedComplaintId, setSelectedComplaintId] = useState(
    complaints[0]?.id ?? null,
  );
  const [repairComment, setRepairComment] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [actionError, setActionError] = useState(null);
  const [saving, setSaving] = useState(false);

  const computersById = useMemo(
    () => new Map(computers.map((pc) => [pc.id, pc])),
    [computers],
  );
  const labsById = useMemo(
    () => new Map(labs.map((lab) => [lab.id, lab])),
    [labs],
  );

  const queue = useMemo(
    () =>
      filterComplaints(
        complaints,
        {
          search,
          labId: 'all',
          status: statusFilter,
          priority: 'all',
          category: 'all',
          assignedTechnician: techFilter,
        },
        computersById,
        labsById,
      ),
    [complaints, search, statusFilter, techFilter, computersById, labsById],
  );

  useEffect(() => {
    if (queue.length > 0 && !queue.some((c) => c.id === selectedComplaintId)) {
      setSelectedComplaintId(queue[0].id);
    }
  }, [queue, selectedComplaintId]);

  const activeComplaint = useMemo(
    () => complaints.find((c) => c.id === selectedComplaintId) ?? queue[0] ?? null,
    [complaints, queue, selectedComplaintId],
  );

  useEffect(() => {
    setResolutionText(activeComplaint?.resolutionSummary ?? '');
    setRepairComment('');
    setActionError(null);
  }, [activeComplaint?.id, activeComplaint?.resolutionSummary]);

  const handleAddRepairNote = async (e) => {
    e.preventDefault();
    if (!activeComplaint) return;
    if (!repairComment.trim()) {
      setActionError('Enter diagnostic notes or parts replaced before posting.');
      return;
    }
    setActionError(null);
    setSaving(true);
    try {
      await onUpdateComplaint(activeComplaint.id, {
        comment: repairComment.trim(),
      });
      setRepairComment('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add repair note.');
    } finally {
      setSaving(false);
    }
  };

  const handleTransitionStatus = async (nextStatus) => {
    if (!activeComplaint) return;
    if (nextStatus === 'resolved' && resolutionText.trim().length < 8) {
      setActionError(
        'Enter a clear resolution summary (at least 8 characters) before closing this ticket.',
      );
      return;
    }
    setActionError(null);
    setSaving(true);
    try {
      await onUpdateComplaint(activeComplaint.id, {
        status: nextStatus,
        assignedTechnician:
          activeComplaint.assignedTechnician ??
          (techFilter !== 'all' && techFilter !== 'unassigned'
            ? techFilter
            : TECHNICIAN_ROSTER[0].name),
        resolutionSummary:
          nextStatus === 'resolved' ? resolutionText.trim() : null,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setSaving(false);
    }
  };

  if (activeTab === 'lookup') {
    return (
      <section aria-label="Workstation Lookup" className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Workstation Diagnostics &amp; QR Lookup
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect hardware specifications, current health state, and past maintenance logs for any lab PC.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {computers.map((pc) => {
            const lab = labsById.get(pc.labId);
            const openCount = complaints.filter(
              (c) => c.computerId === pc.id && c.status !== 'resolved',
            ).length;
            return (
              <div
                key={pc.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {pc.pcCode}
                    </span>
                    <ComputerStatusLabel status={pc.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {lab?.code ?? 'LAB'} · {pc.seatLabel}
                  </p>
                  <p className="text-xs text-slate-700 mt-2">
                    {pc.cpu} · {pc.ram} · {pc.storage}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{pc.os}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {openCount} open {openCount === 1 ? 'task' : 'tasks'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenQrModal(pc)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:underline whitespace-nowrap"
                  >
                    <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>QR &amp; History</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  const activeComputer = activeComplaint
    ? computersById.get(activeComplaint.computerId)
    : undefined;
  const activeLab = activeComplaint ? labsById.get(activeComplaint.labId) : undefined;
  const priorComputerIssues = activeComputer
    ? complaints.filter(
        (c) => c.computerId === activeComputer.id && c.id !== activeComplaint?.id,
      )
    : [];

  return (
    <section aria-label="Technician Maintenance Workbench" className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Technician Maintenance Workbench
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Desktop repair queue for lab assistants and technicians to diagnose, log, and resolve workstation issues.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="workbench-tech-select" className="text-xs font-medium text-slate-600">
            Technician View:
          </label>
          <select
            id="workbench-tech-select"
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="all">All Assigned &amp; Open</option>
            <option value="unassigned">Unassigned Queue</option>
            {TECHNICIAN_ROSTER.map((tech) => (
              <option key={tech.id} value={tech.name}>
                {tech.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Workbench Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="group"
          aria-label="Filter workbench queue by status"
        >
          {['all', 'pending', 'in_progress', 'resolved'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'all'
                ? 'All Tasks'
                : st === 'in_progress'
                  ? 'In Progress'
                  : st === 'pending'
                    ? 'Pending'
                    : 'Resolved'}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="workbench-search" className="sr-only">
            Search workbench tasks
          </label>
          <input
            id="workbench-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ticket, PC code, or issue..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {/* Master-Detail Desktop Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Queue */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Maintenance Queue ({queue.length})
            </span>
          </div>

          {queue.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No maintenance tasks match the current filter.
            </div>
          ) : (
            <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-200">
              {queue.map((item) => {
                const pc = computersById.get(item.computerId);
                const lab = labsById.get(item.labId);
                const isSelected = activeComplaint?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedComplaintId(item.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full text-left p-4 transition-colors block ${
                      isSelected
                        ? 'bg-blue-50/70'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {item.ticketNumber} · {pc?.pcCode ?? `PC-${item.computerId}`}
                      </span>
                      <PriorityLabel priority={item.priority} />
                    </div>
                    <p className="text-sm font-medium text-slate-900 line-clamp-1">
                      {item.title}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-2 text-xs text-slate-500">
                      <ComplaintStatusLabel status={item.status} />
                      <span className="font-mono tabular-nums">
                        {lab?.code ?? 'LAB'} · {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail Console */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {!activeComplaint ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              Select a maintenance ticket from the queue to inspect workstation details and log repairs.
            </p>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {activeComplaint.ticketNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeComplaint.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Reported by {activeComplaint.reporterName} (
                      <span className="font-mono">{activeComplaint.reporterStudentId}</span>)
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {activeComplaint.title}
                  </h2>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <ComplaintStatusLabel status={activeComplaint.status} />
                  <PriorityLabel priority={activeComplaint.priority} />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Reported Problem Description
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeComplaint.description}
                </p>
              </div>

              {/* Workstation Hardware Spec Strip */}
              {activeComputer ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {activeComputer.pcCode}
                      </span>
                      <span className="text-xs text-slate-500">
                        {activeLab?.code ?? 'LAB'} · {activeComputer.seatLabel}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenQrModal(activeComputer)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline whitespace-nowrap"
                    >
                      <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>QR &amp; Full History</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">CPU</span>
                      <span className="font-medium text-slate-800">{activeComputer.cpu}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Memory</span>
                      <span className="font-medium text-slate-800">{activeComputer.ram}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Storage</span>
                      <span className="font-medium text-slate-800">{activeComputer.storage}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">OS</span>
                      <span className="font-medium text-slate-800">{activeComputer.os}</span>
                    </div>
                  </div>
                </div>
              ) : null}

              {actionError ? (
                <p
                  role="alert"
                  className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg"
                >
                  {actionError}
                </p>
              ) : null}

              {/* Resolution & Status Controls */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div>
                  <label
                    htmlFor="workbench-resolution-input"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Resolution Summary / Solution Applied
                  </label>
                  <textarea
                    id="workbench-resolution-input"
                    rows={2}
                    value={resolutionText}
                    onChange={(e) => setResolutionText(e.target.value)}
                    placeholder="Document root cause, hardware swapped, or configuration fixed..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeComplaint.status === 'pending' ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleTransitionStatus('in_progress')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start Repair (In Progress)</span>
                    </button>
                  ) : null}

                  {activeComplaint.status !== 'resolved' ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleTransitionStatus('resolved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mark Resolved</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleTransitionStatus('in_progress')}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      Reopen Ticket
                    </button>
                  )}
                </div>
              </div>

              {/* Add Diagnostic Comment */}
              <form onSubmit={handleAddRepairNote} className="space-y-2">
                <label
                  htmlFor="workbench-comment-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Add Diagnostic Comment
                </label>
                <div className="flex gap-2">
                  <input
                    id="workbench-comment-input"
                    type="text"
                    value={repairComment}
                    onChange={(e) => setRepairComment(e.target.value)}
                    placeholder="Log diagnostic test results or spare part checks..."
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 disabled:opacity-60 whitespace-nowrap"
                  >
                    Post Note
                  </button>
                </div>
              </form>

              {/* Maintenance Log */}
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-700">
                  Ticket Repair Log ({activeComplaint.logs.length})
                </h3>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {activeComplaint.logs.map((log) => (
                    <div key={log.id} className="p-3 text-xs">
                      <div className="flex items-center justify-between text-slate-500 mb-0.5">
                        <span>
                          <strong className="font-medium text-slate-800">{log.authorName}</strong>{' '}
                          · {log.authorRole}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatRelativeTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="text-slate-700 text-sm">{log.message}</p>
                    </div>
                  ))}
                </div>
              </div>

              {priorComputerIssues.length > 0 ? (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Prior Maintenance on {activeComputer?.pcCode} ({priorComputerIssues.length})
                  </h3>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {priorComputerIssues.map((prev) => (
                      <button
                        key={prev.id}
                        type="button"
                        onClick={() => setSelectedComplaintId(prev.id)}
                        className="w-full text-left p-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-medium text-slate-800 mr-2">
                            {prev.ticketNumber}
                          </span>
                          <span className="text-xs text-slate-700 truncate">{prev.title}</span>
                        </div>
                        <ComplaintStatusLabel status={prev.status} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
