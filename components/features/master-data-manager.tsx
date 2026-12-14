"use client";

import React, { useState, useMemo } from "react";
import { Priority } from "@prisma/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PriorityChip } from "@/components/ui/priority-chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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

type PendingDeleteAction =
  | { type: "building"; item: BuildingItem }
  | { type: "category"; item: CategoryItem }
  | { type: "room"; item: RoomItem }
  | null;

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
  const [pendingDelete, setPendingDelete] = useState<PendingDeleteAction>(null);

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

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { type, item } = pendingDelete;
    setBusyId(item.id);

    try {
      if (type === "building") {
        await apiRequest(`/api/buildings/${item.id}`, { method: "DELETE" });
        setBuildings((prev) => prev.filter((b) => b.id !== item.id));
        success(`Deleted building ${item.code}`);
      } else if (type === "category") {
        await apiRequest(`/api/categories/${item.id}`, { method: "DELETE" });
        setCategories((prev) => prev.filter((c) => c.id !== item.id));
        success(`Deleted category "${item.name}"`);
      } else {
        await apiRequest(`/api/rooms/${item.id}`, { method: "DELETE" });
        setRooms((prev) => prev.filter((r) => r.id !== item.id));
        setBuildings((prev) =>
          prev.map((b) =>
            b.id === item.buildingId
              ? { ...b, _count: { ...b._count, rooms: Math.max(0, b._count.rooms - 1) } }
              : b
          )
        );
        success(`Deleted room "${item.name}"`);
      }
      setPendingDelete(null);
    } catch (err) {
      error(err instanceof Error ? err.message : `Failed to delete ${type}`);
    } finally {
      setBusyId(null);
    }
  };

  const deleteDialogCopy = useMemo(() => {
    if (!pendingDelete) return { title: "", desc: "" };
    if (pendingDelete.type === "building") {
      return {
        title: `Delete building ${pendingDelete.item.code}?`,
        desc: `Permanently delete "${pendingDelete.item.code} — ${pendingDelete.item.name}". This cannot be undone.`,
      };
    }
    if (pendingDelete.type === "category") {
      return {
        title: `Delete category "${pendingDelete.item.name}"?`,
        desc: "Permanently remove this issue category from master data.",
      };
    }
    return {
      title: `Delete room "${pendingDelete.item.name}"?`,
      desc: `Permanently delete room "${pendingDelete.item.name}" from ${pendingDelete.item.building.code}.`,
    };
  }, [pendingDelete]);

  return (
    <div className="space-y-8">
      <div className="border-b border-borderline pb-5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Administration & Taxonomy
        </span>
        <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight mt-1">
          Master Data Management
        </h1>
        <p className="text-sm text-muted mt-1">
          Configure campus buildings, rooms, and default issue category SLAs. Referenced entities protect integrity via deactivation.
        </p>
      </div>

      {/* 1. Buildings */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-burgundy" aria-hidden="true" />
            <CardTitle>Campus Buildings ({buildings.length})</CardTitle>
          </div>
          <Button
            size="sm"
            onClick={() => {
              resetBuildingForm();
              setShowBuildingForm(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Add Building
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showBuildingForm && (
            <form
              onSubmit={handleSaveBuilding}
              className="p-4 rounded-sm border border-burgundy/35 bg-ivory/60 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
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
                  <Check className="w-4 h-4 mr-1" aria-hidden="true" />
                  {editingBuildingId ? "Save Changes" : "Create"}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={resetBuildingForm}>
                  <X className="w-4 h-4 mr-1" aria-hidden="true" />
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-label="Campus buildings table"
            className="cf-table-region rounded-sm border border-borderline bg-parchment"
          >
            <table className="min-w-full divide-y divide-borderline text-xs">
              <caption className="visually-hidden">Campus buildings master list</caption>
              <thead className="bg-ivory/80 sticky top-0 z-10">
                <tr className="text-left font-semibold text-ink">
                  <th scope="col" className="p-3">Code</th>
                  <th scope="col" className="p-3">Building Name</th>
                  <th scope="col" className="p-3">Rooms</th>
                  <th scope="col" className="p-3">Tickets</th>
                  <th scope="col" className="p-3">Status</th>
                  <th scope="col" className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {buildings.map((b) => (
                  <tr key={b.id} className="hover:bg-ivory/50 transition-colors">
                    <td className="p-3 font-mono font-bold text-burgundy whitespace-nowrap">
                      {b.code}
                    </td>
                    <td className="p-3 text-ink font-medium">{b.name}</td>
                    <td className="p-3 text-muted tabular-nums whitespace-nowrap">
                      {b._count.rooms} rooms
                    </td>
                    <td className="p-3 text-muted tabular-nums whitespace-nowrap">
                      {b._count.tickets} tickets
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-sm font-medium border ${
                          b.isActive
                            ? "bg-semantic-green-light border-semantic-green-border text-[#1F4B36]"
                            : "bg-semantic-red-light border-semantic-red-border text-[#7D1F19]"
                        }`}
                      >
                        {b.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit building ${b.code}`}
                          onClick={() => openEditBuilding(b)}
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === b.id}
                          aria-label={
                            b.isActive ? `Deactivate ${b.code}` : `Activate ${b.code}`
                          }
                          onClick={() => handleToggleBuilding(b)}
                        >
                          <Power
                            aria-hidden="true"
                            className={`w-3.5 h-3.5 ${
                              b.isActive ? "text-semantic-amber" : "text-semantic-green"
                            }`}
                          />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === b.id || b._count.rooms > 0 || b._count.tickets > 0}
                          aria-label={
                            b._count.rooms > 0 || b._count.tickets > 0
                              ? `Cannot delete ${b.code} while rooms or tickets exist`
                              : `Delete building ${b.code}`
                          }
                          onClick={() => setPendingDelete({ type: "building", item: b })}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-semantic-red" aria-hidden="true" />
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
        <CardHeader className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Tags className="w-4 h-4 text-burgundy" aria-hidden="true" />
            <CardTitle>Issue Categories ({categories.length})</CardTitle>
          </div>
          <Button
            size="sm"
            onClick={() => {
              resetCategoryForm();
              setShowCategoryForm(true);
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Add Category
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showCategoryForm && (
            <form
              onSubmit={handleSaveCategory}
              className="p-4 rounded-sm border border-burgundy/35 bg-ivory/60 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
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
                  <Check className="w-4 h-4 mr-1" aria-hidden="true" />
                  {editingCategoryId ? "Save Changes" : "Create"}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={resetCategoryForm}>
                  <X className="w-4 h-4 mr-1" aria-hidden="true" />
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <div
            tabIndex={0}
            role="region"
            aria-label="Issue categories table"
            className="cf-table-region rounded-sm border border-borderline bg-parchment"
          >
            <table className="min-w-full divide-y divide-borderline text-xs">
              <caption className="visually-hidden">Facility issue categories and SLA defaults</caption>
              <thead className="bg-ivory/80 sticky top-0 z-10">
                <tr className="text-left font-semibold text-ink">
                  <th scope="col" className="p-3">Category Name</th>
                  <th scope="col" className="p-3">Default Priority</th>
                  <th scope="col" className="p-3">Tickets</th>
                  <th scope="col" className="p-3">Status</th>
                  <th scope="col" className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-ivory/50 transition-colors">
                    <td className="p-3 font-semibold text-ink">{c.name}</td>
                    <td className="p-3 whitespace-nowrap">
                      <PriorityChip priority={c.defaultPriority} />
                    </td>
                    <td className="p-3 text-muted tabular-nums whitespace-nowrap">
                      {c._count.tickets} tickets
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-sm font-medium border ${
                          c.isActive
                            ? "bg-semantic-green-light border-semantic-green-border text-[#1F4B36]"
                            : "bg-semantic-red-light border-semantic-red-border text-[#7D1F19]"
                        }`}
                      >
                        {c.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit category ${c.name}`}
                          onClick={() => openEditCategory(c)}
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === c.id}
                          aria-label={
                            c.isActive ? `Deactivate ${c.name}` : `Activate ${c.name}`
                          }
                          onClick={() => handleToggleCategory(c)}
                        >
                          <Power
                            aria-hidden="true"
                            className={`w-3.5 h-3.5 ${
                              c.isActive ? "text-semantic-amber" : "text-semantic-green"
                            }`}
                          />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === c.id || c._count.tickets > 0}
                          aria-label={
                            c._count.tickets > 0
                              ? `Cannot delete ${c.name} while tickets exist`
                              : `Delete category ${c.name}`
                          }
                          onClick={() => setPendingDelete({ type: "category", item: c })}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-semantic-red" aria-hidden="true" />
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
            <DoorOpen className="w-4 h-4 text-burgundy" aria-hidden="true" />
            <CardTitle>
              Rooms &amp; Locations ({filteredRooms.length} of {rooms.length})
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
            <Plus className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Add Room
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showRoomForm && (
            <form
              onSubmit={handleSaveRoom}
              className="p-4 rounded-sm border border-burgundy/35 bg-ivory/60 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <Select
                label="Building"
                value={roomBuildingId}
                onChange={(e) => setRoomBuildingId(e.target.value)}
                options={buildings.map((b) => ({
                  value: b.id,
                  label: `${b.code} — ${b.name}`,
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
                  <Check className="w-4 h-4 mr-1" aria-hidden="true" />
                  {editingRoomId ? "Save Changes" : "Create"}
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={resetRoomForm}>
                  <X className="w-4 h-4 mr-1" aria-hidden="true" />
                  Cancel
                </Button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <label htmlFor="rooms-search" className="visually-hidden">
                Search rooms
              </label>
              <Search
                className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="rooms-search"
                type="text"
                value={roomSearch}
                onChange={(e) => setRoomSearch(e.target.value)}
                placeholder="Search rooms by name, building, or floor..."
                className="w-full min-h-[40px] rounded-sm border border-borderline bg-parchment pl-9 pr-3 py-2 text-xs text-ink placeholder:text-taupe/70 focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
              />
            </div>
            <Select
              aria-label="Filter rooms by building"
              value={roomBuildingFilter}
              onChange={(e) => setRoomBuildingFilter(e.target.value)}
              options={[
                { value: "", label: "All Buildings" },
                ...buildings.map((b) => ({ value: b.id, label: `${b.code} — ${b.name}` })),
              ]}
            />
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Rooms directory table"
            className="cf-table-region max-h-[420px] rounded-sm border border-borderline bg-parchment"
          >
            <table className="min-w-full divide-y divide-borderline text-xs">
              <caption className="visually-hidden">Campus rooms per building</caption>
              <thead className="sticky top-0 z-10 bg-ivory">
                <tr className="text-left font-semibold text-ink">
                  <th scope="col" className="p-3">Room Name</th>
                  <th scope="col" className="p-3">Building</th>
                  <th scope="col" className="p-3">Floor</th>
                  <th scope="col" className="p-3">Tickets</th>
                  <th scope="col" className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderline">
                {filteredRooms.map((r) => (
                  <tr key={r.id} className="hover:bg-ivory/50 transition-colors">
                    <td className="p-3 font-medium text-ink">{r.name}</td>
                    <td className="p-3 text-muted">
                      {r.building.name} (<span className="font-mono">{r.building.code}</span>)
                    </td>
                    <td className="p-3 text-muted">{r.floor || "—"}</td>
                    <td className="p-3 text-muted tabular-nums whitespace-nowrap">
                      {r._count.tickets} tickets
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit room ${r.name}`}
                          onClick={() => openEditRoom(r)}
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === r.id || r._count.tickets > 0}
                          aria-label={
                            r._count.tickets > 0
                              ? `Cannot delete ${r.name} while tickets exist`
                              : `Delete room ${r.name}`
                          }
                          onClick={() => setPendingDelete({ type: "room", item: r })}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-semantic-red" aria-hidden="true" />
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

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={deleteDialogCopy.title}
        description={deleteDialogCopy.desc}
        confirmLabel="Delete"
        variant="danger"
        isLoading={Boolean(pendingDelete && busyId === pendingDelete.item.id)}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
