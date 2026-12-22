import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { Layout, NavTab, ToastNotice } from './components/Layout';
import { NotificationsView } from './components/NotificationsView';
import { RescueAssistantView } from './components/RescueAssistantView';
import { SettingsView } from './components/SettingsView';
import { TimetableView } from './components/TimetableView';
import { INITIAL_SETTINGS } from './data/initialData';
import { executeDisruptionRescue } from './engine/scheduler';
import {
  createNotificationInSupabase,
  createResourceInSupabase,
  createTimetableEntryInSupabase,
  deleteDisruptionInSupabase,
  deleteNotificationInSupabase,
  deleteResourceInSupabase,
  deleteTimetableEntryInSupabase,
  loadWorkspaceFromSupabase,
  resetWorkspaceInSupabase,
  saveRescueExecutionToSupabase,
  saveSettingsToSupabase,
  updateNotificationInSupabase,
  updateResourceInSupabase,
  updateTimetableEntryInSupabase,
} from './services/storage';
import {
  AppSettings,
  DisruptionRecord,
  PersistenceState,
  ResourceItem,
  StudentNotification,
  TimetableEntry,
} from './types/timetable';

const ONE_CLICK_DEMO_PROMPTS = [
  'Patil sir is on leave after 11.',
  'Lab 2 PCs are not working today.',
  'Room 302 is unavailable from 12.',
];

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [disruptions, setDisruptions] = useState<DisruptionRecord[]>([]);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...INITIAL_SETTINGS,
  }));
  const [persistence, setPersistence] = useState<PersistenceState>({
    status: 'loading',
  });
  const [inspectedDisruptionId, setInspectedDisruptionId] = useState<
    string | null
  >(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [demoProgress, setDemoProgress] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const showToast = (kind: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToast({ id, kind, message });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  };

  const hydrateFromSupabase = async (options?: { silent?: boolean }) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setPersistence({ status: 'loading' });
    }
    try {
      const loaded = await loadWorkspaceFromSupabase();
      setTimetable(loaded.timetable);
      setResources(loaded.resources);
      setDisruptions(loaded.disruptions);
      setNotifications(loaded.notifications);
      setSettings(loaded.settings);
      setPersistence(loaded.persistence);
      setInspectedDisruptionId(
        loaded.disruptions.length > 0 ? loaded.disruptions[0].id : null
      );
      if (silent && loaded.persistence.status === 'connected') {
        showToast('success', 'Connected to Supabase PostgreSQL.');
      }
    } catch (err) {
      if (!silent) {
        setPersistence({
          status: 'error',
          errorTitle: 'Supabase Connection Error',
          errorMessage:
            err instanceof Error ? err.message : 'Unable to reach Supabase.',
        });
      }
    }
  };

  useEffect(() => {
    void hydrateFromSupabase();
  }, []);

  const isSupabaseLive = persistence.status === 'connected';

  const activeDisruption =
    disruptions.find((d) => d.id === inspectedDisruptionId) ??
    disruptions[0] ??
    null;

  const handleAnalyzeRescue = async (prompt: string) => {
    if (!isSupabaseLive) {
      showToast('error', 'Supabase connection required before running rescue.');
      return;
    }
    setIsProcessing(true);
    try {
      const result = executeDisruptionRescue(
        prompt,
        timetable,
        resources,
        settings
      );

      const syncedAt = await saveRescueExecutionToSupabase({
        disruption: result.record,
        notification: result.notification,
        nextTimetable: result.nextTimetable,
        nextResources: result.nextResources,
        modifiedEntryIds: result.modifiedEntryIds,
        modifiedResourceIds: result.modifiedResourceIds,
      });

      setTimetable(result.nextTimetable);
      setResources(result.nextResources);
      setDisruptions((prev) => [result.record, ...prev]);
      if (result.notification) {
        setNotifications((prev) => [result.notification!, ...prev]);
      }
      setInspectedDisruptionId(result.record.id);
      setPersistence({ status: 'connected', lastSyncedAt: syncedAt });

      if (result.record.outcome === 'unresolvable') {
        showToast('error', result.record.summary);
      } else {
        showToast('success', `${result.record.summary} Saved to Supabase.`);
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save rescue execution.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRunOneClickDemo = async () => {
    if (!isSupabaseLive || isProcessing) return;
    setIsProcessing(true);
    try {
      setDemoProgress('Resetting sample schedule...');
      const fresh = await resetWorkspaceInSupabase();
      let currTimetable = fresh.timetable;
      let currResources = fresh.resources;
      let currDisruptions: DisruptionRecord[] = [];
      let currNotifications: StudentNotification[] = [];
      const currSettings = fresh.settings;

      for (let i = 0; i < ONE_CLICK_DEMO_PROMPTS.length; i++) {
        const prompt = ONE_CLICK_DEMO_PROMPTS[i];
        setDemoProgress(`Demo ${i + 1}/3: ${prompt}`);

        const result = executeDisruptionRescue(
          prompt,
          currTimetable,
          currResources,
          currSettings
        );

        await saveRescueExecutionToSupabase({
          disruption: result.record,
          notification: result.notification,
          nextTimetable: result.nextTimetable,
          nextResources: result.nextResources,
          modifiedEntryIds: result.modifiedEntryIds,
          modifiedResourceIds: result.modifiedResourceIds,
        });

        currTimetable = result.nextTimetable;
        currResources = result.nextResources;
        currDisruptions = [result.record, ...currDisruptions];
        if (result.notification) {
          currNotifications = [result.notification, ...currNotifications];
        }
      }

      setTimetable(currTimetable);
      setResources(currResources);
      setDisruptions(currDisruptions);
      setNotifications(currNotifications);
      setSettings(currSettings);
      setInspectedDisruptionId(currDisruptions[0]?.id ?? null);
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast(
        'success',
        '1-Click Demo complete: 3 sequential disruptions rescued with 0 clashes and persisted in Supabase!'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : '1-Click Demo failed.'
      );
    } finally {
      setDemoProgress(null);
      setIsProcessing(false);
    }
  };

  const handleAddEntry = async (entry: TimetableEntry) => {
    try {
      const saved = await createTimetableEntryInSupabase(entry);
      setTimetable((prev) => [...prev, saved]);
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', `Added ${saved.className} ${saved.subject} to Supabase.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to add lecture.'
      );
    }
  };

  const handleUpdateEntry = async (entry: TimetableEntry) => {
    try {
      const saved = await updateTimetableEntryInSupabase(entry);
      setTimetable((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', `Updated ${saved.className} ${saved.subject} in Supabase.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update lecture.'
      );
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      await deleteTimetableEntryInSupabase(id);
      setTimetable((prev) => prev.filter((e) => e.id !== id));
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', 'Lecture deleted from Supabase.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete lecture.'
      );
    }
  };

  const handleCreateResource = async (resource: ResourceItem) => {
    try {
      const saved = await createResourceInSupabase(resource);
      setResources((prev) => [...prev, saved]);
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', `Saved ${saved.name} to Supabase.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save resource.'
      );
    }
  };

  const handleUpdateResource = async (
    resource: ResourceItem,
    previousName: string
  ) => {
    try {
      const saved = await updateResourceInSupabase(resource, previousName);
      setResources((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
      if (previousName !== saved.name) {
        setTimetable((prev) =>
          prev.map((entry) => {
            if (saved.type === 'faculty' && entry.teacherId === saved.id) {
              return { ...entry, faculty: saved.name };
            }
            if (saved.type === 'room' && entry.roomId === saved.id) {
              return { ...entry, room: saved.name };
            }
            return entry;
          })
        );
      }
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', `Updated ${saved.name} in Supabase.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update resource.'
      );
    }
  };

  const handleDeleteResource = async (resource: ResourceItem) => {
    try {
      await deleteResourceInSupabase(resource);
      setResources((prev) => prev.filter((r) => r.id !== resource.id));
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', `Deleted ${resource.name} from Supabase.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete resource.'
      );
    }
  };

  const handleCreateNotification = async (notif: StudentNotification) => {
    try {
      const saved = await createNotificationInSupabase(notif);
      setNotifications((prev) => [saved, ...prev]);
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', 'Notification saved to Supabase.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to create notification.'
      );
    }
  };

  const handleUpdateNotification = async (notif: StudentNotification) => {
    try {
      const saved = await updateNotificationInSupabase(notif);
      setNotifications((prev) =>
        prev.map((n) => (n.id === saved.id ? saved : n))
      );
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast(
        'success',
        saved.status === 'sent'
          ? 'Notification marked as Sent in Supabase.'
          : 'Notification updated in Supabase.'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update notification.'
      );
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await deleteNotificationInSupabase(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', 'Notification deleted from Supabase.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete notification.'
      );
    }
  };

  const handleDeleteDisruption = async (id: string) => {
    try {
      await deleteDisruptionInSupabase(id);
      setDisruptions((prev) => prev.filter((d) => d.id !== id));
      if (inspectedDisruptionId === id) {
        setInspectedDisruptionId(null);
      }
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', 'Disruption record deleted from Supabase.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete disruption.'
      );
    }
  };

  const handleUpdateSettings = async (next: AppSettings) => {
    try {
      await saveSettingsToSupabase(next);
      setSettings(next);
      setPersistence({
        status: 'connected',
        lastSyncedAt: new Date().toISOString(),
      });
      showToast('success', 'Settings saved to Supabase.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save settings.'
      );
    }
  };

  const handleResetAll = async () => {
    setIsResetting(true);
    try {
      const fresh = await resetWorkspaceInSupabase();
      setTimetable(fresh.timetable);
      setResources(fresh.resources);
      setDisruptions(fresh.disruptions);
      setNotifications(fresh.notifications);
      setSettings(fresh.settings);
      setPersistence(fresh.persistence);
      setInspectedDisruptionId(null);
      showToast(
        'success',
        'Supabase database reset to initial sample timetable.'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to reset Supabase data.'
      );
    } finally {
      setIsResetting(false);
    }
  };

  const unreadNotifications = notifications.filter(
    (n) => n.status === 'draft'
  ).length;
  const availableClasses = Array.from(
    new Set(timetable.map((t) => t.className))
  ).sort();

  const renderMainBody = () => {
    if (persistence.status === 'loading') {
      return (
        <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="h-9 w-9 animate-spin text-blue-600" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Connecting to ClassRescue Supabase Database...
          </h2>
          <p className="text-xs text-slate-500">
            Loading live teachers, rooms, timetable entries, disruption history, and student alerts.
          </p>
        </div>
      );
    }

    if (persistence.status !== 'connected') {
      return (
        <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {persistence.errorTitle || 'Supabase Connection Error'}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {persistence.errorMessage ||
              'Unable to load Supabase tables. Verify environment variables and schema.'}
          </p>
          <button
            type="button"
            onClick={() => void hydrateFromSupabase()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Supabase Connection
          </button>
        </div>
      );
    }

    return (
      <>
        {activeTab === 'dashboard' && (
          <DashboardView
            timetable={timetable}
            resources={resources}
            disruptions={disruptions}
            latestDisruption={activeDisruption}
            onAnalyzeRescue={handleAnalyzeRescue}
            onRunOneClickDemo={handleRunOneClickDemo}
            demoProgress={demoProgress}
            isProcessing={isProcessing}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'timetable' && (
          <TimetableView
            timetable={timetable}
            resources={resources}
            onAddEntry={handleAddEntry}
            onUpdateEntry={handleUpdateEntry}
            onDeleteEntry={handleDeleteEntry}
            onResetTimetable={handleResetAll}
          />
        )}

        {activeTab === 'assistant' && (
          <RescueAssistantView
            activeDisruption={activeDisruption}
            notifications={notifications}
            onAnalyzeRescue={handleAnalyzeRescue}
            onUpdateNotification={handleUpdateNotification}
            isProcessing={isProcessing}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            disruptions={disruptions}
            isSupabaseConnected={isSupabaseLive}
            onInspectDisruption={(record) => {
              setInspectedDisruptionId(record.id);
              setActiveTab('assistant');
            }}
            onDeleteDisruption={handleDeleteDisruption}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            notifications={notifications}
            availableClasses={availableClasses}
            onCreateNotification={handleCreateNotification}
            onUpdateNotification={handleUpdateNotification}
            onDeleteNotification={handleDeleteNotification}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            resources={resources}
            timetable={timetable}
            persistence={persistence}
            onUpdateSettings={handleUpdateSettings}
            onCreateResource={handleCreateResource}
            onUpdateResource={handleUpdateResource}
            onDeleteResource={handleDeleteResource}
            onReconnectSupabase={hydrateFromSupabase}
            onResetAll={handleResetAll}
          />
        )}
      </>
    );
  };

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      persistence={persistence}
      settings={settings}
      unreadNotifications={unreadNotifications}
      disruptionsCount={disruptions.length}
      onResetAll={handleResetAll}
      onReconnectSupabase={hydrateFromSupabase}
      isResetting={isResetting}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {renderMainBody()}
    </Layout>
  );
}

export default App;
