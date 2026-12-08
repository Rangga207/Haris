"use client";

import React, { useState, useMemo } from "react";
import { Priority } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PriorityChip } from "@/components/ui/priority-chip";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/client-api";
import {
  Building2,
  DoorOpen,
  Tags,
  Plus,
  Pencil,
  Trash2,
  Power,
  X,
  Check,
  Search,
} from "lucide-react";

export interface BuildingItem {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  _count: { rooms: number; tickets: number };
}

export interface CategoryItem {
  id: string;
  name: string;
  defaultPriority: Priority;
  isActive: boolean;
  _count: { tickets: number };
}

export interface RoomItem {
  id: string;
  buildingId: string;
  name: string;
  floor: string | null;
  building: { id: string; code: string; name: string };
  _count: { tickets: number };
}

interface MasterDataManagerProps {
  initialBuildings: BuildingItem[];
  initialCategories: CategoryItem[];
  initialRooms: RoomItem[];
}

const PRIORITY_OPTIONS = [
  { value: Priority.CRITICAL, label: "Critical" },
  { value: Priority.HIGH, label: "High" },
  { value: Priority.MEDIUM, label: "Medium" },
  { value: Priority.LOW, label: "Low" },
];

export function MasterDataManager({
  initialBuildings,
  initialCategories,
  initialRooms,
}: MasterDataManagerProps) {
  const { success, error } = useToast();

  const [buildings, setBuildings] = useState<BuildingItem[]>(initialBuildings);
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [rooms, setRooms] = useState<RoomItem[]>(initialRooms);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Building form state
  const [showBuildingForm, setShowBuildingForm] = useState(false);
  const [editingBuildingId, setEditingBuildingId] = useState<string | null>(null);
  const [buildingCode, setBuildingCode] = useState("");
  const [buildingName, setBuildingName] = useState("");

  // Category form state
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryPriority, setCategoryPriority] = useState<Priority>(Priority.MEDIUM);

  // Room form & filter state
  const [showRoomForm, setShowRoomForm] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomBuildingId, setRoomBuildingId] = useState(initialBuildings[0]?.id || "");
  const [roomName, setRoomName] = useState("");
  const [roomFloor, setRoomFloor] = useState("");
  const [roomBuildingFilter, setRoomBuildingFilter] = useState("");
  const [roomSearch, setRoomSearch] = useState("");

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (roomBuildingFilter && r.buildingId !== roomBuildingFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.building.code.toLowerCase().includes(q) ||
        r.building.name.toLowerCase().includes(q) ||
        (r.floor || "").toLowerCase().includes(q)
      );
    });
  }, [rooms, roomBuildingFilter, roomSearch]);

  // --- Buildings CRUD ---
  const resetBuildingForm = () => {
    setShowBuildingForm(false);
    setEditingBuildingId(null);
    setBuildingCode("");
    setBuildingName("");
  };

  const openEditBuilding = (b: BuildingItem) => {
    setEditingBuildingId(b.id);
    setBuildingCode(b.code);
    setBuildingName(b.name);
    setShowBuildingForm(true);
  };

  const handleSaveBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("building-form");
    try {
      if (editingBuildingId) {
        const { building } = await apiRequest<{ building: BuildingItem }>(
          `/api/buildings/${editingBuildingId}`,
          {
            method: "PATCH",
            body: JSON.stringify({ code: buildingCode, name: buildingName }),
          }
        );
        setBuildings((prev) => prev.map((b) => (b.id === building.id ? building : b)));
        setRooms((prev) =>
          prev.map((r) =>
            r.buildingId === building.id
              ? { ...r, building: { id: building.id, code: building.code, name: building.name } }
              : r
          )
        );
        success(`Updated building ${building.code}`);
      } else {
        const { building } = await apiRequest<{ building: BuildingItem }>("/api/buildings", {
          method: "POST",
          body: JSON.stringify({ code: buildingCode, name: buildingName }),
        });
        setBuildings((prev) => [...prev, building].sort((a, b) => a.code.localeCompare(b.code)));
        if (!roomBuildingId) setRoomBuildingId(building.id);
        success(`Created building ${building.code}`);
      }
      resetBuildingForm();
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to save building");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBuilding = async (b: BuildingItem) => {
    setBusyId(b.id);
    try {
      const { building } = await apiRequest<{ building: BuildingItem }>(`/api/buildings/${b.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !b.isActive }),
      });
      setBuildings((prev) => prev.map((item) => (item.id === b.id ? building : item)));
      success(`Building ${building.code} ${building.isActive ? "activated" : "deactivated"}`);
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to update building status");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteBuilding = async (b: BuildingItem) => {
    if (!window.confirm(`Delete building "${b.code} - ${b.name}"?`)) return;
    setBusyId(b.id);
    try {
      await apiRequest(`/api/buildings/${b.id}`, { method: "DELETE" });
      setBuildings((prev) => prev.filter((item) => item.id !== b.id));
      success(`Deleted building ${b.code}`);
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to delete building");
    } finally {
      setBusyId(null);
    }
  };

  // --- Categories CRUD ---
  const resetCategoryForm = () => {
    setShowCategoryForm(false);
    setEditingCategoryId(null);
    setCategoryName("");
    setCategoryPriority(Priority.MEDIUM);
  };

  const openEditCategory = (c: CategoryItem) => {
    setEditingCategoryId(c.id);
    setCategoryName(c.name);
    setCategoryPriority(c.defaultPriority);
    setShowCategoryForm(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("category-form");
    try {
      if (editingCategoryId) {
        const { category } = await apiRequest<{ category: CategoryItem }>(
          `/api/categories/${editingCategoryId}`,
          {
            method: "PATCH",
            body: JSON.stringify({ name: categoryName, defaultPriority: categoryPriority }),
          }
        );
        setCategories((prev) => prev.map((c) => (c.id === category.id ? category : c)));
        success(`Updated category "${category.name}"`);
      } else {
        const { category } = await apiRequest<{ category: CategoryItem }>("/api/categories", {
          method: "POST",
          body: JSON.stringify({ name: categoryName, defaultPriority: categoryPriority }),
        });
        setCategories((prev) => [...prev, category].sort((a, b) => a.name.localeCompare(b.name)));
        success(`Created category "${category.name}"`);
      }
      resetCategoryForm();
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to save category");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCategory = async (c: CategoryItem) => {
    setBusyId(c.id);
    try {
      const { category } = await apiRequest<{ category: CategoryItem }>(
        `/api/categories/${c.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive: !c.isActive }),
        }
      );
      setCategories((prev) => prev.map((item) => (item.id === c.id ? category : item)));
      success(`Category "${category.name}" ${category.isActive ? "activated" : "deactivated"}`);
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to update category status");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCategory = async (c: CategoryItem) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    setBusyId(c.id);
    try {
      await apiRequest(`/api/categories/${c.id}`, { method: "DELETE" });
      setCategories((prev) => prev.filter((item) => item.id !== c.id));
      success(`Deleted category "${c.name}"`);
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to delete category");
    } finally {
      setBusyId(null);
    }
  };

  // --- Rooms CRUD ---
  const resetRoomForm = () => {
    setShowRoomForm(false);
    setEditingRoomId(null);
    setRoomBuildingId(buildings[0]?.id || "");
    setRoomName("");
    setRoomFloor("");
  };

  const openEditRoom = (r: RoomItem) => {
    setEditingRoomId(r.id);
    setRoomBuildingId(r.buildingId);
    setRoomName(r.name);
    setRoomFloor(r.floor || "");
    setShowRoomForm(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("room-form");
    try {
      if (editingRoomId) {
        const { room } = await apiRequest<{ room: RoomItem }>(`/api/rooms/${editingRoomId}`, {
          method: "PATCH",
          body: JSON.stringify({
            buildingId: roomBuildingId,
            name: roomName,
            floor: roomFloor.trim() || null,
          }),
        });
        setRooms((prev) => prev.map((r) => (r.id === room.id ? room : r)));
        success(`Updated room "${room.name}"`);
      } else {
        const { room } = await apiRequest<{ room: RoomItem }>("/api/rooms", {
          method: "POST",
          body: JSON.stringify({
            buildingId: roomBuildingId,
            name: roomName,
            floor: roomFloor.trim() || null,
          }),
        });
        setRooms((prev) => [...prev, room]);
        setBuildings((prev) =>
          prev.map((b) =>
            b.id === room.buildingId
              ? { ...b, _count: { ...b._count, rooms: b._count.rooms + 1 } }
              : b
          )
        );
        success(`Added room "${room.name}"`);
      }
      resetRoomForm();
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to save room");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRoom = async (r: RoomItem) => {
    if (!window.confirm(`Delete room "${r.name}" in ${r.building.code}?`)) return;
    setBusyId(r.id);
    try {
      await apiRequest(`/api/rooms/${r.id}`, { method: "DELETE" });
      setRooms((prev) => prev.filter((item) => item.id !== r.id));
      setBuildings((prev) =>
        prev.map((b) =>
          b.id === r.buildingId
            ? { ...b, _count: { ...b._count, rooms: Math.max(0, b._count.rooms - 1) } }
            : b
        )
      );
      success(`Deleted room "${r.name}"`);
    } catch (err) {
      error(err instanceof Error ? err.message : "Failed to delete room");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight">Master Data Management</h1>
        <p className="text-sm text-muted mt-1">
          Create, edit, and activate or deactivate campus buildings, rooms, and issue categories.
        </p>
      </div>

      {/* 1. Buildings */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue" />
            <CardTitle>Campus Buildings ({buildings.length})</CardTitle>
          </div>
          <Button
            size="sm"
            onClick={() => {
              resetBuildingForm();
              setShowBuildingForm(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Building
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showBuildingForm && (
            <form
              onSubmit={handleSaveBuilding}
              className="p-4 rounded-lg border border-sky/40 bg-ice/10 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <Input
                label="Building Code"
                placeholder="e.g. ENG-B"
                value={buildingCode}
                onChange={(e) => setBuildingCode(e.target.value)}
                required
              />
              <Input
                label="Building Name"
                placeholder="e.g. Engineering Complex Tower B"
                value={buildingName}
                onChange={(e) => setBuildingName(e.target.value)}
                required
              />
              <div className="flex items-center gap-2">
                <Button type="submit" size="sm" isLoading={busyId === "building-form"}>
                  <Check className="w-4 h-4 mr-1" />
                  {editingBuildingId ? "Save Changes" : "Create"}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={resetBuildingForm}>
                  <X className="w-4 h-4 mr-1" />
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-borderline text-xs">
              <thead>
                <tr className="text-left font-semibold text-navy bg-canvas">
                  <th className="p-3">Code</th>
                  <th className="p-3">Building Name</th>
                  <th className="p-3">Rooms</th>
                  <th className="p-3">Tickets</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {buildings.map((b) => (
                  <tr key={b.id} className="hover:bg-ice/15">
                    <td className="p-3 font-bold text-blue">{b.code}</td>
                    <td className="p-3 text-body font-medium">{b.name}</td>
                    <td className="p-3 text-muted">{b._count.rooms} rooms</td>
                    <td className="p-3 text-muted">{b._count.tickets} tickets</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          b.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-semantic-red"
                        }`}
                      >
                        {b.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditBuilding(b)}
                          title="Edit building"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === b.id}
                          onClick={() => handleToggleBuilding(b)}
                          title={b.isActive ? "Deactivate building" : "Activate building"}
                        >
                          <Power
                            className={`w-3.5 h-3.5 ${
                              b.isActive ? "text-amber-600" : "text-emerald-600"
                            }`}
                          />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === b.id || b._count.rooms > 0 || b._count.tickets > 0}
                          onClick={() => handleDeleteBuilding(b)}
                          title={
                            b._count.rooms > 0 || b._count.tickets > 0
                              ? "Cannot delete building with rooms or tickets; deactivate instead"
                              : "Delete building"
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5 text-semantic-red" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 2. Categories */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Tags className="w-5 h-5 text-blue" />
            <CardTitle>Issue Categories ({categories.length})</CardTitle>
          </div>
          <Button
            size="sm"
            onClick={() => {
              resetCategoryForm();
              setShowCategoryForm(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Category
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showCategoryForm && (
            <form
              onSubmit={handleSaveCategory}
              className="p-4 rounded-lg border border-sky/40 bg-ice/10 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <Input
                label="Category Name"
                placeholder="e.g. Elevator & Access"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                required
              />
              <Select
                label="Default Priority"
                value={categoryPriority}
                onChange={(e) => setCategoryPriority(e.target.value as Priority)}
                options={PRIORITY_OPTIONS}
              />
              <div className="flex items-center gap-2">
                <Button type="submit" size="sm" isLoading={busyId === "category-form"}>
                  <Check className="w-4 h-4 mr-1" />
                  {editingCategoryId ? "Save Changes" : "Create"}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={resetCategoryForm}>
                  <X className="w-4 h-4 mr-1" />
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-borderline text-xs">
              <thead>
                <tr className="text-left font-semibold text-navy bg-canvas">
                  <th className="p-3">Category Name</th>
                  <th className="p-3">Default Priority</th>
                  <th className="p-3">Tickets</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-ice/15">
                    <td className="p-3 font-semibold text-navy">{c.name}</td>
                    <td className="p-3">
                      <PriorityChip priority={c.defaultPriority} />
                    </td>
                    <td className="p-3 text-muted">{c._count.tickets} tickets</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          c.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-semantic-red"
                        }`}
                      >
                        {c.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditCategory(c)}
                          title="Edit category"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === c.id}
                          onClick={() => handleToggleCategory(c)}
                          title={c.isActive ? "Deactivate category" : "Activate category"}
                        >
                          <Power
                            className={`w-3.5 h-3.5 ${
                              c.isActive ? "text-amber-600" : "text-emerald-600"
                            }`}
                          />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === c.id || c._count.tickets > 0}
                          onClick={() => handleDeleteCategory(c)}
                          title={
                            c._count.tickets > 0
                              ? "Cannot delete category with tickets; deactivate instead"
                              : "Delete category"
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5 text-semantic-red" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 3. Rooms */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <DoorOpen className="w-5 h-5 text-blue" />
            <CardTitle>
              Rooms & Locations ({filteredRooms.length} of {rooms.length})
            </CardTitle>
          </div>
          <Button
            size="sm"
            disabled={buildings.length === 0}
            onClick={() => {
              resetRoomForm();
              setShowRoomForm(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Room
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showRoomForm && (
            <form
              onSubmit={handleSaveRoom}
              className="p-4 rounded-lg border border-sky/40 bg-ice/10 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <Select
                label="Building"
                value={roomBuildingId}
                onChange={(e) => setRoomBuildingId(e.target.value)}
                options={buildings.map((b) => ({
                  value: b.id,
                  label: `${b.code} - ${b.name}`,
                }))}
                required
              />
              <Input
                label="Room Name"
                placeholder="e.g. Lab Computer 204"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                required
              />
              <Input
                label="Floor (Optional)"
                placeholder="e.g. 2nd Floor"
                value={roomFloor}
                onChange={(e) => setRoomFloor(e.target.value)}
              />
              <div className="flex items-center gap-2">
                <Button type="submit" size="sm" isLoading={busyId === "room-form"}>
                  <Check className="w-4 h-4 mr-1" />
                  {editingRoomId ? "Save Changes" : "Create"}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={resetRoomForm}>
                  <X className="w-4 h-4 mr-1" />
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {/* Room Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Search rooms by name, building, or floor..."
                className="w-full rounded-md border border-borderline bg-white pl-9 pr-3 py-2 text-xs text-body placeholder:text-muted focus:border-sky focus:outline-none focus:ring-2 focus:ring-sky"
              />
            </div>
            <Select
              value={roomBuildingFilter}
              onChange={(e) => setRoomBuildingFilter(e.target.value)}
              options={[
                { value: "", label: "All Buildings" },
                ...buildings.map((b) => ({ value: b.id, label: `${b.code} - ${b.name}` })),
              ]}
            />
          </div>

          <div className="overflow-x-auto max-h-[420px]">
            <table className="min-w-full divide-y divide-borderline text-xs">
              <thead className="sticky top-0 bg-canvas">
                <tr className="text-left font-semibold text-navy">
                  <th className="p-3">Room Name</th>
                  <th className="p-3">Building</th>
                  <th className="p-3">Floor</th>
                  <th className="p-3">Tickets</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {filteredRooms.map((r) => (
                  <tr key={r.id} className="hover:bg-ice/15">
                    <td className="p-3 font-medium text-navy">{r.name}</td>
                    <td className="p-3 text-muted">
                      {r.building.name} ({r.building.code})
                    </td>
                    <td className="p-3 text-muted">{r.floor || "-"}</td>
                    <td className="p-3 text-muted">{r._count.tickets} tickets</td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditRoom(r)}
                          title="Edit room"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === r.id || r._count.tickets > 0}
                          onClick={() => handleDeleteRoom(r)}
                          title={
                            r._count.tickets > 0
                              ? "Cannot delete room referenced by tickets"
                              : "Delete room"
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5 text-semantic-red" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredRooms.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-muted">
                      No rooms match the current filter.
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
