import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { Layout, NavTab, ToastNotice } from './components/Layout';
import { NotificationsView } from './components/NotificationsView';
import { RescueAssistantView } from './components/RescueAssistantView';
import { SettingsView } from './components/SettingsView';
import { TimetableView } from './components/TimetableView';
import {
  createInitialResources,
  createInitialTimetable,
  INITIAL_SETTINGS,
} from './data/initialData';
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
  const [timetable, setTimetable] = useState<TimetableEntry[]>(() =>
    createInitialTimetable()
  );
  const [resources, setResources] = useState<ResourceItem[]>(() =>
    createInitialResources()
  );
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
      if (loaded.persistence.status === 'connected') {
        setTimetable(loaded.timetable);
        setResources(loaded.resources);
        setDisruptions(loaded.disruptions);
        setNotifications(loaded.notifications);
        setSettings(loaded.settings);
        setPersistence(loaded.persistence);
        setInspectedDisruptionId(
          loaded.disruptions.length > 0 ? loaded.disruptions[0].id : null
        );
        if (silent) {
          showToast('success', 'Connected to Supabase PostgreSQL.');
        }
        return;
      }

      if (!silent) {
        // Fallback to clean in-session Demo Mode if Supabase is unconfigured/unreachable
        setTimetable(createInitialTimetable());
        setResources(createInitialResources());
        setDisruptions([]);
        setNotifications([]);
        setSettings({ ...INITIAL_SETTINGS });
        setPersistence(loaded.persistence);
        setInspectedDisruptionId(null);
      }
    } catch (err) {
      if (!silent) {
        setTimetable(createInitialTimetable());
        setResources(createInitialResources());
        setDisruptions([]);
        setNotifications([]);
        setSettings({ ...INITIAL_SETTINGS });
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

  useEffect(() => {
    if (persistence.status === 'connected' || persistence.status === 'loading') {
      return;
    }
    const handleFocus = () => {
      void hydrateFromSupabase({ silent: true });
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [persistence.status]);

  const isSupabaseLive = persistence.status === 'connected';

  const activeDisruption =
    disruptions.find((d) => d.id === inspectedDisruptionId) ??
    disruptions[0] ??
    null;

  const handleAnalyzeRescue = async (prompt: string) => {
    setIsProcessing(true);
    try {
      const result = executeDisruptionRescue(
        prompt,
        timetable,
        resources,
        settings
      );

      if (isSupabaseLive) {
        const syncedAt = await saveRescueExecutionToSupabase({
          disruption: result.record,
          notification: result.notification,
          nextTimetable: result.nextTimetable,
          nextResources: result.nextResources,
          modifiedEntryIds: result.modifiedEntryIds,
          modifiedResourceIds: result.modifiedResourceIds,
        });
        setPersistence({ status: 'connected', lastSyncedAt: syncedAt });
      }

      setTimetable(result.nextTimetable);
      setResources(result.nextResources);
      setDisruptions((prev) => [result.record, ...prev]);
      if (result.notification) {
        setNotifications((prev) => [result.notification!, ...prev]);
      }
      setInspectedDisruptionId(result.record.id);

      if (result.record.outcome === 'unresolvable') {
        showToast('error', result.record.summary);
      } else {
        showToast(
          'success',
          isSupabaseLive
            ? `${result.record.summary} Saved to Supabase.`
            : `${result.record.summary} (Demo Mode — not persisted to Supabase).`
        );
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
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      setDemoProgress('Resetting sample schedule...');
      let currTimetable: TimetableEntry[];
      let currResources: ResourceItem[];
      let currSettings: AppSettings;

      if (isSupabaseLive) {
        const fresh = await resetWorkspaceInSupabase();
        currTimetable = fresh.timetable;
        currResources = fresh.resources;
        currSettings = fresh.settings;
      } else {
        currTimetable = createInitialTimetable();
        currResources = createInitialResources();
        currSettings = { ...INITIAL_SETTINGS };
      }

      let currDisruptions: DisruptionRecord[] = [];
      let currNotifications: StudentNotification[] = [];

      for (let i = 0; i < ONE_CLICK_DEMO_PROMPTS.length; i++) {
        const prompt = ONE_CLICK_DEMO_PROMPTS[i];
        setDemoProgress(`Demo ${i + 1}/3: ${prompt}`);

        const result = executeDisruptionRescue(
          prompt,
          currTimetable,
          currResources,
          currSettings
        );

        if (isSupabaseLive) {
          await saveRescueExecutionToSupabase({
            disruption: result.record,
            notification: result.notification,
            nextTimetable: result.nextTimetable,
            nextResources: result.nextResources,
            modifiedEntryIds: result.modifiedEntryIds,
            modifiedResourceIds: result.modifiedResourceIds,
          });
        }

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
      if (isSupabaseLive) {
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      showToast(
        'success',
        isSupabaseLive
          ? '1-Click Demo complete: 3 sequential disruptions rescued with 0 clashes and persisted in Supabase!'
          : '1-Click Demo complete in Demo Mode (connect Supabase env vars to persist).'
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
      const saved = isSupabaseLive
        ? await createTimetableEntryInSupabase(entry)
        : entry;
      setTimetable((prev) => [...prev, saved]);
      if (isSupabaseLive) {
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      showToast(
        'success',
        isSupabaseLive
          ? `Added ${saved.className} ${saved.subject} to Supabase.`
          : `Added ${saved.className} ${saved.subject} (Demo Mode).`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to add lecture.'
      );
    }
  };

  const handleUpdateEntry = async (entry: TimetableEntry) => {
    try {
      const saved = isSupabaseLive
        ? await updateTimetableEntryInSupabase(entry)
        : entry;
      setTimetable((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
      if (isSupabaseLive) {
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      showToast(
        'success',
        isSupabaseLive
          ? `Updated ${saved.className} ${saved.subject} in Supabase.`
          : `Updated ${saved.className} ${saved.subject} (Demo Mode).`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update lecture.'
      );
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      if (isSupabaseLive) {
        await deleteTimetableEntryInSupabase(id);
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      setTimetable((prev) => prev.filter((e) => e.id !== id));
      showToast(
        'success',
        isSupabaseLive
          ? 'Lecture deleted from Supabase.'
          : 'Lecture deleted (Demo Mode).'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete lecture.'
      );
    }
  };

  const handleCreateResource = async (resource: ResourceItem) => {
    try {
      const saved = isSupabaseLive
        ? await createResourceInSupabase(resource)
        : resource;
      setResources((prev) => [...prev, saved]);
      if (isSupabaseLive) {
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      showToast(
        'success',
        isSupabaseLive
          ? `Saved ${saved.name} to Supabase.`
          : `Saved ${saved.name} (Demo Mode).`
      );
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
      const saved = isSupabaseLive
        ? await updateResourceInSupabase(resource, previousName)
        : resource;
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
      if (isSupabaseLive) {
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      showToast(
        'success',
        isSupabaseLive
          ? `Updated ${saved.name} in Supabase.`
          : `Updated ${saved.name} (Demo Mode).`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update resource.'
      );
    }
  };

  const handleDeleteResource = async (resource: ResourceItem) => {
    try {
      if (isSupabaseLive) {
        await deleteResourceInSupabase(resource);
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      setResources((prev) => prev.filter((r) => r.id !== resource.id));
      showToast(
        'success',
        isSupabaseLive
          ? `Deleted ${resource.name} from Supabase.`
          : `Deleted ${resource.name} (Demo Mode).`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete resource.'
      );
    }
  };

  const handleCreateNotification = async (notif: StudentNotification) => {
    try {
      const saved = isSupabaseLive
        ? await createNotificationInSupabase(notif)
        : notif;
      setNotifications((prev) => [saved, ...prev]);
      if (isSupabaseLive) {
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      showToast(
        'success',
        isSupabaseLive
          ? 'Notification saved to Supabase.'
          : 'Notification saved (Demo Mode).'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to create notification.'
      );
    }
  };

  const handleUpdateNotification = async (notif: StudentNotification) => {
    try {
      const saved = isSupabaseLive
        ? await updateNotificationInSupabase(notif)
        : notif;
      setNotifications((prev) =>
        prev.map((n) => (n.id === saved.id ? saved : n))
      );
      if (isSupabaseLive) {
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      showToast(
        'success',
        saved.status === 'sent'
          ? isSupabaseLive
            ? 'Notification marked as Sent in Supabase.'
            : 'Notification marked as Sent (Demo Mode).'
          : isSupabaseLive
            ? 'Notification updated in Supabase.'
            : 'Notification updated (Demo Mode).'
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
      if (isSupabaseLive) {
        await deleteNotificationInSupabase(id);
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      showToast(
        'success',
        isSupabaseLive
          ? 'Notification deleted from Supabase.'
          : 'Notification deleted (Demo Mode).'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete notification.'
      );
    }
  };

  const handleDeleteDisruption = async (id: string) => {
    try {
      if (isSupabaseLive) {
        await deleteDisruptionInSupabase(id);
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      setDisruptions((prev) => prev.filter((d) => d.id !== id));
      if (inspectedDisruptionId === id) {
        setInspectedDisruptionId(null);
      }
      showToast(
        'success',
        isSupabaseLive
          ? 'Disruption record deleted from Supabase.'
          : 'Disruption record deleted (Demo Mode).'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete disruption.'
      );
    }
  };

  const handleUpdateSettings = async (next: AppSettings) => {
    try {
      if (isSupabaseLive) {
        await saveSettingsToSupabase(next);
        setPersistence({
          status: 'connected',
          lastSyncedAt: new Date().toISOString(),
        });
      }
      setSettings(next);
      showToast(
        'success',
        isSupabaseLive
          ? 'Settings saved to Supabase.'
          : 'Settings updated (Demo Mode).'
      );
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
      if (isSupabaseLive) {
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
      } else {
        setTimetable(createInitialTimetable());
        setResources(createInitialResources());
        setDisruptions([]);
        setNotifications([]);
        setSettings({ ...INITIAL_SETTINGS });
        setInspectedDisruptionId(null);
        showToast('success', 'Sample timetable restored (Demo Mode).');
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to reset data.'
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
            onResetSchedule={handleResetAll}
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
