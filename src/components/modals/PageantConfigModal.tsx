import React, { useState } from 'react';
import { usePageant } from '../../context/PageantContext';
import { 
  Settings, 
  X, 
  Check, 
  Users, 
  Calendar, 
  Award, 
  Layers, 
  Plus, 
  Trash2, 
  Edit3, 
  Shield, 
  Sparkles,
  Sliders
} from 'lucide-react';
import { Contestant, ContestantDivision, EventStage, User } from '../../types/pageant';
import { ContestantFormModal } from './ContestantFormModal';
import { sounds } from '../../utils/soundEffects';

interface PageantConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PageantConfigModal: React.FC<PageantConfigModalProps> = ({ isOpen, onClose }) => {
  const {
    eventConfig,
    updateEventConfig,
    prePageantJudges,
    coronationJudges,
    addJudge,
    updateJudge,
    deleteJudge,
    contestants,
    addContestant,
    updateContestant,
    deleteContestant,
    segments,
    addSegment,
    updateSegment,
    deleteSegment,
    applyPrePageantCoronationTemplate
  } = usePageant();

  const [activeTab, setActiveTab] = useState<'details' | 'judges' | 'candidates' | 'segments'>('details');

  // Event Details State
  const [eventName, setEventName] = useState(eventConfig.eventName);
  const [edition, setEdition] = useState(eventConfig.edition);
  const [venue, setVenue] = useState(eventConfig.venue);
  const [date, setDate] = useState(eventConfig.date);
  const [hostCity, setHostCity] = useState(eventConfig.hostCity);
  const [sanctioningBody, setSanctioningBody] = useState(eventConfig.sanctioningBody);

