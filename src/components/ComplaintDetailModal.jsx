import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatRelativeTime, TECHNICIAN_ROSTER } from '../lib/labfix-logic';
import { ComplaintStatusLabel, PriorityLabel } from './StatusLabel';

export function ComplaintDetailModal({
  complaint,
  computer,
  laboratory,
  viewerRole,
  onClose,
  onUpdateComplaint,
}) {
  const [comment, setComment] = useState('');
  const [resolution, setResolution] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setComment('');
    setResolution(complaint?.resolutionSummary ?? '');
    setError(null);
  }, [complaint]);

  useEffect(() => {
    if (!complaint) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [complaint, onClose]);

  if (!complaint) return null;

  const canManage = viewerRole === 'admin' || viewerRole === 'technician';

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      setError('Enter a comment before posting.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onUpdateComplaint(complaint.id, { comment: comment.trim() });
      setComment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complaint-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {complaint.ticketNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {computer?.pcCode ?? `PC-${complaint.computerId}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>{laboratory?.code ?? 'LAB'}</span>
              <span aria-hidden="true">·</span>
              <span>{complaint.category}</span>
            </div>
            <h2
              id="complaint-detail-title"
              className="text-lg font-semibold text-slate-900"
            >
              {complaint.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close complaint details"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-4">
              <ComplaintStatusLabel status={complaint.status} />
              <PriorityLabel priority={complaint.priority} />
              <span className="text-xs text-slate-500">
                Reported by <strong className="font-medium text-slate-800">{complaint.reporterName}</strong>{' '}
                (<span className="font-mono tabular-nums">{complaint.reporterStudentId}</span>)
              </span>
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {formatRelativeTime(complaint.createdAt)}
            </span>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">Issue Description</h3>
            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              {complaint.description}
            </p>
          </div>

          {complaint.resolutionSummary ? (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-emerald-800">Resolution Solution</h3>
              <p className="text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg p-3.5">
                {complaint.resolutionSummary}
              </p>
            </div>
          ) : null}

          {canManage ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <div>
                <label
                  htmlFor="detail-priority"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Priority
                </label>
                <select
                  id="detail-priority"
                  value={complaint.priority}
                  onChange={(e) =>
                    void onUpdateComplaint(complaint.id, {
                      priority: e.target.value,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="detail-tech"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Assigned Technician
                </label>
                <select
                  id="detail-tech"
                  value={complaint.assignedTechnician ?? ''}
                  onChange={(e) =>
                    void onUpdateComplaint(complaint.id, {
                      assignedTechnician: e.target.value || null,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Unassigned</option>
                  {TECHNICIAN_ROSTER.map((tech) => (
                    <option key={tech.id} value={tech.name}>
                      {tech.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="detail-status"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Status
                </label>
                <select
                  id="detail-status"
                  value={complaint.status}
                  onChange={(e) => {
                    const next = e.target.value;
                    void onUpdateComplaint(complaint.id, {
                      status: next,
                      resolutionSummary:
                        next === 'resolved'
                          ? resolution.trim() || 'Issue verified and fixed on workstation.'
                          : null,
                    });
                  }}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>
          ) : null}

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Maintenance &amp; Status Timeline ({complaint.logs.length})
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {complaint.logs.map((log) => (
                <div key={log.id} className="p-3.5 text-sm">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                    <span>
                      <strong className="font-medium text-slate-800">{log.authorName}</strong>{' '}
                      · {log.authorRole}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-700">{log.message}</p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddComment} className="space-y-2">
            {error ? (
              <p className="text-xs text-red-700">{error}</p>
            ) : null}
            <label
              htmlFor="detail-comment-input"
              className="block text-xs font-medium text-slate-700"
            >
              Add Follow-Up Note
            </label>
            <div className="flex gap-2">
              <input
                id="detail-comment-input"
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a status question or maintenance update..."
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {submitting ? 'Posting...' : 'Post Note'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
