import { useEffect, useMemo, useState } from 'react';
import { Monitor, QrCode, Search, Wrench } from 'lucide-react';
import {
  COMPLAINT_PRIORITIES,
  PROBLEM_CATEGORIES,
  filterComplaints,
  formatRelativeTime,
  resolveComputerByQrInput,
  validateComplaintSubmission,
} from '../lib/labfix-logic';
import {
  ComplaintStatusLabel,
  ComputerStatusLabel,
  PriorityLabel,
} from './StatusLabel';

export function StudentPortal({
  activeTab,
  profile,
  labs,
  computers,
  complaints,
  preselectedComputer,
  onClearPreselectedComputer,
  onNavigateTab,
  onSubmitComplaint,
  onOpenComplaint,
  onOpenQrModal,
}) {
  const [selectedLabId, setSelectedLabId] = useState(labs[0]?.id ?? 1);
  const [selectedComputerId, setSelectedComputerId] = useState(computers[0]?.id ?? '');
  const [qrInput, setQrInput] = useState('');
  const [qrMessage, setQrMessage] = useState(null);

  const [reporterName, setReporterName] = useState(profile.fullName);
  const [reporterStudentId, setReporterStudentId] = useState(
    profile.studentOrStaffId || '251-35-118',
  );
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState(null);

  // My complaints filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (profile.fullName) setReporterName(profile.fullName);
    if (profile.studentOrStaffId) setReporterStudentId(profile.studentOrStaffId);
  }, [profile]);

  useEffect(() => {
    if (preselectedComputer) {
      setSelectedLabId(preselectedComputer.labId);
      setSelectedComputerId(preselectedComputer.id);
      setQrMessage({
        type: 'success',
        text: `Selected ${preselectedComputer.pcCode} (${preselectedComputer.seatLabel}).`,
      });
      onClearPreselectedComputer();
    }
  }, [preselectedComputer, onClearPreselectedComputer]);

  const computersById = useMemo(
    () => new Map(computers.map((pc) => [pc.id, pc])),
    [computers],
  );
  const labsById = useMemo(
    () => new Map(labs.map((lab) => [lab.id, lab])),
    [labs],
  );

  const computersInSelectedLab = useMemo(
    () => computers.filter((pc) => pc.labId === selectedLabId),
    [computers, selectedLabId],
  );

  const selectedComputer = selectedComputerId
    ? computersById.get(Number(selectedComputerId))
    : undefined;
  const selectedLab = labsById.get(selectedLabId);

  const handleSelectLab = (labId) => {
    setSelectedLabId(labId);
    const firstPc = computers.find((pc) => pc.labId === labId);
    setSelectedComputerId(firstPc ? firstPc.id : '');
    setQrMessage(null);
  };

  const handleQrLookup = (rawCode) => {
    const query = rawCode ?? qrInput;
    const match = resolveComputerByQrInput(computers, query);
    if (!match) {
      setQrMessage({
        type: 'error',
        text: `No workstation found for "${query.trim() || 'empty input'}". Try DIU-L101-PC04.`,
      });
      return;
    }
    setSelectedLabId(match.labId);
    setSelectedComputerId(match.id);
    setQrInput(match.pcCode);
    setQrMessage({
      type: 'success',
      text: `QR matched ${match.pcCode} in ${labsById.get(match.labId)?.code ?? 'Lab'} (${match.seatLabel}).`,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);
    setCreatedTicket(null);

    const validation = validateComplaintSubmission({
      labId: selectedLabId,
      computerId: selectedComputerId,
      category,
      priority,
      title,
      description,
      reporterName,
      reporterStudentId,
    });

    setFieldErrors(validation.errors);
    if (!validation.valid) return;

    setSubmitting(true);
    try {
      const created = await onSubmitComplaint({
        labId: Number(selectedLabId),
        computerId: Number(selectedComputerId),
        category,
        priority,
        title: title.trim(),
        description: description.trim(),
        reporterName: reporterName.trim(),
        reporterStudentId: reporterStudentId.trim(),
      });
      setCreatedTicket(created);
      setTitle('');
      setDescription('');
      setCategory('');
      setPriority('medium');
      setFieldErrors({});
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const myFilteredComplaints = useMemo(() => {
    return filterComplaints(
      complaints,
      {
        search: searchQuery,
        labId: 'all',
        status: statusFilter,
        priority: 'all',
        category: 'all',
        assignedTechnician: 'all',
      },
      computersById,
      labsById,
    );
  }, [complaints, searchQuery, statusFilter, computersById, labsById]);

  if (activeTab === 'my-complaints') {
    return (
      <section aria-label="My Submitted Complaints" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Submitted Lab Complaints
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Track repair status, assigned technicians, and maintenance resolutions in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('report')}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 transition-colors whitespace-nowrap shrink-0 self-start"
          >
            Report New Issue
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="group"
            aria-label="Filter complaints by status"
          >
            {['all', 'pending', 'in_progress', 'resolved'].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'all'
                  ? 'All Statuses'
                  : status === 'in_progress'
                    ? 'In Progress'
                    : status === 'pending'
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
            <label htmlFor="student-complaint-search" className="sr-only">
              Search complaints
            </label>
            <input
              id="student-complaint-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket, PC code, or issue..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>
        </div>

        {myFilteredComplaints.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
            <p className="text-base font-semibold text-slate-900">
              No matching complaints found
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Adjust your search filter or submit a new computer lab issue report to start tracking repairs.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {myFilteredComplaints.map((complaint) => {
              const pc = computersById.get(complaint.computerId);
              const lab = labsById.get(complaint.labId);
              return (
                <div
                  key={complaint.id}
                  className="p-5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {complaint.ticketNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {pc?.pcCode ?? `PC-${complaint.computerId}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{lab?.code ?? 'LAB'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{complaint.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatRelativeTime(complaint.createdAt)}
                      </span>
                    </div>

                    <h2 className="text-base font-semibold text-slate-900 truncate">
                      {complaint.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <ComplaintStatusLabel status={complaint.status} />
                      <PriorityLabel priority={complaint.priority} />
                      <span>
                        Technician:{' '}
                        <strong className="font-medium text-slate-800">
                          {complaint.assignedTechnician ?? 'Awaiting assignment'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenComplaint(complaint)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      View Timeline ({complaint.logs.length})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-label="Report Laboratory Computer Issue" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Report a Computer Lab Issue
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Select your laboratory workstation or scan its QR asset ID to file a maintenance ticket.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('my-complaints')}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start"
        >
          Track My Complaints ({complaints.length})
        </button>
      </div>

      {createdTicket ? (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm font-semibold text-emerald-950">
              Complaint {createdTicket.ticketNumber} submitted successfully
            </p>
            <p className="text-xs text-emerald-800 mt-0.5">
              {computersById.get(createdTicket.computerId)?.pcCode} has been flagged for
              department triage and technician assignment.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenComplaint(createdTicket)}
              className="px-3.5 py-1.5 text-xs font-medium text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap"
            >
              Inspect Ticket
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('my-complaints')}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap"
            >
              View All Tickets
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 columns: QR Lookup + Interactive Lab Workstation Grid */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Quick QR / Asset ID Lookup
                </h2>
                <p className="text-xs text-slate-500">
                  Enter the PC code or QR label printed on the monitor bezel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleQrLookup('LABFIX:DIU-L101-PC05')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-900 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap self-start"
              >
                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Simulate QR Scan</span>
              </button>
            </div>

            <div className="flex gap-2">
              <label htmlFor="qr-lookup-input" className="sr-only">
                PC Code or QR Token
              </label>
              <input
                id="qr-lookup-input"
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQrLookup();
                  }
                }}
                placeholder="e.g., DIU-L101-PC04 or LABFIX:DIU-L101-PC04"
                className="flex-1 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
              <button
                type="button"
                onClick={() => handleQrLookup()}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Find PC
              </button>
            </div>

            {qrMessage ? (
              <p
                className={`text-xs px-3 py-2 rounded-lg border ${
                  qrMessage.type === 'success'
                    ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                    : 'text-red-700 bg-red-50 border-red-200'
                }`}
              >
                {qrMessage.text}
              </p>
            ) : null}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Select Laboratory &amp; Workstation
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedLab
                    ? `${selectedLab.name} · ${selectedLab.building}`
                    : 'Choose a room below'}
                </p>
              </div>
              {selectedComputer ? (
                <button
                  type="button"
                  onClick={() => onOpenQrModal(selectedComputer)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:underline whitespace-nowrap self-start"
                >
                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>View {selectedComputer.pcCode} QR &amp; History</span>
                </button>
              ) : null}
            </div>

            <div
              className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg"
              role="tablist"
              aria-label="Computer Laboratories"
            >
              {labs.map((lab) => {
                const isSelected = lab.id === selectedLabId;
                return (
                  <button
                    key={lab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectLab(lab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="font-mono tabular-nums">{lab.code}</span>
                  </button>
                );
              })}
            </div>

            {computersInSelectedLab.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center border border-dashed border-slate-200 rounded-lg">
                No workstations registered in this laboratory yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {computersInSelectedLab.map((pc) => {
                  const isSelected = Number(selectedComputerId) === pc.id;
                  return (
                    <button
                      key={pc.id}
                      type="button"
                      onClick={() => setSelectedComputerId(pc.id)}
                      aria-pressed={isSelected}
                      className={`text-left p-3 rounded-xl border transition-colors ${
                        isSelected
                          ? 'border-blue-900 bg-blue-50/50 ring-1 ring-blue-900'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-1.5">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[13px] font-semibold text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                          {pc.status === 'under_maintenance' ? (
                            <Wrench className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                          ) : (
                            <Monitor className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                          )}
                          <span>{pc.pcCode}</span>
                        </span>
                        <ComputerStatusLabel status={pc.status} />
                      </div>
                      <p className="text-xs text-slate-600">{pc.seatLabel}</p>
                      <p className="text-[11px] text-slate-500 mt-1 truncate">
                        {pc.cpu} · {pc.os}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 columns: Issue Submission Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Complaint Details
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Target Workstation:{' '}
              <strong className="font-mono font-semibold text-slate-900">
                {selectedComputer?.pcCode ?? 'Select a PC on the left'}
              </strong>
            </p>
          </div>

          {submitError ? (
            <p
              role="alert"
              className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg"
            >
              {submitError}
            </p>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="report-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Student Name
              </label>
              <input
                id="report-name"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="e.g., Mehedi Hasan Abid"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
              {fieldErrors.reporterName ? (
                <p className="text-xs text-red-700 mt-1">{fieldErrors.reporterName}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="report-student-id"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Student ID
              </label>
              <input
                id="report-student-id"
                type="text"
                value={reporterStudentId}
                onChange={(e) => setReporterStudentId(e.target.value)}
                placeholder="251-35-118"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
              {fieldErrors.reporterStudentId ? (
                <p className="text-xs text-red-700 mt-1">
                  {fieldErrors.reporterStudentId}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="report-lab-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Laboratory
              </label>
              <select
                id="report-lab-select"
                value={selectedLabId}
                onChange={(e) => handleSelectLab(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              >
                {labs.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.code} — {lab.name}
                  </option>
                ))}
              </select>
              {fieldErrors.labId ? (
                <p className="text-xs text-red-700 mt-1">{fieldErrors.labId}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="report-pc-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                PC Number
              </label>
              <select
                id="report-pc-select"
                value={selectedComputerId}
                onChange={(e) =>
                  setSelectedComputerId(e.target.value ? Number(e.target.value) : '')
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              >
                <option value="">Select workstation...</option>
                {computersInSelectedLab.map((pc) => (
                  <option key={pc.id} value={pc.id}>
                    {pc.pcCode} ({pc.seatLabel})
                  </option>
                ))}
              </select>
              {fieldErrors.computerId ? (
                <p className="text-xs text-red-700 mt-1">{fieldErrors.computerId}</p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="report-category"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Problem Category
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              >
                <option value="">Select category...</option>
                {PROBLEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category ? (
                <p className="text-xs text-red-700 mt-1">{fieldErrors.category}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="report-priority"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Urgency / Priority
              </label>
              <select
                id="report-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              >
                {COMPLAINT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="report-title"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Issue Summary Title
            </label>
            <input
              id="report-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Keyboard USB port unresponsive on boot"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
            {fieldErrors.title ? (
              <p className="text-xs text-red-700 mt-1">{fieldErrors.title}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="report-description"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Technical Symptoms &amp; Context
            </label>
            <textarea
              id="report-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, error messages seen, and which software or port was affected..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
            {fieldErrors.description ? (
              <p className="text-xs text-red-700 mt-1">{fieldErrors.description}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Submitting Complaint...' : 'Submit Complaint'}
          </button>
        </form>
      </div>
    </section>
  );
}
