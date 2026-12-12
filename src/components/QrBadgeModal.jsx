import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { formatRelativeTime } from '../lib/labfix-logic';
import { QrCodeSvg } from './QrCodeSvg';
import { ComplaintStatusLabel, ComputerStatusLabel } from './StatusLabel';

export function QrBadgeModal({
  computer,
  laboratory,
  complaints,
  onClose,
  onReportForComputer,
}) {
  useEffect(() => {
    if (!computer) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [computer, onClose]);

  if (!computer) return null;

  const pcHistory = complaints.filter((c) => c.computerId === computer.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2
              id="qr-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Workstation Asset &amp; QR Identification
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {laboratory?.code ?? 'LAB'} · {laboratory?.name ?? 'Computer Lab'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workstation asset modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center pb-6 border-b border-slate-200">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center gap-2 shrink-0">
              <QrCodeSvg
                value={computer.qrToken}
                size={140}
                label={`QR asset tag for ${computer.pcCode}`}
              />
              <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                {computer.qrToken}
              </span>
            </div>

            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
                  {computer.pcCode}
                </span>
                <ComputerStatusLabel status={computer.status} />
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Location</dt>
                  <dd className="font-medium text-slate-800">{computer.seatLabel}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Processor</dt>
                  <dd className="font-medium text-slate-800">{computer.cpu}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Memory &amp; Storage</dt>
                  <dd className="font-medium text-slate-800">
                    {computer.ram} · {computer.storage}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Operating System</dt>
                  <dd className="font-medium text-slate-800">{computer.os}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Print QR Label</span>
                </button>
                {onReportForComputer ? (
                  <button
                    type="button"
                    onClick={() => {
                      onReportForComputer(computer);
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 transition-colors whitespace-nowrap"
                  >
                    <span>Report Issue on This PC</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Maintenance History ({pcHistory.length})
            </h3>
            {pcHistory.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 border border-dashed border-slate-200 rounded-lg text-center">
                No technical issues or repairs logged for this workstation yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {pcHistory.map((item) => (
                  <div key={item.id} className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
                        <span className="font-mono font-medium text-slate-800 tabular-nums">
                          {item.ticketNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(item.createdAt)}</span>
                      </div>
                      <ComplaintStatusLabel status={item.status} />
                    </div>
                    <p className="text-sm font-medium text-slate-900">{item.title}</p>
                    {item.resolutionSummary ? (
                      <p className="text-xs text-emerald-800 bg-emerald-50/70 px-2.5 py-1.5 rounded">
                        Resolution: {item.resolutionSummary}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
