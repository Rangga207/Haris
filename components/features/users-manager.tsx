"use client";

import React, { useState, useMemo } from "react";
import { Role } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Form state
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

  const handleToggleActive = async (u: ManagedUserItem) => {
    const actionLabel = u.isActive ? "deactivate" : "activate";
    if (!window.confirm(`Are you sure you want to ${actionLabel} ${u.name}?`)) return;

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
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to update user status");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight">
            User Accounts &amp; Roles
          </h1>
          <p className="text-sm text-muted mt-1">
            Create accounts, update roles or technician trades, and deactivate inactive users.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Add User
        </Button>
      </div>

      {showForm && (
        <Card className="border-sky/50 bg-ice/10">
          <CardHeader className="flex flex-row items-center justify-between py-3">
            <CardTitle className="text-base">
              {editingUserId ? "Edit User Account" : "Create New User"}
            </CardTitle>
            <Button type="button" size="sm" variant="ghost" onClick={resetForm}>
              <X className="w-4 h-4" />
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
                <div />
              )}

              <div className="sm:col-span-3 flex items-center gap-2 pt-1">
                <Button type="submit" size="sm" isLoading={busyId === "user-form"}>
                  <Check className="w-4 h-4 mr-1.5" />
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
            <Users className="w-5 h-5 text-blue" />
            <CardTitle>
              Registered Users ({filteredUsers.length} of {users.length})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, or trade..."
                className="w-full rounded-md border border-borderline bg-white pl-9 pr-3 py-2 text-xs text-body placeholder:text-muted focus:border-sky focus:outline-none focus:ring-2 focus:ring-sky"
              />
            </div>
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[{ value: "", label: "All Roles" }, ...ROLE_OPTIONS]}
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: "", label: "All Statuses" },
                { value: "active", label: "Active Only" },
                { value: "inactive", label: "Inactive Only" },
              ]}
            />
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-borderline text-xs">
              <thead>
                <tr className="text-left font-semibold text-navy bg-canvas">
                  <th className="p-3">User Name</th>
                  <th className="p-3">Email Address</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Specialization</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">Activity</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id} className="hover:bg-ice/15">
                      <td className="p-3 font-semibold text-navy">
                        {u.name}
                        {isSelf && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-ice text-navy">
                            You
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-muted">{u.email}</td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded font-semibold text-[11px] ${
                            u.role === Role.ADMIN
                              ? "bg-purple-100 text-purple-800"
                              : u.role === Role.UNIT_HEAD
                              ? "bg-blue/15 text-blue"
                              : u.role === Role.TECHNICIAN
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {STRINGS.roles[u.role] || u.role}
                        </span>
                      </td>
                      <td className="p-3 text-muted">
                        {u.specialization ? (
                          <span className="capitalize font-medium text-navy">
                            {u.specialization}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="p-3 text-muted">{u.phone || "-"}</td>
                      <td className="p-3 text-muted">
                        {u.role === Role.TECHNICIAN
                          ? `${u._count.assignedTickets} assigned`
                          : `${u._count.reportedTickets} reported`}
                      </td>
                      <td className="p-3">
                        {u.isActive ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-red-50 text-semantic-red font-medium">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openEditUser(u)}
                            title="Edit user"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isSelf || busyId === u.id}
                            onClick={() => handleToggleActive(u)}
                            title={
                              isSelf
                                ? "Cannot deactivate your own account"
                                : u.isActive
                                ? "Deactivate user"
                                : "Activate user"
                            }
                          >
                            <Power
                              className={`w-3.5 h-3.5 ${
                                u.isActive ? "text-amber-600" : "text-emerald-600"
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
        </CardContent>
      </Card>
    </div>
  );
}
