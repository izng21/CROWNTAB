import React, { useState } from 'react';
import { EventStage, User, UserRole } from '../../types/pageant';
import { Crown, ShieldCheck, Mic, Award, X, Check, Lock, Loader2, UserPlus } from 'lucide-react';
import { sounds } from '../../utils/soundEffects';
import { usePageant } from '../../context/PageantContext';

interface RoleSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  currentUser: User;
  onSelectUser: (user: User) => void;
}

export const RoleSwitchModal: React.FC<RoleSwitchModalProps> = ({
  isOpen,
  onClose,
  users,
  currentUser,
  onSelectUser
}) => {
  const {
    prePageantJudges,
    coronationJudges,
    addJudge,
    isOrganizerAuthenticated,
    signInWithGoogle,
    authError
  } = usePageant();
  const [signingInRoleId, setSigningInRoleId] = useState<string | null>(null);
  const [showCheckInForm, setShowCheckInForm] = useState(false);
  const [newJudgeName, setNewJudgeName] = useState('');
  const [newJudgeTitle, setNewJudgeTitle] = useState('');
  const [newJudgeStage, setNewJudgeStage] = useState<EventStage>('pre_pageant');
  const [isCheckingIn, setIsCheckingIn] = useState(false);

  if (!isOpen) return null;

  const organizerAccounts = users.filter((u) => u.role !== 'judge');

  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return <Crown className="w-4 h-4 text-amber-400" />;
      case 'judge':
        return <Award className="w-4 h-4 text-blue-400" />;
      case 'auditor':
        return <ShieldCheck className="w-4 h-4 text-blue-300" />;
      case 'emcee':
        return <Mic className="w-4 h-4 text-rose-400" />;
    }
  };

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return 'Head Tabulator';
      case 'judge':
        return 'Board of Judges';
      case 'auditor':
        return 'Audit & Scrutiny';
      case 'emcee':
        return 'Stage Host';
    }
  };

  const handleJudgeCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJudgeName.trim() || isCheckingIn) return;
    setIsCheckingIn(true);
    try {
      const created = await addJudge({
        name: newJudgeName.trim(),
        title: newJudgeTitle.trim() || undefined,
        eventStage: newJudgeStage
      });
      setNewJudgeName('');
      setNewJudgeTitle('');
      setShowCheckInForm(false);
      onSelectUser(created);
      onClose();
    } finally {
      setIsCheckingIn(false);
    }
  };

  const handleSelectOrganizer = async (user: User) => {
    sounds.playTap();
    if (isOrganizerAuthenticated) {
      onSelectUser(user);
      onClose();
      return;
    }

    setSigningInRoleId(user.id);
    try {
      await signInWithGoogle(user);
      onClose();
    } catch {
      // Error displayed inline via authError
    } finally {
      setSigningInRoleId(null);
    }
  };

  const renderJudgeButton = (user: User) => {
    const isCurrent = user.id === currentUser.id;
    const isPre = user.eventStage === 'pre_pageant';
    return (
      <button
        key={user.id}
        type="button"
        onClick={() => {
          sounds.playTap();
          onSelectUser(user);
          onClose();
        }}
        className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 ${
          isCurrent
            ? 'bg-amber-500/10 border-amber-500/40 ring-1 ring-amber-500/30'
            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-950'
        }`}
      >
        <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-xs shrink-0 text-slate-200">
          {user.avatar || user.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <Award className={`w-3.5 h-3.5 ${isPre ? 'text-rose-400' : 'text-blue-400'}`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isPre ? 'text-rose-400' : 'text-blue-400'}`}>
              {isPre ? 'Pre-Pageant' : 'Coronation'} #{user.judgeNumber}
            </span>
          </div>
          <div className="font-medium text-sm text-slate-100 truncate">{user.name}</div>
          <div className="text-[11px] text-slate-400 truncate">{user.title}</div>
        </div>
        {isCurrent && (
          <span className="shrink-0 p-1 rounded-full bg-amber-400 text-slate-950">
            <Check className="w-3.5 h-3.5" />
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1c060c]/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 text-slate-100 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h3 className="font-semibold text-lg text-slate-100">
              {isOrganizerAuthenticated ? 'Switch Active Role or Judge Seat' : 'Judge Check-In & Organizer Login'}
            </h3>
            <p className="text-xs text-slate-400">
              Judge counts adapt automatically to who checks in for Pre-Pageant and Coronation Night. No judge login required.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Self Check-In Form Trigger */}
        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-amber-500/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-amber-400">New Judge Arriving?</div>
              <div className="text-[11px] text-slate-400">Check in for Pre-Pageant or Coronation Night to join that panel immediately.</div>
            </div>
            <button
              type="button"
              onClick={() => setShowCheckInForm((prev) => !prev)}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{showCheckInForm ? 'Cancel' : 'Check In'}</span>
            </button>
          </div>

          {showCheckInForm && (
            <form onSubmit={handleJudgeCheckIn} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-800">
              <div className="sm:col-span-4">
                <input
                  type="text"
                  value={newJudgeName}
                  onChange={(e) => setNewJudgeName(e.target.value)}
                  placeholder="Your full name *"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
              <div className="sm:col-span-3">
                <input
                  type="text"
                  value={newJudgeTitle}
                  onChange={(e) => setNewJudgeTitle(e.target.value)}
                  placeholder="Title (optional)"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="sm:col-span-3">
                <select
                  value={newJudgeStage}
                  onChange={(e) => setNewJudgeStage(e.target.value as EventStage)}
                  className="w-full px-2.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                >
                  <option value="pre_pageant">Pre-Pageant</option>
                  <option value="coronation">Coronation Night</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isCheckingIn || !newJudgeName.trim()}
                  className="w-full h-full px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  {isCheckingIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Join'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Section 1A: Pre-Pageant Judges */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold">
            <span className="text-rose-400">Pre-Pageant Judges ({prePageantJudges.length} Logged)</span>
            <span className="text-slate-400">No login required</span>
          </div>
          {prePageantJudges.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-slate-700 text-xs text-slate-400 text-center">
              No judges checked in for Pre-Pageant yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {prePageantJudges.map(renderJudgeButton)}
            </div>
          )}
        </div>

        {/* Section 1B: Coronation Night Judges */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold">
            <span className="text-blue-400">Coronation Night Judges ({coronationJudges.length} Logged)</span>
            <span className="text-slate-400">No login required</span>
          </div>
          {coronationJudges.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-slate-700 text-xs text-slate-400 text-center">
              No judges checked in for Coronation Night yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {coronationJudges.map(renderJudgeButton)}
            </div>
          )}
        </div>

        {/* Section 2: Head Tabulator & Organizers (Google Sign-In Required) */}
        <div className="space-y-2.5 pt-4 border-t border-slate-800">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold">
            <span className="text-amber-400 flex items-center gap-1.5">
              {!isOrganizerAuthenticated && <Lock className="w-3.5 h-3.5" />}
              Head Tabulator & Organizer Consoles
            </span>
            <span className="text-slate-400">
              {isOrganizerAuthenticated ? 'Authenticated' : 'Google login required'}
            </span>
          </div>

          {authError && (
            <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200">
              {authError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {organizerAccounts.map((user) => {
              const isCurrent = isOrganizerAuthenticated && user.id === currentUser.id;
              const isSigningIn = signingInRoleId === user.id;
              return (
                <button
                  key={user.id}
                  type="button"
                  disabled={Boolean(signingInRoleId)}
                  onClick={() => void handleSelectOrganizer(user)}
                  className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 ${
                    isCurrent
                      ? 'bg-amber-500/10 border-amber-500/40 ring-1 ring-amber-500/30'
                      : 'bg-slate-950/60 border-slate-800 hover:border-amber-500/40 hover:bg-slate-950'
                  } disabled:opacity-60`}
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-xs shrink-0 text-slate-200">
                    {isSigningIn ? (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    ) : (
                      user.avatar || user.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      {getRoleIcon(user.role)}
                      <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                        {getRoleLabel(user.role)}
                      </span>
                    </div>
                    <div className="font-medium text-sm text-slate-100 truncate">{user.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {isOrganizerAuthenticated ? user.title : 'Sign in with Google to unlock'}
                    </div>
                  </div>
                  {isCurrent ? (
                    <span className="shrink-0 p-1 rounded-full bg-amber-400 text-slate-950">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  ) : !isOrganizerAuthenticated ? (
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-1" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
