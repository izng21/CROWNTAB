import React, { useState } from 'react';
import { Crown, ShieldCheck, Loader2, Wifi, AlertCircle } from 'lucide-react';
import { PageantProvider, usePageant } from './context/PageantContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { HeaderNav } from './components/common/HeaderNav';
import { OfflineSyncBanner } from './components/common/OfflineSyncBanner';
import { JudgePortal } from './components/judge/JudgePortal';
import { OrganizerDashboard } from './components/organizer/OrganizerDashboard';
import { RankingsTable } from './components/organizer/RankingsTable';
import { AuditorAuditTrail } from './components/auditor/AuditorAuditTrail';
import { EmceeTeleprompter } from './components/emcee/EmceeTeleprompter';
import { PrintableTabulationReport } from './components/reports/PrintableTabulationReport';

const AuthGateScreen: React.FC = () => {
  const { signInWithGoogle, setDemoBypass, authError, eventConfig } = usePageant();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch {
      // authError state is populated in context
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/20">
            <Crown className="w-6 h-6 stroke-[2.25]" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-bold tracking-wide text-slate-100 uppercase">
              Crown<span className="text-amber-400">Tab</span>
            </h1>
            <p className="text-xs text-slate-400">{eventConfig.eventName}</p>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="font-serif text-xl font-semibold text-slate-100">
            Official Tabulation Access
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Sign in with your Google account to connect to real-time Cloud Firestore scoring, role-verified audit trails, and multi-device ballot syncing.
          </p>
        </div>

        {authError && (
          <div className="bg-rose-950/40 border border-rose-500/30 rounded-xl p-3.5 text-xs text-rose-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-amber-500/15"
          >
            {isSigningIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Connecting Google Session...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Sign in with Google</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDemoBypass(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-medium transition-colors"
          >
            Continue in Local Offline Preview
          </button>
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            Offline-Resilient Firestore Persistence
          </span>
          <span>RBAC Verified</span>
        </div>
      </div>
    </div>
  );
};

const MainAppContent: React.FC = () => {
  const {
    authReady,
    authUser,
    demoBypass,
    isCloudLoading,
    activeView,
    eventConfig,
    currentUser
  } = usePageant();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
        <p className="text-sm font-medium">Verifying CrownTab authentication...</p>
      </div>
    );
  }

  if (!authUser && !demoBypass) {
    return <AuthGateScreen />;
  }

  if (authUser && isCloudLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
        <p className="text-sm font-medium">Synchronizing Cloud Firestore tabulation state...</p>
      </div>
    );
  }

  // If currentUser is a Judge, isolate views: they only have access to JudgePortal and RankingsTable
  const effectiveView =
    currentUser.role === 'judge' && !['judge_pad', 'rankings'].includes(activeView)
      ? 'judge_pad'
      : activeView;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-amber-500 selection:text-slate-950">
      <HeaderNav />
      <OfflineSyncBanner />

      <main className="flex-1 w-full">
        {effectiveView === 'judge_pad' && <JudgePortal />}
        {effectiveView === 'organizer_dashboard' && <OrganizerDashboard />}
        {effectiveView === 'rankings' && <RankingsTable />}
        {effectiveView === 'audit_trail' && <AuditorAuditTrail />}
        {effectiveView === 'emcee_stage' && <EmceeTeleprompter />}
        {effectiveView === 'reports' && <PrintableTabulationReport />}
      </main>

      {/* Quiet, clean footer */}
      <footer className="no-print mt-auto border-t border-slate-900 bg-slate-950 text-xs text-slate-400 py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-serif font-bold text-slate-300">CrownTab</span>
            <span aria-hidden="true">·</span>
            <span>{eventConfig.sanctioningBody}</span>
            <span aria-hidden="true">·</span>
            <span>{eventConfig.edition}</span>
          </div>

          <div className="flex items-center gap-4 text-slate-400">
            <span>Offline-Resilient Real-Time Tabulation</span>
            <span aria-hidden="true">·</span>
            <span>Audited & Certified by Board of Scrutineers</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PageantProvider>
        <MainAppContent />
      </PageantProvider>
    </ErrorBoundary>
  );
}
