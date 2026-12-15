"use client";

import React, { useState, useMemo } from "react";
import { Role } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { STRINGS } from "@/lib/constants/strings";
import { apiRequest } from "@/lib/client-api";
import { Users, Plus, Pencil, Power, Check, X, Search } from "lucide-react";

export interface ManagedUserItem {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  specialization: string | null;
  isActive: boolean;
  _count: {
    reportedTickets: number;
    assignedTickets: number;
  };
}

interface UsersManagerProps {
  initialUsers: ManagedUserItem[];
  currentUserId: string;
}

const ROLE_OPTIONS = [
  { value: Role.REPORTER, label: "Reporter (Student / Staff / Lecturer)" },
  { value: Role.TECHNICIAN, label: "Technician" },
  { value: Role.ADMIN, label: "Facilities Admin" },
  { value: Role.UNIT_HEAD, label: "Unit Head" },
];

const SPECIALIZATION_OPTIONS = [
  { value: "general", label: "General" },
  { value: "electrical", label: "Electrical" },
  { value: "plumbing", label: "Plumbing" },
  { value: "HVAC", label: "HVAC" },
];

export function UsersManager({ initialUsers, currentUserId }: UsersManagerProps) {
  const { success, error } = useToast();

  const [users, setUsers] = useState<ManagedUserItem[]>(initialUsers);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingToggleUser, setPendingToggleUser] = useState<ManagedUserItem | null>(null);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(Role.REPORTER);
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("general");

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === "active" && !u.isActive) return false;
      if (statusFilter === "inactive" && u.isActive) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.specialization || "").toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const resetForm = () => {
    setShowForm(false);
    setEditingUserId(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole(Role.REPORTER);
    setPhone("");
    setSpecialization("general");
  };

  const openEditUser = (u: ManagedUserItem) => {
    setEditingUserId(u.id);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setPhone(u.phone || "");
    setSpecialization(u.specialization || "general");
    setShowForm(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("user-form");

    try {
      if (editingUserId) {
        const payload: Record<string, unknown> = {
          name,
          email,
          role,
          phone: phone.trim() || null,
          specialization: role === Role.TECHNICIAN ? specialization : null,
        };
        if (password.trim()) {
          payload.password = password;
        }

        const { user } = await apiRequest<{ user: ManagedUserItem }>(
          `/api/users/${editingUserId}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
        success(`Updated user ${user.name}`);
      } else {
        const { user } = await apiRequest<{ user: ManagedUserItem }>("/api/users", {
          method: "POST",
          body: JSON.stringify({
            name,
            email,
            password,
            role,
            phone: phone.trim() || null,
            specialization: role === Role.TECHNICIAN ? specialization : null,
          }),
        });
        setUsers((prev) => [user, ...prev]);
        success(`Created user ${user.name}`);
      }
      resetForm();
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to save user");
    } finally {
      setBusyId(null);
    }
  };

  const confirmToggleActive = async () => {
    if (!pendingToggleUser) return;
    const u = pendingToggleUser;
    setBusyId(u.id);
    try {
      const { user } = u.isActive
        ? await apiRequest<{ user: ManagedUserItem }>(`/api/users/${u.id}`, {
            method: "DELETE",
          })
        : await apiRequest<{ user: ManagedUserItem }>(`/api/users/${u.id}`, {
            method: "PATCH",
            body: JSON.stringify({ isActive: true }),
          });

      setUsers((prev) => prev.map((item) => (item.id === u.id ? user : item)));
      success(`User ${user.name} ${user.isActive ? "activated" : "deactivated"}`);
      setPendingToggleUser(null);
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to update user status");
    } finally {
      setBusyId(null);
    }
  };

  const getRoleBadgeClass = (r: Role) => {
    if (r === Role.ADMIN) return "bg-burgundy/10 text-burgundy border-burgundy/30";
    if (r === Role.UNIT_HEAD) return "bg-semantic-info-light text-[#1D4263] border-semantic-info-border";
    if (r === Role.TECHNICIAN) return "bg-semantic-amber-light text-[#6B440E] border-semantic-amber-border";
    return "bg-ivory text-ink border-borderline";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-borderline pb-5">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Administration & Governance
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight mt-1">
            User Accounts &amp; Roles
          </h1>
          <p className="text-sm text-muted mt-1">
            Create accounts, assign technician specializations, and deactivate inactive users while preserving audit history.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
          Add User
        </Button>
      </div>

      {showForm && (
        <Card className="border-burgundy/40 bg-parchment">
          <CardHeader className="flex flex-row items-center justify-between py-3.5">
            <CardTitle className="text-base">
              {editingUserId ? "Edit User Account" : "Create New User"}
            </CardTitle>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Close user form"
              onClick={resetForm}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveUser} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Full Name"
                placeholder="e.g. Siti Rahma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Email Address"
                type="email"
                placeholder="user@campusfix.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label={editingUserId ? "New Password (optional)" : "Initial Password"}
                type="password"
                placeholder={editingUserId ? "Leave blank to keep current" : "Min 8 characters"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={!editingUserId}
                minLength={editingUserId && !password ? undefined : 8}
              />
              <Select
                label="Role"
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                options={ROLE_OPTIONS}
                disabled={editingUserId === currentUserId}
              />
              <Input
                label="Phone (Optional)"
                placeholder="+62 812-xxxx-xxxx"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              {role === Role.TECHNICIAN ? (
                <Select
                  label="Technician Specialization"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  options={SPECIALIZATION_OPTIONS}
                />
              ) : (
                <div className="hidden sm:block" />
              )}

              <div className="sm:col-span-3 flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" size="sm" isLoading={busyId === "user-form"}>
                  <Check className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  {editingUserId ? "Save Changes" : "Create User"}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={resetForm}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-burgundy" aria-hidden="true" />
            <CardTitle>
              Registered Users ({filteredUsers.length} of {users.length})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <label htmlFor="user-directory-search" className="visually-hidden">
                Search users
              </label>
              <Search
                className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="user-directory-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, or trade..."
                className="w-full min-h-[40px] rounded-sm border border-borderline bg-parchment pl-9 pr-3 py-2 text-xs text-ink placeholder:text-taupe/70 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
              />
            </div>
            <Select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[{ value: "", label: "All Roles" }, ...ROLE_OPTIONS]}
            />
            <Select
              aria-label="Filter by active status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: "", label: "All Statuses" },
                { value: "active", label: "Active Only" },
                { value: "inactive", label: "Inactive Only" },
              ]}
            />
          </div>

          {/* Desktop Table */}
          <div
            tabIndex={0}
            role="region"
            aria-label="User directory table"
            className="hidden md:block cf-table-region rounded-sm border border-borderline bg-parchment"
          >
            <table className="min-w-full divide-y divide-borderline text-xs">
              <caption className="visually-hidden">
                Registered CampusFix user accounts and roles
              </caption>
              <thead className="bg-ivory/80 sticky top-0 z-10">
                <tr className="text-left font-semibold text-ink">
                  <th scope="col" className="p-3">User Name</th>
                  <th scope="col" className="p-3">Email Address</th>
                  <th scope="col" className="p-3">Role</th>
                  <th scope="col" className="p-3">Specialization</th>
                  <th scope="col" className="p-3">Phone</th>
                  <th scope="col" className="p-3">Activity</th>
                  <th scope="col" className="p-3">Status</th>
                  <th scope="col" className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className="hover:bg-ivory/50 transition-colors">
                      <td className="p-3 font-semibold text-ink">
                        {u.name}
                        {isSelf && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-sm bg-ivory border border-borderline text-ink">
                            You
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-muted">{u.email}</td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-sm font-semibold text-[11px] border ${getRoleBadgeClass(
                            u.role
                          )}`}
                        >
                          {STRINGS.roles[u.role] || u.role}
                        </span>
                      </td>
                      <td className="p-3 text-muted">
                        {u.specialization ? (
                          <span className="capitalize font-medium text-ink">
                            {u.specialization}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="p-3 text-muted tabular-nums">{u.phone || "—"}</td>
                      <td className="p-3 text-muted tabular-nums">
                        {u.role === Role.TECHNICIAN
                          ? `${u._count.assignedTickets} assigned`
                          : `${u._count.reportedTickets} reported`}
                      </td>
                      <td className="p-3">
                        {u.isActive ? (
                          <span className="px-2 py-0.5 rounded-sm bg-semantic-green-light border border-semantic-green-border text-[#1F4B36] font-medium">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-sm bg-semantic-red-light border border-semantic-red-border text-[#7D1F19] font-medium">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Edit ${u.name}`}
                            onClick={() => openEditUser(u)}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isSelf || busyId === u.id}
                            aria-label={
                              isSelf
                                ? "Cannot deactivate your own account"
                                : u.isActive
                                ? `Deactivate ${u.name}`
                                : `Activate ${u.name}`
                            }
                            onClick={() => setPendingToggleUser(u)}
                          >
                            <Power
                              aria-hidden="true"
                              className={`w-3.5 h-3.5 ${
                                u.isActive ? "text-semantic-amber" : "text-semantic-green"
                              }`}
                            />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-muted">
                      No users match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredUsers.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <div
                  key={u.id}
                  className="p-4 rounded-sm border border-borderline bg-parchment text-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{u.name}</p>
                      <p className="text-muted">{u.email}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-sm font-medium border ${
                        u.isActive
                          ? "bg-semantic-green-light border-semantic-green-border text-[#1F4B36]"
                          : "bg-semantic-red-light border-semantic-red-border text-[#7D1F19]"
                      }`}
                    >
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-sm font-semibold text-[11px] border ${getRoleBadgeClass(
                        u.role
                      )}`}
                    >
                      {STRINGS.roles[u.role] || u.role}
                    </span>
                    {u.specialization && (
                      <span className="capitalize text-muted">• {u.specialization}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-borderline">
                    <Button size="sm" variant="secondary" onClick={() => openEditUser(u)}>
                      <Pencil className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isSelf || busyId === u.id}
                      onClick={() => setPendingToggleUser(u)}
                    >
                      <Power className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      {u.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </div>
              );
            })}
            {filteredUsers.length === 0 && (
              <p className="text-center text-xs text-muted py-4">
                No users match the current filter.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingToggleUser)}
        title={
          pendingToggleUser?.isActive ? "Deactivate user account?" : "Activate user account?"
        }
        description={
          pendingToggleUser
            ? pendingToggleUser.isActive
              ? `${pendingToggleUser.name} (${pendingToggleUser.email}) will no longer be able to sign in. Historical tickets and audit logs will remain intact.`
              : `Restore login access for ${pendingToggleUser.name} (${pendingToggleUser.email}).`
            : ""
        }
        confirmLabel={pendingToggleUser?.isActive ? "Deactivate User" : "Activate User"}
        variant={pendingToggleUser?.isActive ? "danger" : "primary"}
        isLoading={Boolean(pendingToggleUser && busyId === pendingToggleUser.id)}
        onConfirm={confirmToggleActive}
        onCancel={() => setPendingToggleUser(null)}
      />
    </div>
  );
}
