import { apiUrl } from '../lib/api';
import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import {
  adminDeleteAnnouncement,
  adminFetchLogs,
  adminListUsers,
  adminSaveAnnouncement,
  adminSaveAppConfig,
  adminUpdateUserTier,
  fetchActiveAnnouncements,
  fetchAppConfig,
} from '../lib/dataService';
import { getIdTokenOrNull } from '../lib/firebase';
import {
  ADMIN_EMAIL,
  type AnnouncementItem,
  type AppConfig,
  type SubscriptionTier,
  type UserProfile,
} from '../types/nibo';

interface AdminStats {
  startedAt: string;
  chatRequests: number;
  ttsRequests: number;
  gameRequests: number;
  errors: number;
  rateLimited: number;
  geminiConfigured: boolean;
  paymentsConfigured: boolean;
  defaultModel: string;
  rateLimitPerMin: number;
  uptimeSeconds: number;
  recentErrors: Array<{ time: string; route: string; code: string }>;
}

export function AdminDashboard({
  profile,
  isSignedIn,
  onBack,
}: {
  profile: UserProfile;
  isSignedIn: boolean;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<'overview' | 'users' | 'announcements' | 'config' | 'logs'>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);
  const [config, setConfig] = useState<AppConfig>({
    defaultModel: 'gemini-4-hydrogen',
    enabledLanguages: ['en', 'ar', 'aeb', 'fr'],
    gamesEnabled: true,
    voiceEnabled: true,
    plusPriceUsd: 4.99,
    creatorPriceUsd: 9.99,
  });
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnBody, setNewAnnBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  const authorized = isSignedIn && profile.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const loadAll = async () => {
    if (!authorized) return;
    setBusy(true);
    setErrMsg('');
    try {
      const token = await getIdTokenOrNull();
      const [statsRes, usersData, annData, cfgData, logData] = await Promise.all([
        fetch(apiUrl('/api/admin/stats'), { headers: token ? { Authorization: `Bearer ${token}` } : {} }),
        adminListUsers(),
        fetchActiveAnnouncements(),
        fetchAppConfig(),
        adminFetchLogs(),
      ]);
      if (statsRes.ok) setStats((await statsRes.json()) as AdminStats);
      setUsers(usersData);
      setAnnouncements(annData);
      if (cfgData) setConfig(cfgData);
      setLogs(logData);
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : 'Failed to load admin data.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [authorized]);

  if (!authorized) {
    return (
      <div className="w-full max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h1 className="font-display text-2xl font-bold">Access Restricted</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Administrator routes require server-verified authentication with the authorized admin account.
        </p>
        <button onClick={onBack} className="px-5 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold">
          Back to Profile
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-5 pb-24 lg:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold">Administration Dashboard</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Protected by Firebase ID token verification & Firestore rules</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={busy}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 w-fit">
        {(['overview', 'users', 'announcements', 'config', 'logs'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold capitalize ${
              tab === k ? 'bg-white dark:bg-[#111827] shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {errMsg && <p className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 rounded-xl">{errMsg}</p>}
      {okMsg && <p className="text-xs text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 rounded-xl">{okMsg}</p>}

      {tab === 'overview' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Registered Users', val: users.length },
            { label: 'AI Chat Requests', val: stats?.chatRequests ?? 0 },
            { label: 'TTS Requests', val: stats?.ttsRequests ?? 0 },
            { label: 'Server Errors', val: stats?.errors ?? 0 },
            { label: 'Rate Limited Hits', val: stats?.rateLimited ?? 0 },
            { label: 'Gemini Key', val: stats?.geminiConfigured ? 'Configured' : 'Missing' },
            { label: 'Payments', val: stats?.paymentsConfigured ? 'Configured' : 'Disabled' },
            { label: 'Uptime', val: `${stats?.uptimeSeconds ?? 0}s` },
          ].map((m) => (
            <div key={m.label} className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
              <p className="font-display text-2xl font-bold mt-1 tabular-nums">{m.val}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3 px-4 text-start font-medium">User</th>
                <th className="py-3 px-4 text-start font-medium">Language</th>
                <th className="py-3 px-4 text-start font-medium">Level / XP</th>
                <th className="py-3 px-4 text-start font-medium">Subscription</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 px-4">
                    <p className="font-medium">{u.displayName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4 text-xs uppercase font-mono">{u.language}</td>
                  <td className="py-3 px-4 text-xs tabular-nums">Lv.{u.niboLevel} · {u.xp} XP</td>
                  <td className="py-3 px-4">
                    <select
                      value={u.subscriptionTier}
                      onChange={async (e) => {
                        const next = e.target.value as SubscriptionTier;
                        await adminUpdateUserTier(u.uid, next);
                        setOkMsg(`Updated ${u.displayName} to ${next}.`);
                        void loadAll();
                      }}
                      className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    >
                      <option value="free">free</option>
                      <option value="plus">plus</option>
                      <option value="creator">creator</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newAnnTitle.trim() || !newAnnBody.trim()) return;
              await adminSaveAnnouncement(profile.uid, newAnnTitle.trim(), newAnnBody.trim(), true);
              setNewAnnTitle('');
              setNewAnnBody('');
              setOkMsg('Announcement published.');
              void loadAll();
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3"
          >
            <input
              type="text"
              placeholder="Title"
              value={newAnnTitle}
              onChange={(e) => setNewAnnTitle(e.target.value)}
              className="sm:col-span-4 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
            <input
              type="text"
              placeholder="Message to users"
              value={newAnnBody}
              onChange={(e) => setNewAnnBody(e.target.value)}
              className="sm:col-span-6 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[#0891B2] text-white text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Publish
            </button>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {announcements.map((a) => (
              <div key={a.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">{a.title}</p>
                  <p className="text-xs text-slate-500">{a.body}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminDeleteAnnouncement(a.id);
                    void loadAll();
                  }}
                  className="p-2 text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'config' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminSaveAppConfig(config);
            setOkMsg('Global configuration saved.');
          }}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 max-w-2xl"
        >
          <label className="block">
            <span className="text-xs text-slate-500">Default AI Model</span>
            <select
              value={config.defaultModel}
              onChange={(e) => setConfig({ ...config, defaultModel: e.target.value })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            >
              <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs text-slate-500">Plus Price (USD/mo)</span>
              <input
                type="number"
                step="0.01"
                value={config.plusPriceUsd}
                onChange={(e) => setConfig({ ...config, plusPriceUsd: Number(e.target.value) })}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">Creator Price (USD/mo)</span>
              <input
                type="number"
                step="0.01"
                value={config.creatorPriceUsd}
                onChange={(e) => setConfig({ ...config, creatorPriceUsd: Number(e.target.value) })}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </label>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0891B2] text-white text-sm font-semibold"
          >
            Save Configuration
          </button>
        </form>
      )}

      {tab === 'logs' && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3">
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500">No usage logs recorded yet.</p>
          ) : (
            logs.map((l) => (
              <div key={String(l.id)} className="text-xs flex items-center justify-between border-b border-slate-100 dark:border-slate-800 py-2">
                <span className="font-mono text-[#0891B2]">{String(l.eventType)}</span>
                <span className="text-slate-600 dark:text-slate-300 truncate max-w-md">{String(l.detail)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
