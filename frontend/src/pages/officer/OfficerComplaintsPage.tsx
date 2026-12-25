import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, ClipboardCheck, Copy, FileWarning, RefreshCw, Send, ShieldAlert, ShieldCheck, Upload, X } from 'lucide-react';
import { portalApi } from '../../services/portalApi';
import { useVoiceGuidance } from '../../hooks/useVoiceGuidance';

const STATUS_BADGE: Record<string, string> = {
  received: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40',
  assigned: 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40',
  in_progress: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
  awaiting_confirmation: 'bg-purple-500/20 text-purple-700 dark:text-purple-200 border-purple-500/50',
  reopened: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/50',
  resolved: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
};

export const OfficerComplaintsPage: React.FC = () => {
  const { speakText, guideAction } = useVoiceGuidance();
  const [items, setItems] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [notifs, setNotifs] = useState<{ unread_count: number; items: any[] }>({ unread_count: 0, items: [] });
  const [showNotifs, setShowNotifs] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);

  // Manage form state
  const [assignName, setAssignName] = useState('');
  const [progressNote, setProgressNote] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [resPhoto, setResPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, st, nf] = await Promise.all([
        portalApi.listComplaints({
          status: statusFilter || undefined,
          overdue_only: overdueOnly || undefined,
        }),
        portalApi.getComplaintStats(),
        portalApi.getComplaintNotifications('officer').catch(() => ({ unread_count: 0, items: [] })),
      ]);
      setItems(list);
      setStats(st);
      setNotifs(nf);
      if (selected) {
        const updated = list.find((x: any) => x.id === selected.id);
        if (updated) setSelected(updated);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, overdueOnly, selected?.id]);

  useEffect(() => {
    load();
  }, [statusFilter, overdueOnly]);

  const openManage = (c: any) => {
    setSelected(c);
    setAssignName(c.assigned_to || '');
    setProgressNote('');
    setActionTaken(c.action_taken || '');
    setResPhoto(null);
    setFeedback(null);
  };

  const handleAssignOrProgress = async (nextStatus: 'assigned' | 'in_progress') => {
    if (!selected) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await portalApi.updateComplaint(selected.id, {
        status: nextStatus,
        assigned_to: assignName.trim() || undefined,
        officer_notes: progressNote.trim() || undefined,
      });
      setSelected(res);
      setFeedback({ ok: true, text: `Updated status to ${res.status_label}.` });
      speakText(`Complaint status updated to ${res.status_label}.`, 'en');
      load();
    } catch (e: any) {
      setFeedback({ ok: false, text: e?.message || 'Update failed.' });
      guideAction('form_error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (actionTaken.trim().length < 5) {
      setFeedback({ ok: false, text: 'Enter the action taken (min 5 characters).' });
      guideAction('form_error');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('action_taken', actionTaken.trim());
      if (assignName.trim()) fd.append('assigned_to', assignName.trim());
      if (resPhoto) fd.append('resolution_photo', resPhoto);
      const res = await portalApi.submitComplaintAction(selected.id, fd);
      setSelected(res);
      setResPhoto(null);
      setFeedback({
        ok: true,
        text: 'Action saved! Status set to Awaiting Citizen Confirmation (never auto-resolved).',
      });
      speakText('Action saved. Complaint is now awaiting citizen confirmation.', 'en');
      load();
    } catch (e: any) {
      setFeedback({ ok: false, text: e?.message || 'Failed to submit action.' });
      guideAction('form_error');
    } finally {
      setBusy(false);
    }
  };

  const handleEscalate = async (c: any) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await portalApi.escalateComplaint(c.id, {
        reason: 'Complaint overdue — escalated to supervisor for review',
        escalate_to: 'Mandal Supervisor',
      });
      if (selected?.id === c.id) setSelected(res);
      setFeedback({ ok: true, text: `Escalated ${c.ticket_id} to Mandal Supervisor.` });
      speakText(`Complaint ${c.ticket_id} has been escalated to Mandal Supervisor.`, 'en');
      load();
    } catch (e: any) {
      setFeedback({ ok: false, text: e?.message || 'Escalation failed.' });
      guideAction('form_error');
    } finally {
      setBusy(false);
    }
  };

  const handleReadNotif = async (id: number) => {
    await portalApi.markNotificationRead(id).catch(() => {});
    load();
  };

  // Compute real live Accountability & Anti-Neglect metrics from DB complaints
  const openItems = items.filter((c) => c.status !== 'resolved');
  const awaitingCount = stats?.by_status?.awaiting_confirmation ?? 0;
  const reopenedCount = stats?.by_status?.reopened ?? 0;
  const resolvedCount = stats?.by_status?.resolved ?? 0;
  const overdueCount = stats?.overdue_count ?? 0;

  // Detect repeat/stuck village+category hotspots (real open complaints only)
  const hotspotMap: Record<string, { village: string; category: string; count: number; maxHours: number; hasOverdue: boolean }> = {};
  for (const c of openItems) {
    const key = `${c.village_name || 'Unknown'}|${c.category}`;
    if (!hotspotMap[key]) {
      hotspotMap[key] = { village: c.village_name || 'Unknown', category: c.category, count: 0, maxHours: 0, hasOverdue: false };
    }
    hotspotMap[key].count += 1;
    hotspotMap[key].maxHours = Math.max(hotspotMap[key].maxHours, c.pending_hours || 0);
    if (c.is_overdue) hotspotMap[key].hasOverdue = true;
  }
  const hotspots = Object.values(hotspotMap).sort((a, b) => b.count - a.count || b.maxHours - a.maxHours).slice(0, 3);

  const handleCopyEscalationBrief = async () => {
    const lines = [
      'AQUASENTRY AI — ACCOUNTABILITY & ESCALATION BRIEF',
      `Generated: ${new Date().toLocaleString()}`,
      `Total: ${stats?.total ?? 0} | Overdue: ${overdueCount} | Reopened: ${reopenedCount} | Awaiting Citizen Proof: ${awaitingCount} | Citizen-Verified Resolved: ${resolvedCount}`,
      '',
      'OPEN / UNRESOLVED COMPLAINTS:',
      ...(openItems.length > 0
        ? openItems.map(
            (c) =>
              `- ${c.ticket_id} | ${c.village_name || 'Village'} | ${c.category.replace(/_/g, ' ')} | ${c.status_label} | ${c.pending_hours}h / ${c.sla_hours}h${c.is_overdue ? ' [OVERDUE]' : ''}${c.escalated_to ? ` -> Escalated to ${c.escalated_to}` : ''}`
          )
        : ['- None currently open.']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {}
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Officer Portal</p>
          <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <FileWarning className="h-6 w-6 text-amber-500" /> Complaint Management
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNotifs(!showNotifs)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/85 dark:bg-[#102B40] border border-slate-300 dark:border-cyan-900/60 cursor-pointer"
          >
            <Bell className="h-3.5 w-3.5 text-cyan-500" />
            Notifications
            {notifs.unread_count > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">{notifs.unread_count}</span>
            )}
          </button>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/85 dark:bg-[#102B40] border border-slate-300 dark:border-cyan-900/60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Officer & Supervisor Notifications Panel */}
      {showNotifs && (
        <div className="rounded-2xl p-4 bg-white/95 dark:bg-[#0D253A] border border-cyan-500/40 space-y-2 text-xs max-h-64 overflow-y-auto">
          <div className="flex justify-between items-center">
            <h3 className="font-bold">Officer & Supervisor Notifications ({notifs.unread_count} unread)</h3>
            <button type="button" onClick={() => setShowNotifs(false)} className="cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
          {notifs.items.length === 0 ? (
            <p className="text-slate-500 py-2">No notifications yet.</p>
          ) : (
            notifs.items.map((n) => (
              <div key={n.id} className={`p-2.5 rounded-xl border flex justify-between gap-2 ${n.is_read ? 'opacity-70 border-slate-200 dark:border-slate-800' : 'bg-cyan-500/10 border-cyan-500/40'}`}>
                <div>
                  <span className="text-[10px] font-bold uppercase text-amber-500 mr-1.5">[{n.target_role}]</span>
                  <strong>{n.title}</strong>
                  <p className="text-[11px] text-slate-600 dark:text-[#A7BACB]">{n.message}</p>
                </div>
                {!n.is_read && (
                  <button type="button" onClick={() => handleReadNotif(n.id)} className="text-[10px] font-bold text-cyan-500 shrink-0 cursor-pointer">
                    Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2 font-semibold">
          <option value="">All Statuses</option>
          <option value="received">Received</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In Progress</option>
          <option value="awaiting_confirmation">Awaiting Citizen Confirmation</option>
          <option value="reopened">Reopened</option>
          <option value="resolved">Resolved</option>
        </select>
        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/80 dark:bg-[#102B40] border border-slate-300 dark:border-cyan-900/60 font-semibold cursor-pointer">
          <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
          Overdue only ({stats?.overdue_count ?? 0})
        </label>
        <span className="px-3 py-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 font-bold">
          Total: {stats?.total ?? 0}
        </span>
      </div>

      {/* Accountability & Anti-Neglect Command Board (Why Online Beats Offline) */}
      <div className="rounded-2xl p-5 bg-white/90 dark:bg-[#0D253A]/95 border border-cyan-500/35 space-y-4 shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-500" /> Public Accountability &amp; Anti-Neglect Monitor
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-[#A7BACB] mt-0.5">
              Ensures offline complaints can never be silently ignored, buried, or closed without citizen proof.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyEscalationBrief}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-cyan-500/20 text-white dark:text-[#00C8E8] border border-cyan-500/40 text-[11px] font-bold cursor-pointer hover:brightness-110"
          >
            <Copy className="h-3.5 w-3.5" />
            {copiedSummary ? 'Copied Escalation Brief!' : 'Copy Official Escalation Brief'}
          </button>
        </div>

        {/* 4 Live Accountability KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
            <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Citizen-Verified Solved</span>
            <p className="text-2xl font-extrabold mt-0.5">{resolvedCount}</p>
            <p className="text-[10px] text-slate-500">Only counted after citizen clicks YES</p>
          </div>
          <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/30">
            <span className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300">Awaiting Citizen Proof</span>
            <p className="text-2xl font-extrabold mt-0.5">{awaitingCount}</p>
            <p className="text-[10px] text-slate-500">Officer cannot close without reply</p>
          </div>
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30">
            <span className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300">Sent Back / Reopened</span>
            <p className="text-2xl font-extrabold mt-0.5">{reopenedCount}</p>
            <p className="text-[10px] text-slate-500">Citizen rejected incomplete fix</p>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/35">
            <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">Overdue &amp; Escalated</span>
            <p className="text-2xl font-extrabold mt-0.5">{overdueCount}</p>
            <p className="text-[10px] text-slate-500">Auto-flagged to Supervisor past SLA</p>
          </div>
        </div>

        {/* Offline Problem -> Online Fix Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
          <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] flex items-start gap-2">
            <ClipboardCheck className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
            <span><strong>No fake closures:</strong> Offline files get stamped &quot;done&quot;. Online, officers can only request confirmation — the citizen owns <em>Resolved</em>.</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <span><strong>No forgotten tickets:</strong> Offline letters sit in one desk. Online, overdue issues auto-alert the Mandal Supervisor with timestamped history.</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-[#102B40] flex items-start gap-2">
            <Bell className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" />
            <span><strong>Ready to escalate further:</strong> One-click <em>Copy Escalation Brief</em> packages real ticket IDs, hours pending, and department for district review / PGRS.</span>
          </div>
        </div>

        {/* Active Unresolved Hotspots (real open DB records only) */}
        {hotspots.length > 0 && (
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5 text-[11px]">
            <p className="font-bold uppercase text-[10px] text-slate-500">Active Unresolved Issue Clusters</p>
            <div className="flex flex-wrap gap-2">
              {hotspots.map((h) => (
                <span
                  key={`${h.village}-${h.category}`}
                  className={`px-2.5 py-1 rounded-lg border font-semibold ${
                    h.hasOverdue
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                      : 'bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-200'
                  }`}
                >
                  {h.village} · {h.category.replace(/_/g, ' ')} ({h.count} open · oldest {h.maxHours}h{h.hasOverdue ? ' · OVERDUE' : ''})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Complaints Table */}
      <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 overflow-x-auto">
        {items.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">No complaints submitted yet.</p>
        ) : (
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-300 dark:border-slate-700 text-slate-500">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Village</th>
                <th className="py-2 pr-3">Category & Issue</th>
                <th className="py-2 pr-3">Photo</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="border-b border-slate-200/60 dark:border-slate-800 last:border-0 align-top">
                  <td className="py-2.5 pr-3 font-mono font-bold text-cyan-600 dark:text-[#00C8E8] whitespace-nowrap">{c.ticket_id}</td>
                  <td className="py-2.5 pr-3">{c.village_name || '—'}</td>
                  <td className="py-2.5 pr-3 max-w-xs">
                    <span className="capitalize text-[10px] font-bold text-slate-500 block">{c.category.replace(/_/g, ' ')}</span>
                    <span className="font-semibold block">{c.title}</span>
                    <span className="text-[11px] text-slate-500 line-clamp-2">{c.description}</span>
                  </td>
                  <td className="py-2.5 pr-3">
                    {c.photo_url ? (
                      <a href={c.photo_url} target="_blank" rel="noreferrer">
                        <img src={c.photo_url} alt="Evidence" className="h-10 w-10 rounded-lg object-cover border border-slate-300" />
                      </a>
                    ) : '—'}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-[11px]">
                    {c.created_at ? new Date(c.created_at).toLocaleDateString() : '—'}
                    {c.is_overdue && (
                      <span className="block text-[10px] font-bold text-rose-500">OVERDUE ({c.pending_hours}h)</span>
                    )}
                    {c.escalated_to && (
                      <span className="block text-[10px] text-amber-500">Escalated → {c.escalated_to}</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold border whitespace-nowrap ${STATUS_BADGE[c.status] || ''}`}>
                      {c.status_label}
                    </span>
                  </td>
                  <td className="py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openManage(c)}
                      className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-700 dark:text-[#00C8E8] border border-cyan-500/40 font-bold text-[11px] cursor-pointer"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Manage Complaint Drawer/Card */}
      {selected && (
        <div className="rounded-2xl p-6 bg-white/95 dark:bg-[#091F35] border-2 border-cyan-500/50 space-y-4 text-xs shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono font-bold text-cyan-600 dark:text-[#00C8E8]">{selected.ticket_id} · {selected.village_name || 'Village'}</p>
              <h3 className="text-base font-extrabold">{selected.title}</h3>
              <p className="text-slate-600 dark:text-[#A7BACB] mt-0.5">{selected.description}</p>
            </div>
            <button type="button" onClick={() => setSelected(null)} className="p-1 cursor-pointer"><X className="h-5 w-5" /></button>
          </div>

          {feedback && (
            <div className={`p-3 rounded-xl flex items-center gap-2 ${feedback.ok ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40'}`}>
              {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Assign & Progress Update */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-[#102B40] space-y-2.5">
              <p className="font-bold text-sm">1. Assign & Update Progress</p>
              <input value={assignName} onChange={(e) => setAssignName(e.target.value)} placeholder="Assign Officer Name" className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091F35] px-3 py-2" />
              <textarea rows={2} value={progressNote} onChange={(e) => setProgressNote(e.target.value)} placeholder="Progress note..." className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#091F35] px-3 py-2" />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => handleAssignOrProgress('assigned')} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer disabled:opacity-50">
                  Mark Assigned
                </button>
                <button type="button" disabled={busy} onClick={() => handleAssignOrProgress('in_progress')} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer disabled:opacity-50">
                  Mark In Progress
                </button>
                {selected.status !== 'resolved' && (
                  <button type="button" disabled={busy} onClick={() => handleEscalate(selected)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer disabled:opacity-50">
                    Escalate Overdue
                  </button>
                )}
              </div>
            </div>

            {/* Submit Resolution for Citizen Confirmation */}
            <form onSubmit={handleSubmitAction} className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30 space-y-2.5">
              <p className="font-bold text-sm">2. Submit Action Taken (Awaits Citizen Confirmation)</p>
              <textarea rows={3} value={actionTaken} onChange={(e) => setActionTaken(e.target.value)} placeholder="Describe the repair / action taken..." className="w-full rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-[#091F35] px-3 py-2" />
              <label className="font-semibold flex items-center gap-1.5">
                <Upload className="h-3.5 w-3.5" /> Resolution Photo (optional)
              </label>
              <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setResPhoto(e.target.files?.[0] || null)} className="w-full text-[11px]" />
              <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer disabled:opacity-50">
                <Send className="h-3.5 w-3.5" /> Submit Action for Citizen Confirmation
              </button>
            </form>
          </div>

          {selected.resolution_photo_url && (
            <div>
              <p className="font-semibold mb-1">Uploaded Resolution Photo:</p>
              <img src={selected.resolution_photo_url} alt="Resolution" className="h-28 rounded-xl border object-cover" />
            </div>
          )}

          {/* History Timeline */}
          {selected.history?.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <p className="text-[10px] font-bold uppercase text-slate-500">Status History</p>
              {selected.history.map((h: any) => (
                <div key={h.id} className="text-[11px] flex justify-between gap-2 text-slate-600 dark:text-[#A7BACB]">
                  <span><strong>{h.status_label}</strong> ({h.actor_role}: {h.actor_name}){h.note ? ` — ${h.note}` : ''}</span>
                  <span className="text-[10px] text-slate-400">{h.created_at ? new Date(h.created_at).toLocaleString() : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
