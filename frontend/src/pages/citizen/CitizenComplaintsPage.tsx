import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileWarning,
  MapPin,
  PlusCircle,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
} from 'lucide-react';
import { useVillage } from '../../hooks/useVillageContext';
import { usePortal } from '../../hooks/usePortalContext';
import { useVoiceGuidance } from '../../hooks/useVoiceGuidance';
import { portalApi } from '../../services/portalApi';
import {
  captureComplaintPhoto,
  checkOnlineStatus,
  getCurrentGpsCoords,
  isNativeAndroid,
  sendLocalNotification,
} from '../../services/nativeMobile';
import {
  type ComplaintDraft,
  dataUrlToFile,
  readComplaintDrafts,
  removeComplaintDraft,
  saveComplaintDraft,
} from '../../services/offlineDrafts';
import { PortalTabs, type PortalTabItem, usePortalTab } from '../../components/PortalTabs';

const MY_TICKETS_KEY = 'aquasentry_my_complaint_tickets';

const CATEGORIES = [
  { value: 'pipe_leak', label: 'Pipeline / Tap Leak' },
  { value: 'dry_borewell', label: 'Dry / Low-Yield Borewell' },
  { value: 'tank_low', label: 'Village Tank / Reservoir Low' },
  { value: 'water_quality', label: 'Water Quality / Contamination' },
  { value: 'canal_blockage', label: 'Canal Blockage / Damage' },
  { value: 'other', label: 'Other Water Issue' },
];

const STATUS_BADGE: Record<string, string> = {
  received: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40',
  assigned: 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/40',
  in_progress: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
  awaiting_confirmation: 'bg-purple-500/20 text-purple-700 dark:text-purple-200 border-purple-500/50',
  reopened: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/50',
  resolved: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
};

