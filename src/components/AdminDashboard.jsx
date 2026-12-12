import { useMemo, useState } from 'react';
import { Download, Plus, QrCode, Search } from 'lucide-react';
import {
  COMPLAINT_PRIORITIES,
  PROBLEM_CATEGORIES,
  TECHNICIAN_ROSTER,
  computeLabAnalytics,
  filterComplaints,
  formatRelativeTime,
  validateComputerForm,
  validateLabForm,
} from '../lib/labfix-logic';
import {
  ComplaintStatusLabel,
  ComputerStatusLabel,
} from './StatusLabel';

export function AdminDashboard({
  activeTab,
  labs,
  computers,
  complaints,
  onNavigateTab,
  onUpdateComplaint,
  onCreateLab,
  onCreateComputer,
  onOpenComplaint,
  onOpenQrModal,
}) {
  // Queue filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [labFilter, setLabFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Asset tab state
  const [assetLabFilter, setAssetLabFilter] = useState('all');
  const [showAddLab, setShowAddLab] = useState(false);
  const [showAddComputer, setShowAddComputer] = useState(false);

  // Add Lab form
  const [labCode, setLabCode] = useState('');
  const [labName, setLabName] = useState('');
  const [labBuilding, setLabBuilding] = useState('');
  const [labCapacity, setLabCapacity] = useState(30);
  const [labTech, setLabTech] = useState(TECHNICIAN_ROSTER[0].name);
  const [labErrors, setLabErrors] = useState({});
  const [savingLab, setSavingLab] = useState(false);

  // Add Computer form
  const [pcCode, setPcCode] = useState('');
  const [pcLabId, setPcLabId] = useState(labs[0]?.id ?? '');
  const [pcSeat, setPcSeat] = useState('');
  const [pcCpu, setPcCpu] = useState('Intel Core i5-12400');
  const [pcRam, setPcRam] = useState('16 GB DDR4');
  const [pcStorage, setPcStorage] = useState('512 GB NVMe SSD');
  const [pcOs, setPcOs] = useState('Windows 11 Pro / Ubuntu 22.04');
  const [pcErrors, setPcErrors] = useState({});
  const [savingPc, setSavingPc] = useState(false);

  const computersById = useMemo(
    () => new Map(computers.map((pc) => [pc.id, pc])),
    [computers],
  );
  const labsById = useMemo(
    () => new Map(labs.map((lab) => [lab.id, lab])),
    [labs],
  );

  const analytics = useMemo(
    () => computeLabAnalytics(labs, computers, complaints),
    [labs, computers, complaints],
  );

  const filteredQueue = useMemo(
    () =>
      filterComplaints(
        complaints,
        {
          search,
          labId: labFilter,
          status: statusFilter,
          priority: priorityFilter,
          category: categoryFilter,
          assignedTechnician: 'all',
        },
        computersById,
        labsById,
      ),
    [
      complaints,
      search,
      labFilter,
      statusFilter,
      priorityFilter,
      categoryFilter,
      computersById,
      labsById,
    ],
  );

  const filteredComputers = useMemo(() => {
    if (assetLabFilter === 'all') return computers;
    return computers.filter((pc) => pc.labId === assetLabFilter);
  }, [computers, assetLabFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Ticket',
      'Lab',
      'PC Code',
      'Category',
      'Priority',
      'Status',
      'Assigned Technician',
      'Reporter',
      'Student ID',
      'Title',
      'Created At',
    ];
    const rows = complaints.map((c) => [
      c.ticketNumber,
      labsById.get(c.labId)?.code ?? '',
      computersById.get(c.computerId)?.pcCode ?? '',
      c.category,
      c.priority,
      c.status,
      c.assignedTechnician ?? 'Unassigned',
      c.reporterName,
      c.reporterStudentId,
      `"${c.title.replace(/"/g, '""')}"`,
      c.createdAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `labfix-maintenance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddLabSubmit = async (e) => {
    e.preventDefault();
    const validation = validateLabForm(
      {
        code: labCode,
        name: labName,
        building: labBuilding,
        capacity: Number(labCapacity),
        leadTechnicianName: labTech,
      },
      labs,
    );
    setLabErrors(validation.errors);
    if (!validation.valid) return;

    setSavingLab(true);
    try {
      await onCreateLab({
        code: labCode,
        name: labName,
        building: labBuilding,
        capacity: Number(labCapacity),
        leadTechnicianName: labTech,
      });
      setLabCode('');
      setLabName('');
      setLabBuilding('');
      setShowAddLab(false);
    } catch (err) {
      setLabErrors({
        form: err instanceof Error ? err.message : 'Failed to create laboratory.',
      });
    } finally {
      setSavingLab(false);
    }
  };

  const handleAddComputerSubmit = async (e) => {
    e.preventDefault();
    const validation = validateComputerForm(
      {
        pcCode,
        labId: pcLabId,
        seatLabel: pcSeat,
        cpu: pcCpu,
        ram: pcRam,
        storage: pcStorage,
        os: pcOs,
      },
      computers,
    );
    setPcErrors(validation.errors);
    if (!validation.valid) return;

    setSavingPc(true);
    try {
      await onCreateComputer({
        pcCode,
        labId: Number(pcLabId),
        seatLabel: pcSeat,
        cpu: pcCpu,
        ram: pcRam,
        storage: pcStorage,
        os: pcOs,
      });
      setPcCode('');
      setPcSeat('');
      setShowAddComputer(false);
    } catch (err) {
      setPcErrors({
        form: err instanceof Error ? err.message : 'Failed to register workstation.',
      });
    } finally {
      setSavingPc(false);
    }
  };

  if (activeTab === 'overview') {
    return (
      <section aria-label="Department Administration Overview" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Department Maintenance Overview
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Monitor open lab complaints, workstation availability, and repair turnaround across all rooms.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV Report</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('queue')}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 transition-colors whitespace-nowrap"
            >
              Manage Complaint Queue
            </button>
          </div>
        </div>

        {/* 4-column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total Complaints</p>
            <p className="text-3xl font-semibold text-slate-900 mt-2 font-mono tabular-nums">
              {analytics.totalComplaints}
            </p>
            <p className="text-xs text-slate-600 mt-2 tabular-nums">
              {analytics.operationalPcs} of {analytics.totalPcs} PCs operational
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-red-700">Pending Triage</p>
            <p className="text-3xl font-semibold text-slate-900 mt-2 font-mono tabular-nums">
              {analytics.pendingCount}
            </p>
            <p className="text-xs text-slate-600 mt-2">
              Awaiting technician assignment
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-amber-700">In Progress</p>
            <p className="text-3xl font-semibold text-slate-900 mt-2 font-mono tabular-nums">
              {analytics.inProgressCount}
            </p>
            <p className="text-xs text-slate-600 mt-2">
              Active repairs on lab benches
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-emerald-700">Resolved Issues</p>
            <p className="text-3xl font-semibold text-slate-900 mt-2 font-mono tabular-nums">
              {analytics.resolvedCount}
            </p>
            <p className="text-xs text-slate-600 mt-2 tabular-nums">
              {analytics.resolutionRate}% resolved · {analytics.avgResolutionHours}h avg
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Issues by Lab */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Issues by Laboratory
              </h2>
              <span className="text-xs text-slate-500">Open vs Resolved</span>
            </div>

            <div className="space-y-4">
              {analytics.byLab.map((row) => {
                const maxTotal = Math.max(1, ...analytics.byLab.map((r) => r.total));
                const openPct = Math.round((row.open / maxTotal) * 100);
                const resolvedPct = Math.round((row.resolved / maxTotal) * 100);
                return (
                  <div key={row.labId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800 truncate">
                        <span className="font-mono text-slate-900">{row.labCode}</span>
                        <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                        {row.labName}
                      </span>
                      <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0 ml-2">
                        {row.open} open · {row.resolved} fixed
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                      <div
                        style={{ width: `${openPct}%` }}
                        className="bg-amber-500 h-full"
                      />
                      <div
                        style={{ width: `${resolvedPct}%` }}
                        className="bg-emerald-600 h-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Categories & Recurring PCs */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Breakdown by Problem Category
              </h2>
              <div className="divide-y divide-slate-200">
                {analytics.byCategory.map((item) => (
                  <div
                    key={item.category}
                    className="py-2 flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-700">{item.category}</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Workstations Requiring Attention
              </h2>
              <div className="divide-y divide-slate-200">
                {analytics.recurringPcs.map((row) => {
                  const pc = computersById.get(row.computerId);
                  return (
                    <div
                      key={row.computerId}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="text-sm">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {row.pcCode}
                        </span>
                        <span className="text-xs text-slate-500 ml-2">
                          {row.labCode} · {row.openIssues} open / {row.totalIssues} total
                        </span>
                      </div>
                      {pc ? (
                        <button
                          type="button"
                          onClick={() => onOpenQrModal(pc)}
                          className="text-xs font-medium text-blue-900 hover:underline whitespace-nowrap"
                        >
                          Inspect PC
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (activeTab === 'queue') {
    return (
      <section aria-label="Complaint Management Queue" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Complaint Management &amp; Assignment
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Triage incoming issues, set priorities, and assign technicians across laboratories.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            Showing {filteredQueue.length} of {complaints.length} tickets
          </span>
        </div>

        {/* Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
              role="group"
              aria-label="Filter queue by status"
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
                    ? 'All'
                    : st === 'in_progress'
                      ? 'In Progress'
                      : st === 'pending'
                        ? 'Pending'
                        : 'Resolved'}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="admin-queue-search" className="sr-only">
                Search complaint queue
              </label>
              <input
                id="admin-queue-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket, PC, student, or title..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="filter-lab" className="block text-xs text-slate-500 mb-1">
                Laboratory
              </label>
              <select
                id="filter-lab"
                value={labFilter}
                onChange={(e) =>
                  setLabFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">All Laboratories</option>
                {labs.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.code} — {lab.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-priority"
                className="block text-xs text-slate-500 mb-1"
              >
                Priority
              </label>
              <select
                id="filter-priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">All Priorities</option>
                {COMPLAINT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="block text-xs text-slate-500 mb-1"
              >
                Category
              </label>
              <select
                id="filter-category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">All Categories</option>
                {PROBLEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* High-density Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredQueue.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                No complaints match the active filters
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setLabFilter('all');
                  setPriorityFilter('all');
                  setCategoryFilter('all');
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                    <th className="py-3 px-4">Ticket &amp; Workstation</th>
                    <th className="py-3 px-4">Issue Summary</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Assigned Technician</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredQueue.map((c) => {
                    const pc = computersById.get(c.computerId);
                    const lab = labsById.get(c.labId);
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {c.ticketNumber}
                          </div>
                          <div className="font-mono text-xs text-slate-600 tabular-nums mt-0.5">
                            {pc?.pcCode ?? `PC-${c.computerId}`} · {lab?.code ?? 'LAB'}
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top max-w-xs">
                          <div className="font-medium text-slate-900 truncate">
                            {c.title}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {c.category} · {c.reporterName} ·{' '}
                            <span className="font-mono tabular-nums whitespace-nowrap">
                              {formatRelativeTime(c.createdAt)}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <label htmlFor={`priority-${c.id}`} className="sr-only">
                            Priority for {c.ticketNumber}
                          </label>
                          <select
                            id={`priority-${c.id}`}
                            value={c.priority}
                            onChange={(e) =>
                              void onUpdateComplaint(c.id, {
                                priority: e.target.value,
                              })
                            }
                            className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white"
                          >
                            {COMPLAINT_PRIORITIES.map((p) => (
                              <option key={p} value={p}>
                                {p.charAt(0).toUpperCase() + p.slice(1)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <label htmlFor={`tech-${c.id}`} className="sr-only">
                            Assign technician for {c.ticketNumber}
                          </label>
                          <select
                            id={`tech-${c.id}`}
                            value={c.assignedTechnician ?? ''}
                            onChange={(e) =>
                              void onUpdateComplaint(c.id, {
                                assignedTechnician: e.target.value || null,
                              })
                            }
                            className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white"
                          >
                            <option value="">Unassigned</option>
                            {TECHNICIAN_ROSTER.map((tech) => (
                              <option key={tech.id} value={tech.name}>
                                {tech.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <ComplaintStatusLabel status={c.status} />
                        </td>
                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenComplaint(c)}
                            className="px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    );
  }

  // Labs & PCs Registry
  return (
    <section aria-label="Laboratories and Computer Registry" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Laboratories &amp; Workstation Registry
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage computer rooms, register unique PC numbers, and print QR identification labels.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowAddLab((prev) => !prev);
              setShowAddComputer(false);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Laboratory</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddComputer((prev) => !prev);
              setShowAddLab(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Register Workstation</span>
          </button>
        </div>
      </div>

      {showAddLab ? (
        <form
          onSubmit={handleAddLabSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Create New Laboratory
          </h2>
          {labErrors.form ? (
            <p className="text-xs text-red-700">{labErrors.form}</p>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label htmlFor="new-lab-code" className="block text-xs font-medium text-slate-700 mb-1">
                Room Code
              </label>
              <input
                id="new-lab-code"
                type="text"
                value={labCode}
                onChange={(e) => setLabCode(e.target.value)}
                placeholder="AB4-305"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
              {labErrors.code ? (
                <p className="text-xs text-red-700 mt-1">{labErrors.code}</p>
              ) : null}
            </div>
            <div className="lg:col-span-2">
              <label htmlFor="new-lab-name" className="block text-xs font-medium text-slate-700 mb-1">
                Laboratory Name
              </label>
              <input
                id="new-lab-name"
                type="text"
                value={labName}
                onChange={(e) => setLabName(e.target.value)}
                placeholder="Cybersecurity & Forensics Lab"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {labErrors.name ? (
                <p className="text-xs text-red-700 mt-1">{labErrors.name}</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="new-lab-building" className="block text-xs font-medium text-slate-700 mb-1">
                Building &amp; Floor
              </label>
              <input
                id="new-lab-building"
                type="text"
                value={labBuilding}
                onChange={(e) => setLabBuilding(e.target.value)}
                placeholder="Knowledge Tower · Floor 3"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {labErrors.building ? (
                <p className="text-xs text-red-700 mt-1">{labErrors.building}</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="new-lab-capacity" className="block text-xs font-medium text-slate-700 mb-1">
                Capacity
              </label>
              <input
                id="new-lab-capacity"
                type="number"
                value={labCapacity}
                onChange={(e) => setLabCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="w-64">
              <label htmlFor="new-lab-tech" className="block text-xs font-medium text-slate-700 mb-1">
                Lead Lab Technician
              </label>
              <select
                id="new-lab-tech"
                value={labTech}
                onChange={(e) => setLabTech(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TECHNICIAN_ROSTER.map((tech) => (
                  <option key={tech.id} value={tech.name}>
                    {tech.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 self-end">
              <button
                type="button"
                onClick={() => setShowAddLab(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingLab}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 disabled:opacity-60"
              >
                {savingLab ? 'Saving...' : 'Save Laboratory'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {showAddComputer ? (
        <form
          onSubmit={handleAddComputerSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Register New Workstation
          </h2>
          {pcErrors.form ? (
            <p className="text-xs text-red-700">{pcErrors.form}</p>
          ) : null}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label htmlFor="new-pc-code" className="block text-xs font-medium text-slate-700 mb-1">
                Unique PC Code
              </label>
              <input
                id="new-pc-code"
                type="text"
                value={pcCode}
                onChange={(e) => setPcCode(e.target.value)}
                placeholder="DIU-L101-PC07"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
              {pcErrors.pcCode ? (
                <p className="text-xs text-red-700 mt-1">{pcErrors.pcCode}</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="new-pc-lab" className="block text-xs font-medium text-slate-700 mb-1">
                Laboratory
              </label>
              <select
                id="new-pc-lab"
                value={pcLabId}
                onChange={(e) => setPcLabId(e.target.value ? Number(e.target.value) : '')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {labs.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.code} — {lab.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-pc-seat" className="block text-xs font-medium text-slate-700 mb-1">
                Seat Location
              </label>
              <input
                id="new-pc-seat"
                type="text"
                value={pcSeat}
                onChange={(e) => setPcSeat(e.target.value)}
                placeholder="Row C · Seat 07"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {pcErrors.seatLabel ? (
                <p className="text-xs text-red-700 mt-1">{pcErrors.seatLabel}</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="new-pc-cpu" className="block text-xs font-medium text-slate-700 mb-1">
                Processor
              </label>
              <input
                id="new-pc-cpu"
                type="text"
                value={pcCpu}
                onChange={(e) => setPcCpu(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="new-pc-ram" className="block text-xs font-medium text-slate-700 mb-1">
                Memory &amp; Storage
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="RAM Capacity"
                  type="text"
                  value={pcRam}
                  onChange={(e) => setPcRam(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  aria-label="Storage Capacity"
                  type="text"
                  value={pcStorage}
                  onChange={(e) => setPcStorage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label htmlFor="new-pc-os" className="block text-xs font-medium text-slate-700 mb-1">
                Operating System
              </label>
              <input
                id="new-pc-os"
                type="text"
                value={pcOs}
                onChange={(e) => setPcOs(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddComputer(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPc}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 disabled:opacity-60"
            >
              {savingPc ? 'Registering...' : 'Register Workstation'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Lab Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {labs.map((lab) => {
          const labPcs = computers.filter((pc) => pc.labId === lab.id);
          const openTickets = complaints.filter(
            (c) => c.labId === lab.id && c.status !== 'resolved',
          ).length;
          return (
            <div
              key={lab.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-xs font-semibold text-blue-900">
                    {lab.code}
                  </span>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                    {lab.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{lab.building}</p>
                </div>
                <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                  {labPcs.length} / {lab.capacity} PCs
                </span>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs text-slate-600">
                <span>Lead: {lab.leadTechnicianName}</span>
                <span className="font-mono tabular-nums">
                  {openTickets} open {openTickets === 1 ? 'issue' : 'issues'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Computers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Registered Workstations ({filteredComputers.length})
          </h2>
          <div className="flex items-center gap-2">
            <label htmlFor="asset-lab-filter" className="text-xs text-slate-600">
              Filter by Lab:
            </label>
            <select
              id="asset-lab-filter"
              value={assetLabFilter}
              onChange={(e) =>
                setAssetLabFilter(
                  e.target.value === 'all' ? 'all' : Number(e.target.value),
                )
              }
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">All Laboratories</option>
              {labs.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">PC Code</th>
                <th className="py-3 px-4">Lab &amp; Seat</th>
                <th className="py-3 px-4">Specifications</th>
                <th className="py-3 px-4">Condition</th>
                <th className="py-3 px-4 text-right">QR &amp; History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredComputers.map((pc) => {
                const lab = labsById.get(pc.labId);
                return (
                  <tr key={pc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {pc.pcCode}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      <span className="font-mono font-medium">{lab?.code ?? 'LAB'}</span> ·{' '}
                      {pc.seatLabel}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {pc.cpu} · {pc.ram} · {pc.os}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <ComputerStatusLabel status={pc.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenQrModal(pc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-900 hover:bg-slate-100 rounded-md transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>QR &amp; History</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
