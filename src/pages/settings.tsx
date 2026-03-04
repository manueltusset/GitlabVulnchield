import { useEffect, useState } from "react";
import { Globe, FolderTree, Clock, ShieldAlert } from "lucide-react";
import { useSettings, useSaveSettings, useTestConnection } from "@/hooks/use-settings";
import { api } from "@/lib/tauri";
import { GroupTreeSelector } from "@/components/settings/group-tree-selector";
import type { AppSettings, GitLabGroup } from "@/lib/types";

export default function SettingsPage() {
  const { data: settings, isLoading } = useSettings();
  const saveMutation = useSaveSettings();
  const testMutation = useTestConnection();
  const [form, setForm] = useState<AppSettings | null>(null);
  const [groups, setGroups] = useState<GitLabGroup[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupsError, setGroupsError] = useState<string | null>(null);

  useEffect(() => {
    if (settings && !form) {
      setForm(settings);
    }
  }, [settings, form]);

  if (isLoading || !form) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Settings</h1>
        <div className="h-64 bg-card border border-border rounded-xl animate-pulse" />
      </div>
    );
  }

  const update = (path: string, value: string | number) => {
    setForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev };
      const parts = path.split(".");
      let obj: Record<string, unknown> = next as Record<string, unknown>;
      for (let i = 0; i < parts.length - 1; i++) {
        obj[parts[i]] = { ...(obj[parts[i]] as Record<string, unknown>) };
        obj = obj[parts[i]] as Record<string, unknown>;
      }
      obj[parts[parts.length - 1]] = value;
      return next as AppSettings;
    });
  };

  const handleSave = () => {
    if (form) saveMutation.mutate(form);
  };

  const handleTest = () => {
    if (form) testMutation.mutate(form);
  };

  const handleFetchGroups = async () => {
    if (!form.gitlab_url || !form.gitlab_token) return;
    setLoadingGroups(true);
    setGroupsError(null);
    try {
      const result = await api.listGitlabGroups(form);
      setGroups(result);
    } catch (e) {
      setGroupsError(String(e));
    } finally {
      setLoadingGroups(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <h1 className="text-xl font-bold">Settings</h1>

      {/* Layout 2 colunas */}
      <div className="grid grid-cols-2 gap-5">
        {/* Coluna esquerda */}
        <div className="space-y-5">
          {/* GitLab Connection */}
          <Section icon={Globe} title="GitLab Connection">
            <div className="space-y-3">
              <Field label="GitLab URL">
                <input
                  value={form.gitlab_url}
                  onChange={(e) => update("gitlab_url", e.target.value)}
                  placeholder="https://gitlab.company.com"
                  className="input-field w-full"
                />
              </Field>

              <Field label="Access Token">
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={form.gitlab_token}
                    onChange={(e) => update("gitlab_token", e.target.value)}
                    placeholder="glpat-..."
                    className="input-field flex-1"
                  />
                  <button
                    onClick={handleTest}
                    disabled={testMutation.isPending}
                    className="px-3 py-2 rounded-lg border border-green-500/20 bg-green-500/5 text-green-400 text-xs font-semibold hover:bg-green-500/15 disabled:opacity-50 transition-colors"
                  >
                    {testMutation.isPending ? "Testing..." : "Test"}
                  </button>
                </div>
                {testMutation.isSuccess && (
                  <div className="text-xs text-green-400 mt-1.5 animate-fade-in">
                    {testMutation.data}
                  </div>
                )}
                {testMutation.isError && (
                  <div className="text-xs text-red-400 mt-1.5 animate-fade-in">
                    Error: {String(testMutation.error)}
                  </div>
                )}
              </Field>
            </div>
          </Section>

          {/* Sync */}
          <Section icon={Clock} title="Sync">
            <Field label="Sync interval (seconds)">
              <input
                type="number"
                value={form.sync_interval_secs}
                onChange={(e) => update("sync_interval_secs", Number(e.target.value))}
                min={60}
                className="input-field w-32"
              />
            </Field>
          </Section>
        </div>

        {/* Coluna direita */}
        <div className="space-y-5">
          {/* Groups for Sync */}
          <Section icon={FolderTree} title="Groups for Sync">
            <div className="space-y-3">
              <button
                onClick={handleFetchGroups}
                disabled={loadingGroups || !form.gitlab_url || !form.gitlab_token}
                className="px-3 py-2 rounded-lg border border-primary/20 bg-primary/5 text-primary text-xs font-semibold hover:bg-primary/10 disabled:opacity-50 transition-colors"
              >
                {loadingGroups ? "Searching..." : "Fetch Groups"}
              </button>

              {groupsError && (
                <div className="text-xs text-red-400 animate-fade-in">{groupsError}</div>
              )}

              {groups.length > 0 && (
                <GroupTreeSelector
                  groups={groups}
                  selected={form.synced_groups}
                  onChange={(synced) => setForm((prev) => prev ? { ...prev, synced_groups: synced } : prev)}
                />
              )}

              {form.synced_groups.length > 0 && groups.length === 0 && (
                <div className="text-xs text-muted-foreground">
                  {form.synced_groups.length} group(s) selected
                </div>
              )}

              {form.synced_groups.length === 0 && groups.length === 0 && !loadingGroups && (
                <div className="text-xs text-muted-foreground">
                  Search and select groups to sync
                </div>
              )}
            </div>
          </Section>

          {/* SLA Policies */}
          <Section icon={ShieldAlert} title="SLA Policies">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Critical", path: "sla.critical_hours", unit: "hours", color: "text-red-500" },
                { label: "High", path: "sla.high_days", unit: "days", color: "text-orange-500" },
                { label: "Medium", path: "sla.medium_days", unit: "days", color: "text-yellow-500" },
                { label: "Low", path: "sla.low_days", unit: "days", color: "text-blue-500" },
              ].map((s) => {
                const parts = s.path.split(".");
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const value = (form as any)[parts[0]][parts[1]] as number;
                return (
                  <div key={s.path} className="flex items-center gap-2">
                    <span className={`text-xs font-semibold min-w-[60px] ${s.color}`}>
                      {s.label}
                    </span>
                    <input
                      type="number"
                      value={value}
                      onChange={(e) => update(s.path, Number(e.target.value))}
                      className="input-field w-20 text-center"
                    />
                    <span className="text-xs text-muted-foreground">{s.unit}</span>
                  </div>
                );
              })}
            </div>
          </Section>
        </div>
      </div>

      {/* Save */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          className="px-5 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:brightness-110 disabled:opacity-50 transition-all shadow-glow-sm hover:shadow-glow-md"
        >
          {saveMutation.isPending ? "Saving..." : "Save Settings"}
        </button>
      </div>
      {saveMutation.isSuccess && (
        <div className="text-xs text-green-400 text-right animate-fade-in">
          Settings saved successfully
        </div>
      )}
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="glass rounded-xl p-5 animate-slide-up">
      <h3 className="text-sm font-bold mb-4 pb-2.5 border-b border-border flex items-center gap-2">
        <Icon className="w-4 h-4 text-muted-foreground" />
        {title}
      </h3>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-muted-foreground block mb-1.5">
        {label}
      </label>
      {children}
    </div>
  );
}