function readMyTickets(): string[] {
  try {
    const raw = localStorage.getItem(MY_TICKETS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveMyTicket(ticketId: string) {
  try {
    const prev = readMyTickets();
    if (!prev.includes(ticketId)) {
      localStorage.setItem(MY_TICKETS_KEY, JSON.stringify([ticketId, ...prev]));
    }
  } catch {}
}

export const CitizenComplaintsPage: React.FC = () => {
  const { villages, selectedVillage, selectedVillageId } = useVillage();
  const { profile, authToken, language } = usePortal();
  const { guideAction } = useVoiceGuidance();

  const [myTickets, setMyTickets] = useState<string[]>(() => readMyTickets());
  const [list, setList] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<{ unread_count: number; items: any[] }>({ unread_count: 0, items: [] });

  const tabs: PortalTabItem[] = [
    { id: 'submit', label: language === 'te' ? 'ఫిర్యాదు నమోదు' : 'Submit Complaint', icon: PlusCircle },
    { id: 'mine', label: language === 'te' ? 'నా ఫిర్యాదులు' : 'My Complaints', icon: ClipboardList, badge: list.length ? String(list.length) : undefined },
    { id: 'notifications', label: language === 'te' ? 'నోటిఫికేషన్లు' : 'Notifications', icon: Bell, badge: notifs.unread_count ? String(notifs.unread_count) : undefined },
  ];
  const { activeTab, setActiveTab } = usePortalTab(tabs, 'submit');

  // Form state
  const [reporterName, setReporterName] = useState(profile.fullName === 'Guest Citizen' ? '' : profile.fullName);
  const [phone, setPhone] = useState(profile.phone || '');
  const [villageId, setVillageId] = useState<string>(selectedVillageId ? String(selectedVillageId) : '');
  const [category, setCategory] = useState('pipe_leak');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [drafts, setDrafts] = useState<ComplaintDraft[]>(() => readComplaintDrafts());
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string; ticket?: string } | null>(null);

  const handleNativeCamera = async () => {
    setMsg(null);
    try {
      const cap = await captureComplaintPhoto();
      if (cap) {
        setPhoto(cap.file);
        setPhotoPreview(cap.dataUrl);
      }
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Camera unavailable.' });
    }
  };

  const handleUseGps = async () => {
    setMsg(null);
    setGpsBusy(true);
    try {
      const pos = await getCurrentGpsCoords();
      setGpsCoords({ latitude: pos.latitude, longitude: pos.longitude });
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Unable to fetch GPS location.' });
    } finally {
      setGpsBusy(false);
    }
  };

  const fileToDataUrl = (f: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('read failed'));
      reader.readAsDataURL(f);
    });

  const handleSubmitDraft = async (d: ComplaintDraft) => {
    setMsg(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('reporter_name', d.reporter_name);
      if (d.phone) fd.append('reporter_phone', d.phone);
      if (d.village_id) fd.append('village_id', d.village_id);
      fd.append('category', d.category);
      fd.append('title', d.title || 'Water Issue');
      fd.append('description', d.description);
      fd.append('priority', 'medium');
      if (d.latitude != null && d.longitude != null) {
        fd.append('latitude', String(d.latitude));
        fd.append('longitude', String(d.longitude));
      }
      if (d.photo_data_url) {
        fd.append('photo', dataUrlToFile(d.photo_data_url, d.photo_name || 'draft.jpg'));
      }
      const created = await portalApi.createComplaint(fd);
      saveMyTicket(created.ticket_id);
      removeComplaintDraft(d.id);
      setDrafts(readComplaintDrafts());
      setMsg({
        type: 'ok',
        ticket: created.ticket_id,
        text: `Draft submitted successfully! Complaint ID: ${created.ticket_id}. Status: Received.`,
      });
      guideAction('complaint_submitted');
      void sendLocalNotification('Complaint Submitted', `ID ${created.ticket_id} is now Received.`);
      loadMine();
    } catch (err: any) {
      setMsg({ type: 'err', text: `Still could not submit draft: ${err?.message || 'network unavailable'}` });
    } finally {
      setSubmitting(false);
    }
  };

  // Confirmation feedback per complaint
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  useEffect(() => {
    if (!villageId && selectedVillageId) setVillageId(String(selectedVillageId));
  }, [selectedVillageId, villageId]);

  const loadMine = useCallback(() => {
    const tickets = readMyTickets();
    setMyTickets(tickets);
    if (!authToken && tickets.length === 0) {
      setList([]);
      setNotifs({ unread_count: 0, items: [] });
      return;
    }
    portalApi
      .listComplaints({ mine: true, tickets })
      .then(setList)
      .catch(() => setList([]));
    portalApi
      .getComplaintNotifications('citizen', tickets)
      .then(setNotifs)
      .catch(() => {});
  }, [authToken]);

  useEffect(() => {
    loadMine();
  }, [loadMine, activeTab]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (reporterName.trim().length < 2) {
      guideAction('form_error');
      return setMsg({ type: 'err', text: 'Please enter your name (min 2 chars).' });
    }
    if (description.trim().length < 10) {
      guideAction('form_error');
      return setMsg({ type: 'err', text: 'Please describe the problem (min 10 chars).' });
    }

    const autoTitle = title.trim() || `${CATEGORIES.find((c) => c.value === category)?.label || 'Water Issue'}`;
    const chosenV = villages.find((v) => String(v.id) === villageId) || selectedVillage;

    const fd = new FormData();
    fd.append('reporter_name', reporterName.trim());
    if (phone.trim()) fd.append('reporter_phone', phone.trim());
    if (chosenV?.id) fd.append('village_id', String(chosenV.id));
    fd.append('category', category);
    fd.append('title', autoTitle);
    fd.append('description', description.trim());
    fd.append('priority', 'medium');
    if (gpsCoords) {
      fd.append('latitude', String(gpsCoords.latitude));
      fd.append('longitude', String(gpsCoords.longitude));
    } else if (chosenV?.location?.latitude && chosenV?.location?.longitude) {
      fd.append('latitude', String(chosenV.location.latitude));
      fd.append('longitude', String(chosenV.location.longitude));
    }
    if (photo) fd.append('photo', photo);

    const online = await checkOnlineStatus();
    if (!online) {
      const photoData = photoPreview || (photo ? await fileToDataUrl(photo).catch(() => null) : null);
      saveComplaintDraft({
        reporter_name: reporterName.trim(),
        phone: phone.trim() || undefined,
        village_id: chosenV?.id ? String(chosenV.id) : undefined,
        category,
        title: autoTitle,
        description: description.trim(),
        latitude: gpsCoords?.latitude ?? chosenV?.location?.latitude ?? null,
        longitude: gpsCoords?.longitude ?? chosenV?.location?.longitude ?? null,
        photo_data_url: photoData,
        photo_name: photo?.name || 'complaint.jpg',
      });
      setDrafts(readComplaintDrafts());
      setMsg({
        type: 'ok',
        text: 'You are offline. Complaint saved safely as a local draft. Review & tap Submit when back online.',
      });
      setTitle('');
      setDescription('');
      setPhoto(null);
      setPhotoPreview(null);
      return;
    }

    setSubmitting(true);
    try {
      const created = await portalApi.createComplaint(fd);
      saveMyTicket(created.ticket_id);
      setMsg({
        type: 'ok',
        ticket: created.ticket_id,
        text: `Complaint submitted successfully! Your Complaint ID is ${created.ticket_id}. Current status: Received.`,
      });
      setTitle('');
      setDescription('');
      setPhoto(null);
      setPhotoPreview(null);
      setGpsCoords(null);
      guideAction('complaint_submitted');
      void sendLocalNotification('Complaint Submitted', `Complaint ID ${created.ticket_id} is Received.`);
      loadMine();
    } catch (err: any) {
      // Save draft safely on connection error so citizens never lose input
      const photoData = photoPreview || (photo ? await fileToDataUrl(photo).catch(() => null) : null);
      saveComplaintDraft({
        reporter_name: reporterName.trim(),
        phone: phone.trim() || undefined,
        village_id: chosenV?.id ? String(chosenV.id) : undefined,
        category,
        title: autoTitle,
        description: description.trim(),
        latitude: gpsCoords?.latitude ?? chosenV?.location?.latitude ?? null,
        longitude: gpsCoords?.longitude ?? chosenV?.location?.longitude ?? null,
        photo_data_url: photoData,
        photo_name: photo?.name || 'complaint.jpg',
      });
      setDrafts(readComplaintDrafts());
      setMsg({
        type: 'err',
        text: `${err?.message || 'Submission failed.'} Saved safely as an offline draft — submit when connected.`,
      });
      guideAction('form_error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (id: number, solved: boolean) => {
    setConfirmingId(id);
    try {
      await portalApi.confirmComplaint(id, solved, feedbackMap[id] || '');
      guideAction(solved ? 'complaint_resolved' : 'complaint_reopened');
      loadMine();
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Could not update confirmation.' });
      guideAction('form_error');
    } finally {
      setConfirmingId(null);
    }
  };

  const handleReadNotif = async (id: number) => {
    await portalApi.markNotificationRead(id).catch(() => {});
    loadMine();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Citizen Portal · Complaints</p>
          <h2 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <FileWarning className="h-6 w-6 text-amber-500" /> Water Complaints & Tracking
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#A7BACB]">
            Submit issues, track status live, and confirm whether your problem was actually solved.
          </p>
        </div>
        <PortalTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} ariaLabel="Complaint sections" />
      </div>

      {/* TAB 1: SUBMIT COMPLAINT */}
      {activeTab === 'submit' && (
        <form onSubmit={handleSubmit} className="max-w-2xl rounded-2xl p-6 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-4 text-xs">
          <h3 className="font-bold text-base">Submit a Water Complaint</h3>

          {msg && (
            <div className={`p-4 rounded-xl flex items-start gap-2.5 ${msg.type === 'ok' ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/40' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40'}`}>
              {msg.type === 'ok' ? <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-emerald-500" /> : <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />}
              <div className="space-y-1">
                <p className="font-bold">{msg.text}</p>
                {msg.ticket && (
                  <button type="button" onClick={() => setActiveTab('mine')} className="underline font-bold cursor-pointer">
                    View in My Complaints →
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Your Name *</label>
              <input value={reporterName} onChange={(e) => setReporterName(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2" placeholder="e.g., Ramesh Rao" />
            </div>
            <div>
              <label className="font-semibold block mb-1">Phone (optional)</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Complaint Type *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2">
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="font-semibold block mb-1">Village / District *</label>
              <select value={villageId} onChange={(e) => setVillageId(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2">
                {villages.filter((v) => !v.is_demo_scenario).map((v) => (
                  <option key={v.id} value={v.id}>{v.name} ({v.location.district})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold block mb-1">Short Title (optional)</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2" placeholder="e.g., Main street pipeline leaking" />
          </div>

          <div>
            <label className="font-semibold block mb-1">Description *</label>
            <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-cyan-900/60 bg-white dark:bg-[#102B40] px-3 py-2" placeholder="Describe the issue and location clearly..." />
          </div>

          <div className="space-y-2">
            <label className="font-semibold block flex items-center gap-1.5"><Upload className="h-3.5 w-3.5" /> Photo Evidence & GPS (optional)</label>
            <div className="flex flex-wrap gap-2">
              {isNativeAndroid() && (
                <button
                  type="button"
                  onClick={handleNativeCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-700 dark:text-cyan-200 font-bold cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" /> Take / Pick Photo
                </button>
              )}
              <button
                type="button"
                onClick={handleUseGps}
                disabled={gpsBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-700 dark:text-sky-200 font-bold cursor-pointer disabled:opacity-50"
              >
                <MapPin className="h-3.5 w-3.5" /> {gpsBusy ? 'Getting GPS...' : gpsCoords ? `GPS: ${gpsCoords.latitude}, ${gpsCoords.longitude}` : 'Use Current GPS'}
              </button>
            </div>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setPhoto(f);
                if (f) {
                  fileToDataUrl(f).then(setPhotoPreview).catch(() => setPhotoPreview(null));
                } else {
                  setPhotoPreview(null);
                }
              }}
              className="w-full text-[11px]"
            />
            {photoPreview && (
              <img src={photoPreview} alt="Complaint preview" className="h-24 rounded-xl border border-cyan-500/30 object-cover" />
            )}
          </div>

          <button type="submit" disabled={submitting} className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-extrabold hover:brightness-110 disabled:opacity-50 cursor-pointer">
            {submitting ? 'Submitting...' : 'Submit Complaint'}
          </button>

          {drafts.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700/70 space-y-2">
              <p className="font-bold text-amber-700 dark:text-amber-300">
                Pending Offline Drafts ({drafts.length}) — Confirm to Submit
              </p>
              {drafts.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{d.title || d.category}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{d.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmitDraft(d)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                    >
                      <Send className="h-3 w-3" /> Submit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        removeComplaintDraft(d.id);
                        setDrafts(readComplaintDrafts());
                      }}
                      aria-label="Discard draft"
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      {/* TAB 2: MY COMPLAINTS */}
      {activeTab === 'mine' && (
        <div className="space-y-4">
          {!authToken && myTickets.length === 0 ? (
            <div className="rounded-2xl p-8 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 text-center text-xs space-y-2">
              <p className="font-bold text-sm">No complaints found for you yet.</p>
              <p className="text-slate-500">Submit a complaint or sign in from Profile to view your own complaints securely.</p>
            </div>
          ) : list.length === 0 ? (
            <div className="rounded-2xl p-8 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 text-center text-xs text-slate-500">
              You have not submitted any complaints yet.
            </div>
          ) : (
            list.map((c) => (
              <div key={c.id} className="rounded-2xl p-5 bg-white/90 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-cyan-600 dark:text-[#00C8E8]">{c.ticket_id}</span>
                    <span className="text-slate-500">· {c.village_name || 'Village'} · {c.category.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.is_overdue && (
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/40">
                        Overdue
                      </span>
                    )}
                    <span className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${STATUS_BADGE[c.status] || ''}`}>
                      {c.status_label}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="font-bold text-sm">{c.title}</p>
                  <p className="text-slate-600 dark:text-[#A7BACB] mt-0.5">{c.description}</p>
                  <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Submitted {c.created_at ? new Date(c.created_at).toLocaleString() : ''}
                    {c.assigned_to && <> · Assigned to <strong>{c.assigned_to}</strong></>}
                  </p>
                </div>

                {c.photo_url && (
                  <img src={c.photo_url} alt="Complaint evidence" className="h-28 rounded-xl border border-slate-200 dark:border-cyan-900/40 object-cover" />
                )}

                {/* Officer Action Taken */}
                {c.action_taken && (
                  <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/30 space-y-2">
                    <p className="font-bold text-sky-800 dark:text-sky-200">Action Taken by Officer:</p>
                    <p className="text-slate-700 dark:text-slate-200">{c.action_taken}</p>
                    {c.resolution_photo_url && (
                      <img src={c.resolution_photo_url} alt="Resolution evidence" className="h-28 rounded-xl border border-sky-400/40 object-cover" />
                    )}
                  </div>
                )}

                {/* MOST IMPORTANT: CITIZEN CONFIRMATION BOX */}
                {c.status === 'awaiting_confirmation' && (
                  <div className="p-4 rounded-xl bg-purple-500/10 border-2 border-purple-500/50 space-y-3">
                    <p className="font-extrabold text-sm text-purple-900 dark:text-purple-100">
                      Has your problem been solved?
                    </p>
                    <input
                      value={feedbackMap[c.id] || ''}
                      onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder="Optional comment / feedback..."
                      className="w-full rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-[#091F35] px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={confirmingId === c.id}
                        onClick={() => handleConfirm(c.id, true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> Yes, problem solved
                      </button>
                      <button
                        type="button"
                        disabled={confirmingId === c.id}
                        onClick={() => handleConfirm(c.id, false)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" /> No, problem not solved
                      </button>
                    </div>
                  </div>
                )}

                {/* Status History */}
                {c.history?.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Status History</p>
                    {c.history.map((h: any) => (
                      <div key={h.id} className="text-[11px] text-slate-600 dark:text-[#A7BACB] flex flex-wrap justify-between gap-2">
                        <span><strong>{h.status_label}</strong>{h.note ? ` — ${h.note}` : ''}</span>
                        <span className="text-[10px] text-slate-400">{h.created_at ? new Date(h.created_at).toLocaleString() : ''}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="rounded-2xl p-5 bg-white/85 dark:bg-[#0D253A]/90 border border-slate-200 dark:border-cyan-900/50 space-y-3 text-xs">
          <h3 className="font-bold text-sm">Notifications ({notifs.unread_count} unread)</h3>
          {notifs.items.length === 0 ? (
            <p className="text-slate-500 py-6 text-center">No notifications yet.</p>
          ) : (
            notifs.items.map((n) => (
              <div key={n.id} className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${n.is_read ? 'bg-slate-50/60 dark:bg-[#091F35]/50 border-slate-200/60 dark:border-slate-800' : 'bg-cyan-500/10 border-cyan-500/40'}`}>
                <div>
                  <p className="font-bold">{n.title}</p>
                  <p className="text-slate-600 dark:text-[#A7BACB] mt-0.5">{n.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1">{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</p>
                </div>
                {!n.is_read && (
                  <button type="button" onClick={() => handleReadNotif(n.id)} className="text-[10px] font-bold text-cyan-600 dark:text-[#00C8E8] cursor-pointer shrink-0">
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
