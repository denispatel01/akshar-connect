import React, { useState, useEffect } from 'react';
import { CalendarCheck, Plus, CheckCircle2, Circle, Search, X, UserCheck, Sparkles, CalendarDays, Clock, MapPin, Users, Phone, Save, Type, Tag, Building2, Inbox } from 'lucide-react';
import { IconTile, StatusDot, DateBox } from '../components/Kit';
import { dataService } from '../services/dataService';
import { alertSuccess } from '../utils/sweetAlert';
import { useReachFilter, ReachabilityPills } from '../context/ReachabilityFilter';

export default function SabhasPage({ user }) {
  const { passesReach } = useReachFilter();
  const [sabhas, setSabhas] = useState([]);
  const [devotees, setDevotees] = useState([]);
  const [activeSabha, setActiveSabha] = useState(null);
  const [attendanceState, setAttendanceState] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // New Sabha Form State
  const [newSabha, setNewSabha] = useState({
    title: '',
    date: new Date().toISOString().split('T')[0],
    time: '06:00 PM',
    venue: 'Akshar Hall, Ahmedabad',
    type: 'Sabha'
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    const s = dataService.getSabhas();
    const d = dataService.getDevotees();
    setSabhas(s);
    setDevotees(d);
  };

  const handleOpenAttendance = (sabha) => {
    setActiveSabha(sabha);
    const existingLogs = dataService.getAttendanceForSabha(sabha.id);
    const state = {};
    devotees.forEach(dev => {
      const found = existingLogs.find(l => l.devoteeId === dev.id);
      state[dev.id] = found ? found.present : false;
    });
    setAttendanceState(state);
  };

  const toggleAttendance = (devoteeId) => {
    setAttendanceState(prev => ({
      ...prev,
      [devoteeId]: !prev[devoteeId]
    }));
  };

  const handleSaveAttendance = () => {
    if (!activeSabha) return;
    Object.keys(attendanceState).forEach(devId => {
      dataService.markAttendance(activeSabha.id, devId, attendanceState[devId]);
    });
    loadData();
    setActiveSabha(null);
    alertSuccess('Attendance saved', 'Attendance was saved successfully.');
  };

  const handleCreateSabha = (e) => {
    e.preventDefault();
    if (!newSabha.title) return;
    dataService.addSabha(newSabha);
    loadData();
    setShowCreateModal(false);
    setNewSabha({
      title: '',
      date: new Date().toISOString().split('T')[0],
      time: '06:00 PM',
      venue: 'Akshar Hall, Ahmedabad',
      type: 'Sabha'
    });
  };

  const filteredDevotees = devotees.filter(d =>
    passesReach(d) && ( // app-wide Reachability pill filter
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.mobile.includes(searchQuery)
    )
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <IconTile icon={CalendarCheck} tone="orange" size="md" />
          <div className="min-w-0">
            <h1 className="text-[17px] font-semibold leading-tight text-text-main">Sabhas & Attendance</h1>
            <p className="flex items-center gap-1 text-[11.5px] text-text-muted">
              <Sparkles className="h-3 w-3 shrink-0" /> Schedule sabhas, mark manual attendance, and inspect present counts.
            </p>
          </div>
        </div>

        {(user?.role === 'Admin' || user?.role === 'Sevak') && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-primary-hover transition-all"
          >
            <Plus className="h-3.5 w-3.5" /> Schedule New Sabha
          </button>
        )}
      </div>

      {/* Sabhas List — grouped by date (presentational only) */}
      {sabhas.length === 0 && (
        <div className="rounded-xl border border-dashed border-border-light bg-surface p-10 text-center text-[12.5px] text-text-muted">
          <Inbox className="mx-auto mb-2 h-6 w-6" /> No sabhas scheduled yet.
        </div>
      )}
      <div className="space-y-4">
        {sabhas.reduce((groups, sabha) => {
          const key = String(sabha.date || '');
          const last = groups[groups.length - 1];
          if (last && last.key === key) last.items.push(sabha); else groups.push({ key, items: [sabha] });
          return groups;
        }, []).map((g) => (
        <div key={g.key || g.items[0].id}>
          <h4 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-text-main"><CalendarDays className="h-3.5 w-3.5 text-text-muted" />{g.key || 'No date'}</h4>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
        {g.items.map((sabha) => (
          <div
            key={sabha.id}
            className="rounded-xl border border-border-light bg-surface p-3 transition-all hover:border-primary"
          >
            <div className="flex items-start gap-2.5">
              <DateBox date={sabha.date} />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[13px] font-semibold text-text-main">{sabha.title}</h3>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted">
                  {sabha.time && <span className="inline-flex items-center gap-0.5"><Clock className="h-3 w-3" />{sabha.time}</span>}
                  {sabha.venue && <span className="inline-flex min-w-0 items-center gap-0.5"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{sabha.venue}</span></span>}
                </p>
              </div>
              <StatusDot tone={sabha.status === 'Completed' ? 'green' : 'amber'} className="shrink-0">{sabha.status}</StatusDot>
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-border-light pt-2.5">
              <div className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-text-muted" />
                <span className="text-[14px] font-semibold text-text-main">{sabha.presentCount}</span>
                <span className="text-[11px] text-text-muted"> / {sabha.totalCount} Devotees</span>
              </div>

              <button
                onClick={() => handleOpenAttendance(sabha)}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-primary-hover"
              >
                <UserCheck className="h-3.5 w-3.5" /> Mark Attendance
              </button>
            </div>
          </div>
        ))}
          </div>
        </div>
        ))}
      </div>

      {/* Manual Attendance Marking Modal */}
      {activeSabha && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-xl bg-surface p-6 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-text-main"><IconTile icon={UserCheck} tone="green" size="sm" />{activeSabha.title}</h2>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-text-muted"><CalendarDays className="h-3 w-3" />{activeSabha.date} • Check mark present devotees</p>
              </div>
              <button onClick={() => setActiveSabha(null)} className="text-text-muted hover:text-text-main">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search Bar */}
            <div className="relative mb-3">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search devotees..."
                className="w-full rounded-xl border border-border-light bg-bg-base pl-10 pr-4 py-2.5 text-[12.5px] text-text-main outline-none"
              />
            </div>

            <ReachabilityPills className="mb-3" />

            {/* Devotee Checklist */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredDevotees.map((dev) => {
                const isPresent = !!attendanceState[dev.id];
                return (
                  <div
                    key={dev.id}
                    onClick={() => toggleAttendance(dev.id)}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                      isPresent ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-500/10' : 'border-border-light bg-surface'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={dev.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                        alt={dev.name}
                        className="h-9 w-9 rounded-xl object-cover"
                      />
                      <div>
                        <p className="text-[12.5px] font-semibold text-text-main">{dev.name}</p>
                        <p className="flex items-center gap-1.5 text-[10.5px] text-text-muted"><span className="inline-flex items-center gap-0.5"><Phone className="h-2.5 w-2.5" />{dev.mobile}</span><span className="inline-flex items-center gap-0.5"><Building2 className="h-2.5 w-2.5" />{dev.wing}</span></p>
                      </div>
                    </div>

                    {isPresent ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5 text-slate-300 dark:text-slate-600" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="border-t border-border-light pt-4 mt-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-text-main">
                <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />{Object.values(attendanceState).filter(Boolean).length} / {devotees.length} Marked Present
              </span>
              <button
                onClick={handleSaveAttendance}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-[12px] font-semibold text-white shadow-md hover:bg-primary-hover"
              >
                <Save className="h-3.5 w-3.5" /> Save Attendance
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Sabha Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-text-main"><IconTile icon={Plus} tone="orange" size="sm" />Schedule Sabha</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-text-muted hover:text-text-main">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSabha} className="space-y-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-main"><Type className="h-3 w-3 text-text-muted" />Sabha Title *</label>
                <input
                  type="text"
                  required
                  value={newSabha.title}
                  onChange={(e) => setNewSabha({ ...newSabha, title: e.target.value })}
                  placeholder="e.g. Weekly Yuva Sabha"
                  className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-main"><CalendarDays className="h-3 w-3 text-text-muted" />Date</label>
                  <input
                    type="date"
                    value={newSabha.date}
                    onChange={(e) => setNewSabha({ ...newSabha, date: e.target.value })}
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-main"><Clock className="h-3 w-3 text-text-muted" />Time</label>
                  <input
                    type="text"
                    value={newSabha.time}
                    onChange={(e) => setNewSabha({ ...newSabha, time: e.target.value })}
                    placeholder="e.g. 06:00 PM"
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-main"><MapPin className="h-3 w-3 text-text-muted" />Venue</label>
                  <input
                    type="text"
                    value={newSabha.venue}
                    onChange={(e) => setNewSabha({ ...newSabha, venue: e.target.value })}
                    placeholder="e.g. Akshar Hall"
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-main"><Tag className="h-3 w-3 text-text-muted" />Type</label>
                  <select
                    value={newSabha.type}
                    onChange={(e) => setNewSabha({ ...newSabha, type: e.target.value })}
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none"
                  >
                    {['Sabha', 'Seva', 'Event', 'Padhramani'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5 text-[12.5px] font-semibold text-white shadow-md hover:bg-primary-hover"
              >
                <CalendarCheck className="h-3.5 w-3.5" /> Create Sabha
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
