import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ALLOWED_SIGNIN_DOMAIN } from '../lib/labfix-logic';

export function AuthProfileModal({
  open,
  profile,
  isSignedIn,
  onClose,
  onSaveProfile,
  onGoogleSignIn,
  onGoogleSignOut,
}) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [studentOrStaffId, setStudentOrStaffId] = useState(profile.studentOrStaffId);
  const [department, setDepartment] = useState(profile.department);
  const [role, setRole] = useState(profile.role);
  const [saving, setSaving] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setFullName(profile.fullName);
    setStudentOrStaffId(profile.studentOrStaffId);
    setDepartment(profile.department);
    setRole(profile.role);
    setError(null);
  }, [profile, open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!studentOrStaffId.trim()) {
      setError('Student or Staff ID is required.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSaveProfile({
        fullName: fullName.trim(),
        studentOrStaffId: studentOrStaffId.trim(),
        department: department.trim() || 'CSE',
        role,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleGoogleSignInClick = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Only @${ALLOWED_SIGNIN_DOMAIN} Google accounts are allowed to sign in.`,
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="profile-modal-title" className="text-lg font-semibold text-slate-900">
            Account &amp; Campus Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-700">
                {isSignedIn
                  ? 'Connected to Cloud SQL'
                  : `Preview Session · @${ALLOWED_SIGNIN_DOMAIN} required`}
              </p>
              <p className="text-xs text-slate-500 truncate">{profile.email}</p>
            </div>
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => void onGoogleSignOut()}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleGoogleSignInClick()}
                className="px-3 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? 'Signing in...' : `Sign in (@${ALLOWED_SIGNIN_DOMAIN})`}
              </button>
            )}
          </div>

          {error ? (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
              {error}
            </p>
          ) : null}

          <div>
            <label
              htmlFor="profile-fullname"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Full Name
            </label>
            <input
              id="profile-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              placeholder="e.g., Mehedi Hasan Abid"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="profile-id"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Student / Staff ID
              </label>
              <input
                id="profile-id"
                type="text"
                value={studentOrStaffId}
                onChange={(e) => setStudentOrStaffId(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                placeholder="251-35-118"
              />
            </div>

            <div>
              <label
                htmlFor="profile-dept"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Department
              </label>
              <input
                id="profile-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                placeholder="CSE"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-role"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Default Role
            </label>
            <select
              id="profile-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            >
              <option value="student">Student</option>
              <option value="admin">Department Administrator</option>
              <option value="technician">Lab Assistant / Technician</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-950 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
