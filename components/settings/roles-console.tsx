"use client";

import { useMemo, useState } from "react";
import {
  Shield,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Pencil,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/recruitment/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type AppPermission = {
  code: string;
  permission_name: string;
  category: string;
  description: string | null;
};

export type RolePermissionRow = {
  role: string;
  codes: string[];
  protected: boolean;
};

type Props = {
  initialPermissions: AppPermission[];
  initialByCategory: Record<string, AppPermission[]>;
  initialRoles: RolePermissionRow[];
  canManage: boolean;
};

const ACCESS_POLICY = "recruitment_app.api.access_policy";

export function RolesConsole({
  initialPermissions,
  initialByCategory,
  initialRoles,
  canManage,
}: Props) {
  const [roles, setRoles] = useState<RolePermissionRow[]>(initialRoles);
  const [selectedRole, setSelectedRole] = useState<string>(
    initialRoles[0]?.role ?? "",
  );
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  // Create-role dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);

  // Delete confirm
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categories = useMemo(
    () => Object.keys(initialByCategory).sort(),
    [initialByCategory],
  );

  const current = roles.find((r) => r.role === selectedRole) ?? null;
  const grantedSet = useMemo(
    () => new Set(current?.codes ?? []),
    [current],
  );
  const shownSet = editing ? draft : grantedSet;

  async function refreshRoles() {
    const resp = await apiClient.apiCall<{ roles: RolePermissionRow[] }>(
      `${ACCESS_POLICY}.list_roles`,
    );
    setRoles(resp.roles);
  }

  function selectRole(role: string) {
    setSelectedRole(role);
    setEditing(false);
  }

  function startEdit() {
    setDraft(new Set(grantedSet));
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setDraft(new Set());
  }

  function toggle(code: string) {
    setDraft((prev) => {
      const next = new Set(prev);
      next.has(code) ? next.delete(code) : next.add(code);
      return next;
    });
  }

  function toggleCategory(cat: string, on: boolean) {
    setDraft((prev) => {
      const next = new Set(prev);
      for (const p of initialByCategory[cat] ?? []) {
        on ? next.add(p.code) : next.delete(p.code);
      }
      return next;
    });
  }

  function toggleCollapsed(cat: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(cat) ? next.delete(cat) : next.add(cat);
      return next;
    });
  }

  async function save() {
    if (!current) return;
    setSaving(true);
    try {
      await apiClient.apiCall(`${ACCESS_POLICY}.set_role_permissions`, {
        role: current.role,
        codes: JSON.stringify([...draft]),
      });
      await refreshRoles();
      setEditing(false);
      toast.success(`Updated permissions for ${current.role}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save permissions.");
    } finally {
      setSaving(false);
    }
  }

  async function createRole() {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    try {
      await apiClient.apiCall(`${ACCESS_POLICY}.create_role`, {
        role_name: name,
        description: newDesc.trim() || undefined,
      });
      await refreshRoles();
      setSelectedRole(name);
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      toast.success(`Role “${name}” created.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create the role.");
    } finally {
      setCreating(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await apiClient.apiCall(`${ACCESS_POLICY}.delete_role`, { role: toDelete });
      const remaining = roles.filter((r) => r.role !== toDelete);
      setRoles(remaining);
      if (selectedRole === toDelete) {
        setSelectedRole(remaining[0]?.role ?? "");
        setEditing(false);
      }
      toast.success(`Role “${toDelete}” deleted.`);
      setToDelete(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete the role.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-[320px_1fr]">
      {/* ---- Roles list ---- */}
      <Card className="h-fit">
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4" />
            Roles
          </CardTitle>
          {canManage && (
            <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1 h-4 w-4" />
              New
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-1">
          {roles.map((r) => {
            const active = r.role === selectedRole;
            return (
              <div
                key={r.role}
                className={`group flex items-center justify-between rounded-md px-3 py-2 text-sm ${
                  active
                    ? "bg-primary/10 text-foreground"
                    : "text-muted-foreground hover:bg-muted/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectRole(r.role)}
                  className="flex-1 truncate text-left font-medium"
                >
                  {r.role}
                </button>
                <span className="ml-2 flex items-center gap-2">
                  <Badge variant="secondary" className="text-[10px]">
                    {r.codes.filter((c) => c !== "common.session").length}
                  </Badge>
                  {r.protected ? (
                    <Lock className="h-3.5 w-3.5 text-muted-foreground/60" />
                  ) : canManage ? (
                    <button
                      type="button"
                      aria-label={`Delete ${r.role}`}
                      onClick={() => setToDelete(r.role)}
                      className="text-muted-foreground/60 opacity-0 transition hover:text-destructive group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </span>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ---- Permission matrix ---- */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-base">
              {current ? `What ${current.role} can reach` : "Select a role"}
            </CardTitle>
            {!canManage && (
              <p className="mt-1 text-xs text-muted-foreground">
                View only — you don&apos;t have permission to change roles.
              </p>
            )}
          </div>
          {current && canManage && !editing && (
            <Button size="sm" variant="outline" onClick={startEdit}>
              <Pencil className="mr-1 h-4 w-4" />
              Edit
            </Button>
          )}
          {current && editing && (
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={cancelEdit} disabled={saving}>
                Cancel
              </Button>
              <Button size="sm" onClick={save} disabled={saving}>
                {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!current && (
            <p className="text-sm text-muted-foreground">
              Pick a role on the left to see and edit what it can reach.
            </p>
          )}
          {current &&
            categories.map((cat) => {
              const perms = initialByCategory[cat] ?? [];
              const relevant = perms.filter((p) => p.code !== "common.session");
              if (relevant.length === 0) return null;
              const isCollapsed = collapsed.has(cat);
              const allOn = relevant.every((p) => shownSet.has(p.code));
              const someOn = relevant.some((p) => shownSet.has(p.code));
              return (
                <div key={cat} className="rounded-lg border border-border">
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => toggleCollapsed(cat)}
                      className="flex items-center gap-2 text-sm font-medium text-foreground"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                      {cat}
                      <span className="text-xs font-normal text-muted-foreground">
                        {relevant.filter((p) => shownSet.has(p.code)).length}/
                        {relevant.length}
                      </span>
                    </button>
                    {editing && (
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-primary"
                          checked={allOn}
                          ref={(el) => {
                            if (el) el.indeterminate = someOn && !allOn;
                          }}
                          onChange={(e) => toggleCategory(cat, e.target.checked)}
                        />
                        Select all
                      </label>
                    )}
                  </div>
                  {!isCollapsed && (
                    <div className="divide-y divide-border border-t border-border">
                      {relevant.map((p) => {
                        const on = shownSet.has(p.code);
                        return (
                          <label
                            key={p.code}
                            className={`flex items-start gap-3 px-3 py-2.5 ${
                              editing ? "cursor-pointer hover:bg-muted/40" : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5 h-4 w-4 accent-primary"
                              checked={on}
                              disabled={!editing}
                              onChange={() => toggle(p.code)}
                            />
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-foreground">
                                {p.permission_name}
                              </span>
                              {p.description && (
                                <span className="block text-xs text-muted-foreground">
                                  {p.description}
                                </span>
                              )}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
        </CardContent>
      </Card>

      {/* ---- Create role dialog ---- */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New role</DialogTitle>
            <DialogDescription>
              Create a role, then tick the areas it should reach. You assign
              people to it from Users &amp; roles.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Role name</Label>
              <Input
                id="role-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Stock Clerk"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-desc">Description (optional)</Label>
              <Textarea
                id="role-desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                rows={2}
                placeholder="What is this role for?"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={createRole} disabled={creating || !newName.trim()}>
              {creating && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Create role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---- Delete confirm ---- */}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this role?</AlertDialogTitle>
            <AlertDialogDescription>
              “{toDelete}” will be removed. This only works if no one is still
              assigned to it. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep role</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={deleting}
            >
              {deleting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Delete role
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