  // Candidate modal state
  const [isCandidateModalOpen, setIsCandidateModalOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<Contestant | null>(null);
  const [rosterFilter, setRosterFilter] = useState<'all' | ContestantDivision>('all');

  // Add Judge inline form state
  const [newJudgeName, setNewJudgeName] = useState('');
  const [newJudgeTitle, setNewJudgeTitle] = useState('');
  const [newJudgeStage, setNewJudgeStage] = useState<EventStage>('coronation');
  const [isAddingJudge, setIsAddingJudge] = useState(false);

  // Add Segment inline form state
  const [newSegmentName, setNewSegmentName] = useState('');
  const [newSegmentStage, setNewSegmentStage] = useState<EventStage>('coronation');
  const [newSegmentWeight, setNewSegmentWeight] = useState('10');

  // Status feedback
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setEventName(eventConfig.eventName);
      setEdition(eventConfig.edition);
      setVenue(eventConfig.venue);
      setDate(eventConfig.date);
      setHostCity(eventConfig.hostCity);
      setSanctioningBody(eventConfig.sanctioningBody);
    }
  }, [isOpen, eventConfig]);

  if (!isOpen) return null;

  const femaleCount = contestants.filter(c => (c.division || 'female') === 'female').length;
  const maleCount = contestants.filter(c => c.division === 'male').length;
  const filteredContestants = rosterFilter === 'all'
    ? contestants
    : contestants.filter(c => (c.division || 'female') === rosterFilter);

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    updateEventConfig({
      eventName: eventName.trim(),
      edition: edition.trim(),
      venue: venue.trim(),
      date: date.trim(),
      hostCity: hostCity.trim(),
      sanctioningBody: sanctioningBody.trim()
    });
    setSavedFeedback('Pageant event details saved successfully!');
    setTimeout(() => setSavedFeedback(null), 3000);
  };

  const handleAddJudge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJudgeName.trim() || isAddingJudge) return;
    setIsAddingJudge(true);
    try {
      const created = await addJudge({
        name: newJudgeName.trim(),
        title: newJudgeTitle.trim() || undefined,
        eventStage: newJudgeStage
      });
      setNewJudgeName('');
      setNewJudgeTitle('');
      setSavedFeedback(
        `Added ${created.eventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'} Judge #${created.judgeNumber}: ${created.name}`
      );
      setTimeout(() => setSavedFeedback(null), 3000);
    } finally {
      setIsAddingJudge(false);
    }
  };

  const handleDeleteJudge = (j: User) => {
    const label = j.eventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation';
    if (window.confirm(`Remove ${label} Judge #${j.judgeNumber} (${j.name}) from the panel?`)) {
      deleteJudge(j.id);
    }
  };

  const handleAddSegment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSegmentName.trim();
    if (!trimmed) return;
    const parsedWeight = Math.min(100, Math.max(0, parseFloat(newSegmentWeight) || 0));
    const created = addSegment({
      name: trimmed,
      eventStage: newSegmentStage,
      weight: parsedWeight
    });
    setNewSegmentName('');
    setNewSegmentWeight('10');
    setSavedFeedback(
      `Added ${created.eventStage === 'pre_pageant' ? 'Pre-Pageant' : 'Coronation'} segment: ${created.name} (${created.weight}%)`
    );
    setTimeout(() => setSavedFeedback(null), 3000);
  };

  const handleDeleteSegment = (segId: string, segName: string) => {
    if (segments.length <= 1) return;
    if (
      window.confirm(
        `Delete segment "${segName}"? Any ballots recorded for this category will also be removed.`
      )
    ) {
      deleteSegment(segId);
      setSavedFeedback(`Removed segment: ${segName}`);
      setTimeout(() => setSavedFeedback(null), 3000);
    }
  };

  const handleOpenAddCandidate = () => {
    setEditingCandidate(null);
    setIsCandidateModalOpen(true);
  };

  const handleOpenEditCandidate = (c: Contestant) => {
    setEditingCandidate(c);
    setIsCandidateModalOpen(true);
  };

  const handleDeleteCandidate = (c: Contestant) => {
    if (window.confirm(`Are you sure you want to remove Candidate #${c.number} (${c.name}) from the pageant?`)) {
      deleteContestant(c.id);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1c060c]/80 backdrop-blur-md animate-in fade-in duration-200">
        <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-slate-100">
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-100">
                  Pageant Customization & Setup
                </h2>
                <p className="text-xs text-slate-400">
                  Customize event identity, Pre-Pageant & Coronation judge panels, candidates, and scoring categories.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-2 px-6 pt-3 border-b border-slate-800 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveTab('details');
              }}
              className={`pb-3 text-xs font-semibold whitespace-nowrap transition-colors relative ${
                activeTab === 'details'
                  ? 'text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>1. Event Identity</span>
              </span>
              {activeTab === 'details' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveTab('judges');
              }}
              className={`pb-3 text-xs font-semibold whitespace-nowrap transition-colors relative ${
                activeTab === 'judges'
                  ? 'text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>2. Judges ({prePageantJudges.length} Pre · {coronationJudges.length} Coro)</span>
              </span>
              {activeTab === 'judges' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveTab('candidates');
              }}
              className={`pb-3 text-xs font-semibold whitespace-nowrap transition-colors relative ${
                activeTab === 'candidates'
                  ? 'text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" />
                <span>3. Candidates Roster ({contestants.length})</span>
              </span>
              {activeTab === 'candidates' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-full" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveTab('segments');
              }}
              className={`pb-3 text-xs font-semibold whitespace-nowrap transition-colors relative ${
                activeTab === 'segments'
                  ? 'text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>4. Competition Segments ({segments.length})</span>
              </span>
              {activeTab === 'segments' && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400 rounded-full" />
              )}
            </button>
          </div>

          {/* Feedback banner */}
          {savedFeedback && (
            <div className="mx-6 mt-3 p-3 bg-blue-500/15 border border-blue-400/35 rounded-xl text-xs text-blue-200 flex items-center gap-2">
              <Check className="w-4 h-4 text-blue-400" />
              <span>{savedFeedback}</span>
            </div>
          )}

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* TAB 1: EVENT DETAILS */}
            {activeTab === 'details' && (
              <form onSubmit={handleSaveDetails} className="space-y-4 max-w-2xl">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Official Pageant Name *
                  </label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="e.g. Miss Grand Elegance 2026, Mr. & Ms. University"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm font-serif text-slate-100 focus:outline-none focus:border-amber-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Edition / Coronation Subtitle
                    </label>
                    <input
                      type="text"
                      value={edition}
                      onChange={(e) => setEdition(e.target.value)}
                      placeholder="e.g. 75th Annual Coronation Night"
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Sanctioning Body / Guild
                    </label>
                    <input
                      type="text"
                      value={sanctioningBody}
                      onChange={(e) => setSanctioningBody(e.target.value)}
                      placeholder="e.g. National Pageant Standards Bureau"
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Event Venue
                    </label>
                    <input
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      placeholder="e.g. Grand Theatre Ballroom"
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Host City & State/Country
                    </label>
                    <input
                      type="text"
                      value={hostCity}
                      onChange={(e) => setHostCity(e.target.value)}
                      placeholder="e.g. Las Vegas, NV"
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">
                      Coronation Date
                    </label>
                    <input
                      type="text"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      placeholder="e.g. November 12, 2026"
                      className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-400/20"
                  >
                    <Check className="w-4 h-4" />
                    Save Event Identity
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: DYNAMIC BOARD OF JUDGES (Pre-Pageant & Coronation Panels) */}
            {activeTab === 'judges' && (() => {
              const renderJudgeCard = (judge: User) => {
                const isPre = judge.eventStage === 'pre_pageant';
                return (
                  <div
                    key={judge.id}
                    className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${
                          isPre
                            ? 'text-rose-300 bg-rose-500/15 border-rose-500/30'
                            : 'text-blue-300 bg-blue-500/15 border-blue-400/35'
                        }`}
                      >
                        {isPre ? 'Pre-Pageant' : 'Coronation'} Judge #{judge.judgeNumber}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Shield className="w-3 h-3 text-amber-400" />
                          <strong className="text-slate-200 font-mono">{judge.pin}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteJudge(judge)}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                          title="Remove judge"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Judge Name</label>
                      <input
                        type="text"
                        value={judge.name}
                        onChange={(e) => updateJudge(judge.id, { name: e.target.value })}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500 font-medium"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Title / Credentials</label>
                        <input
                          type="text"
                          value={judge.title}
                          onChange={(e) => updateJudge(judge.id, { title: e.target.value })}
                          placeholder="e.g. Runway Coach"
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-[11px] text-slate-100 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Event Panel</label>
                        <select
                          value={isPre ? 'pre_pageant' : 'coronation'}
                          onChange={(e) => updateJudge(judge.id, { eventStage: e.target.value as EventStage })}
                          className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-[11px] text-slate-100 focus:outline-none focus:border-amber-500"
                        >
                          <option value="pre_pageant">Pre-Pageant</option>
                          <option value="coronation">Coronation</option>
                        </select>
                      </div>
                    </div>
                  </div>
                );
              };

              return (
                <div className="space-y-6">
                  {/* Dynamic Explanation + Add Judge Form */}
                  <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="font-semibold text-sm text-slate-100">
                          Dynamic Judge Panels (No Fixed Limit)
                        </h4>
                        <p className="text-xs text-slate-400">
                          Counts adjust automatically from whoever checks in for Pre-Pageant and Coronation Night (e.g. 2 for Pre-Pageant, 5 for Coronation).
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono font-bold">
                        <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30">
                          Pre: {prePageantJudges.length}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-300 border border-blue-400/35">
                          Coro: {coronationJudges.length}
                        </span>
                      </div>
                    </div>

                    <form onSubmit={handleAddJudge} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-800/80">
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          value={newJudgeName}
                          onChange={(e) => setNewJudgeName(e.target.value)}
                          placeholder="Judge full name *"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                          required
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={newJudgeTitle}
                          onChange={(e) => setNewJudgeTitle(e.target.value)}
                          placeholder="Title (optional)"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <select
                          value={newJudgeStage}
                          onChange={(e) => setNewJudgeStage(e.target.value as EventStage)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                        >
                          <option value="pre_pageant">Pre-Pageant Panel</option>
                          <option value="coronation">Coronation Panel</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          disabled={isAddingJudge || !newJudgeName.trim()}
                          className="w-full h-full px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Pre-Pageant Panel */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-xs uppercase tracking-wider text-rose-400">
                        Pre-Pageant Judges ({prePageantJudges.length} Logged)
                      </h4>
                    </div>
                    {prePageantJudges.length === 0 ? (
                      <div className="p-5 rounded-2xl border border-dashed border-slate-700 text-center text-xs text-slate-400">
                        No judges logged for Pre-Pageant yet. Add one above or have judges check in on their tablet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {prePageantJudges.map(renderJudgeCard)}
                      </div>
                    )}
                  </div>

                  {/* Coronation Night Panel */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-xs uppercase tracking-wider text-blue-400">
                        Coronation Night Judges ({coronationJudges.length} Logged)
                      </h4>
                    </div>
                    {coronationJudges.length === 0 ? (
                      <div className="p-5 rounded-2xl border border-dashed border-slate-700 text-center text-xs text-slate-400">
                        No judges logged for Coronation Night yet. Add one above or have judges check in on their tablet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {coronationJudges.map(renderJudgeCard)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* TAB 3: CANDIDATES ROSTER & ORGANIZER ENTRY */}
            {activeTab === 'candidates' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-base text-slate-100">
                      Contestant Roster & Profiles ({contestants.length} Total)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Organizers enter and manage candidate sash titles, platform details, and photos.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenAddCandidate}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-2 shadow-lg shadow-amber-400/20 shrink-0 self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    Enter New Candidate
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit">
                  {(
                    [
                      { key: 'all', label: `All (${contestants.length})` },
                      { key: 'female', label: `Female (${femaleCount})` },
                      { key: 'male', label: `Male (${maleCount})` }
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setRosterFilter(item.key);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        rosterFilter === item.key
                          ? 'bg-amber-400 text-slate-950 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {filteredContestants.length === 0 ? (
                  <div className="p-8 rounded-2xl border border-dashed border-slate-700 bg-slate-950/40 text-center space-y-2">
                    <p className="text-sm font-semibold text-slate-200">
                      No {rosterFilter === 'male' ? 'Male' : rosterFilter === 'female' ? 'Female' : ''} candidates entered yet
                    </p>
                    <p className="text-xs text-slate-400">
                      Click "Enter New Candidate" above to add contestants to this division.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredContestants.map((c) => {
                      const isMale = c.division === 'male';
                      return (
                        <div
                          key={c.id}
                          className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 flex items-start gap-3.5 hover:border-slate-750 transition-colors"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 border border-slate-700 shrink-0 relative">
                            {c.photoUrl ? (
                              <img src={c.photoUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center font-bold text-amber-400 text-sm">
                                #{c.number}
                              </div>
                            )}
                            <span className="absolute bottom-0 right-0 bg-slate-950 text-amber-400 font-mono text-[9px] px-1 font-bold">
                              #{c.number}
                            </span>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-semibold text-sm text-slate-100 truncate">{c.name}</h4>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 ${
                                  isMale
                                    ? 'bg-blue-500/15 text-blue-400 border-blue-400/35'
                                    : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                }`}
                              >
                                {isMale ? 'Male' : 'Female'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <span className="text-xs text-amber-400 truncate">
                                Representing {c.representing}
                              </span>
                              <span className="text-[10px] text-slate-400 uppercase font-mono shrink-0">
                                {c.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 line-clamp-1 italic mt-0.5">
                              "{c.advocacy}"
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEditCandidate(c)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition-colors"
                              title="Edit candidate details"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCandidate(c)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                              title="Delete candidate"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: COMPETITION SEGMENTS & WEIGHTS */}
            {activeTab === 'segments' && (() => {
              const prePageantSegs = segments.filter((s) => s.eventStage === 'pre_pageant');
              const coronationSegs = segments.filter((s) => s.eventStage !== 'pre_pageant');
              const preTotal = prePageantSegs.reduce((sum, s) => sum + s.weight, 0);
              const coroTotal = coronationSegs.reduce((sum, s) => sum + s.weight, 0);
              const grandTotal = preTotal + coroTotal;

              const canDeleteSegment = segments.length > 1;

              const renderSegmentCard = (seg: typeof segments[number]) => (
                <div
                  key={seg.id}
                  className="p-4 bg-slate-950/80 rounded-2xl border border-slate-800 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="flex-1">
                      <label className="text-[11px] text-slate-400 block mb-1">Category Name</label>
                      <input
                        type="text"
                        value={seg.name}
                        onChange={(e) => updateSegment(seg.id, { name: e.target.value })}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500 font-semibold"
                      />
                    </div>
                    <div className="w-full sm:w-40">
                      <label className="text-[11px] text-slate-400 block mb-1">Event Stage</label>
                      <select
                        value={seg.eventStage === 'pre_pageant' ? 'pre_pageant' : 'coronation'}
                        onChange={(e) => updateSegment(seg.id, { eventStage: e.target.value as EventStage })}
                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                      >
                        <option value="pre_pageant">Pre-Pageant</option>
                        <option value="coronation">Coronation</option>
                      </select>
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="w-full sm:w-24">
                        <label className="text-[11px] text-slate-400 block mb-1">Weight (%)</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={seg.weight}
                          onChange={(e) => updateSegment(seg.id, { weight: parseFloat(e.target.value) || 0 })}
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500 font-bold"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSegment(seg.id, seg.name)}
                        disabled={!canDeleteSegment}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 border border-transparent hover:border-rose-500/30 transition-colors disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
                        title={canDeleteSegment ? `Delete ${seg.name}` : 'At least one competition segment is required'}
                        aria-label={`Delete ${seg.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-400">
                    Criteria ({seg.criteria.length}): {seg.criteria.map(c => `${c.name} (${c.weight}%)`).join(' · ')}
                  </div>
                </div>
              );

              return (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-base text-slate-100">
                        Pre-Pageant & Coronation Categories
                      </h3>
                      <p className="text-xs text-slate-400">
                        Organize categories into Pre-Pageant and Coronation Night with weights summing to 100%.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Load the official 9-category Pre-Pageant (35%) & Coronation (65%) schedule? This will replace existing categories and clear existing ballots for a clean event setup.')) {
                          void applyPrePageantCoronationTemplate();
                          setSavedFeedback('Loaded official Pre-Pageant (35%) & Coronation (65%) categories!');
                          setTimeout(() => setSavedFeedback(null), 4000);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-auto transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Load Official 9-Category Schedule
                    </button>
                  </div>

                  {/* Add New Segment Form */}
                  <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800 space-y-3">
                    <div>
                      <h4 className="font-semibold text-sm text-slate-100">
                        Add Competition Segment
                      </h4>
                      <p className="text-xs text-slate-400">
                        New segments start with 3 balanced criteria (Stage Presence 40% · Execution 35% · Overall Impact 25%) and unlock automatically for scoring.
                      </p>
                    </div>

                    <form onSubmit={handleAddSegment} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-5">
                        <input
                          type="text"
                          value={newSegmentName}
                          onChange={(e) => setNewSegmentName(e.target.value)}
                          placeholder="Category name (e.g. National Costume) *"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                          required
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <select
                          value={newSegmentStage}
                          onChange={(e) => setNewSegmentStage(e.target.value as EventStage)}
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                        >
                          <option value="pre_pageant">Pre-Pageant</option>
                          <option value="coronation">Coronation</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          value={newSegmentWeight}
                          onChange={(e) => setNewSegmentWeight(e.target.value)}
                          placeholder="Weight %"
                          aria-label="New segment weight percentage"
                          className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-amber-300 font-bold focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          disabled={!newSegmentName.trim()}
                          className="w-full h-full px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Weight Summary Strip */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-rose-500/25">
                      <div className="text-[10px] uppercase tracking-wider text-rose-400 font-bold">Pre-Pageant</div>
                      <div className="font-mono text-lg font-extrabold text-slate-100">{preTotal}%</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950/70 border border-blue-400/25">
                      <div className="text-[10px] uppercase tracking-wider text-blue-400 font-bold">Coronation</div>
                      <div className="font-mono text-lg font-extrabold text-slate-100">{coroTotal}%</div>
                    </div>
                    <div className={`p-3 rounded-xl border ${Math.abs(grandTotal - 100) < 0.01 ? 'bg-slate-950/70 border-amber-500/40' : 'bg-rose-950/30 border-rose-500/50'}`}>
                      <div className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">Grand Total</div>
                      <div className={`font-mono text-lg font-extrabold ${Math.abs(grandTotal - 100) < 0.01 ? 'text-amber-400' : 'text-rose-400'}`}>
                        {grandTotal}%
                      </div>
                    </div>
                  </div>

                  {/* Pre-Pageant Group */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-rose-400">
                        Pre-Pageant ({prePageantSegs.length} Categories · {preTotal}%)
                      </h4>
                    </div>
                    {prePageantSegs.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-slate-700 text-xs text-slate-400 text-center">
                        No Pre-Pageant categories assigned yet. Add one using the form above, switch a category's Event Stage, or load the official 9-category schedule.
                      </div>
                    ) : (
                      <div className="space-y-2.5">{prePageantSegs.map(renderSegmentCard)}</div>
                    )}
                  </div>

                  {/* Coronation Group */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-blue-400">
                        Coronation Night ({coronationSegs.length} Categories · {coroTotal}%)
                      </h4>
                    </div>
                    {coronationSegs.length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-slate-700 text-xs text-slate-400 text-center">
                        No Coronation categories assigned yet. Add one using the form above or switch a category's Event Stage.
                      </div>
                    ) : (
                      <div className="space-y-2.5">{coronationSegs.map(renderSegmentCard)}</div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Footer */}
          <div className="p-4 sm:p-5 border-t border-slate-800 flex items-center justify-between bg-slate-950/60">
            <span className="text-xs text-slate-500">
              Changes apply instantly across all judges' scoring pads and leaderboards.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-200 text-xs font-semibold"
            >
              Done & Return
            </button>
          </div>
        </div>
      </div>

      {/* Candidate Entry & Editor Modal */}
      <ContestantFormModal
        isOpen={isCandidateModalOpen}
        onClose={() => setIsCandidateModalOpen(false)}
        onSave={(data) => {
          if (editingCandidate) {
            updateContestant(editingCandidate.id, data);
          } else {
            addContestant(data as Omit<Contestant, 'id'>);
          }
        }}
        contestantToEdit={editingCandidate}
        existingContestants={contestants}
        defaultDivision={rosterFilter === 'male' ? 'male' : 'female'}
      />
    </>
  );
};
