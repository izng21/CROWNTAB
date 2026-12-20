import React, { useState } from 'react';
import { User, UserRole } from '../../types/pageant';
import { Crown, ShieldCheck, Mic, Award, X, Check, Lock, Loader2 } from 'lucide-react';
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
  const { eventConfig, isOrganizerAuthenticated, signInWithGoogle, authError } = usePageant();
  const [signingInRoleId, setSigningInRoleId] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeJudgeCount = eventConfig.judgeCount || 5;
  const judgeSeats = users
    .filter((u) => u.role === 'judge' && (u.judgeNumber || 0) <= activeJudgeCount)
    .sort((a, b) => (a.judgeNumber || 0) - (b.judgeNumber || 0));
  const organizerAccounts = users.filter((u) => u.role !== 'judge');

  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return <Crown className="w-4 h-4 text-amber-400" />;
      case 'judge':
        return <Award className="w-4 h-4 text-emerald-400" />;
      case 'auditor':
        return <ShieldCheck className="w-4 h-4 text-blue-400" />;
      case 'emcee':
        return <Mic className="w-4 h-4 text-purple-400" />;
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 text-slate-100 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h3 className="font-semibold text-lg text-slate-100">
              {isOrganizerAuthenticated ? 'Switch Active Role or Judge Seat' : 'Select Judge Seat or Organizer Login'}
            </h3>
            <p className="text-xs text-slate-400">
              Judges can switch seats immediately without logging in. Organizers and head tabulators sign in with Google.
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

        {/* Section 1: Judges (No Login Required) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-semibold">
            <span className="text-emerald-400">Board of Judges</span>
            <span className="text-slate-400">No login required</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {judgeSeats.map((user) => {
              const isCurrent = user.id === currentUser.id;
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
                      {getRoleIcon(user.role)}
                      <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                        Judge #{user.judgeNumber}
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
            })}
          </div>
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
