"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Role, Channel, Priority } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { submitFormDataWithTimeout } from "@/lib/client-api";
import { ArrowLeft, AlertTriangle, Check } from "lucide-react";
import { calculateSuggestedPriority } from "@/lib/priority";

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: Role;
}

interface Building {
  id: string;
  code: string;
  name: string;
}

interface Room {
  id: string;
  name: string;
  floor: string | null;
}

interface Category {
  id: string;
  name: string;
  defaultPriority: Priority;
}

const CHANNEL_OPTIONS: { value: Channel; label: string }[] = [
  { value: Channel.WALK_IN, label: "Walk-in" },
  { value: Channel.WHATSAPP, label: "WhatsApp" },
  { value: Channel.PHONE, label: "Phone" },
  { value: Channel.WEB, label: "Web" },
];

export function CreateOnBehalfForm() {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();

  const [users, setUsers] = useState<UserOption[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [reporterMode, setReporterMode] = useState<"existing" | "manual">("existing");
  const [selectedReporterId, setSelectedReporterId] = useState("");
  const [manualReporterName, setManualReporterName] = useState("");
  const [manualReporterPhone, setManualReporterPhone] = useState("");
  const [channel, setChannel] = useState<Channel>(Channel.WALK_IN);

  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [description, setDescription] = useState("");
  const [isSafetyHazard, setIsSafetyHazard] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    async function loadMasterData() {
      try {
        const [bRes, cRes, uRes] = await Promise.all([
          fetch("/api/buildings"),
          fetch("/api/categories"),
          fetch("/api/users"),
        ]);
        const bData = await bRes.json();
        const cData = await cRes.json();

        if (bData.buildings) setBuildings(bData.buildings);
        if (cData.categories) setCategories(cData.categories);

        if (uRes.ok) {
          const uData = await uRes.json();
          if (uData.users) setUsers(uData.users);
        }
      } catch {
        toastError("Failed to load locations or categories");
      }
    }
    loadMasterData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedBuilding) {
      setRooms([]);
      setSelectedRoom("");
      return;
    }

    async function loadRooms() {
      setIsLoadingRooms(true);
      try {
        const res = await fetch(`/api/buildings/${selectedBuilding}/rooms`);
        const data = await res.json();
        if (data.rooms) setRooms(data.rooms);
      } catch {
        toastError("Failed to load rooms");
      } finally {
        setIsLoadingRooms(false);
      }
    }
    loadRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBuilding]);

  const activeCategory = categories.find((c) => c.id === selectedCategory);
  const suggestedPriority = activeCategory
    ? calculateSuggestedPriority(activeCategory.name, isSafetyHazard)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedBuilding || !selectedRoom || !selectedCategory || !description.trim()) {
      toastError("Complete building, room, category, and note.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("buildingId", selectedBuilding);
      formData.append("roomId", selectedRoom);
      formData.append("categoryId", selectedCategory);
      formData.append("description", description.trim());
      formData.append("isSafetyHazard", String(isSafetyHazard));
      formData.append("channel", channel);

      if (reporterMode === "existing" && selectedReporterId) {
        formData.append("reporterId", selectedReporterId);
      } else if (reporterMode === "manual") {
        if (manualReporterName) formData.append("reporterName", manualReporterName);
        if (manualReporterPhone) formData.append("reporterPhone", manualReporterPhone);
      }

      if (photoFile) {
        formData.append("photo", photoFile);
      }

      const data = await submitFormDataWithTimeout<{ ticket: { id: string; ticketNo: string } }>(
        "/api/tickets",
        formData,
        25000
      );

      toastSuccess(`Ticket ${data.ticket.ticketNo} created!`);
      router.push(`/tickets/${data.ticket.id}`);
    } catch (err) {
      toastError(err instanceof Error ? err.message : "Failed to create ticket");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 cf-animate-enter">
      <div>
        <Link
          href="/inbox"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-burgundy transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Inbox</span>
        </Link>
      </div>

      <div className="rounded-md bg-espresso text-paper px-5 py-4 sm:px-6 sm:py-5 shadow-editorial">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone">
          Dispatcher Intake
        </span>
        <h1 className="text-xl sm:text-2xl font-semibold text-paper mt-0.5">
          Create Ticket on Behalf
        </h1>
        <p className="text-xs sm:text-sm text-stone/90 mt-1">
          Log requests received at the desk, by phone, or via WhatsApp.
        </p>
      </div>

      <Card>
        <CardContent className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Channel & Reporter */}
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                1. Source & Reporter
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-semibold text-ink mb-1.5">
                    Channel
                  </span>
                  <div className="grid grid-cols-4 gap-1 rounded-sm border border-borderline p-1 bg-ivory text-xs min-h-[40px]">
                    {CHANNEL_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setChannel(opt.value)}
                        className={`py-1.5 rounded-sm font-medium transition-colors ${
                          channel === opt.value
                            ? "bg-espresso text-paper shadow-sm"
                            : "text-ink hover:bg-paper"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-ink mb-1.5">
                    Reporter Type
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-sm border border-borderline p-1 bg-ivory text-xs min-h-[40px]">
                    <button
                      type="button"
                      onClick={() => setReporterMode("existing")}
                      className={`py-1.5 rounded-sm font-medium transition-colors ${
                        reporterMode === "existing"
                          ? "bg-burgundy text-paper shadow-sm"
                          : "text-ink hover:bg-paper"
                      }`}
                    >
                      Registered User
                    </button>
                    <button
                      type="button"
                      onClick={() => setReporterMode("manual")}
                      className={`py-1.5 rounded-sm font-medium transition-colors ${
                        reporterMode === "manual"
                          ? "bg-burgundy text-paper shadow-sm"
                          : "text-ink hover:bg-paper"
                      }`}
                    >
                      Walk-in Info
                    </button>
                  </div>
                </div>
              </div>

              {reporterMode === "existing" ? (
                <Select
                  label="Campus User (Optional)"
                  value={selectedReporterId}
                  onChange={(e) => setSelectedReporterId(e.target.value)}
                >
                  <option value="">Choose user...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </Select>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Input
                    label="Name"
                    placeholder="e.g. Budi Santoso"
                    value={manualReporterName}
                    onChange={(e) => setManualReporterName(e.target.value)}
                  />
                  <Input
                    label="Phone / WhatsApp"
                    placeholder="e.g. +62 812..."
                    value={manualReporterPhone}
                    onChange={(e) => setManualReporterPhone(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Step 2: Location & Category */}
            <div className="space-y-4 pt-3 border-t border-borderline">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  2. Location & Issue Type
                </p>
                {suggestedPriority && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-ivory border border-borderline text-burgundy">
                    Priority: {suggestedPriority}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Select
                  label="Building"
                  value={selectedBuilding}
                  onChange={(e) => setSelectedBuilding(e.target.value)}
                  required
                >
                  <option value="">Choose building...</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Room"
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value)}
                  disabled={!selectedBuilding || isLoadingRooms}
                  required
                >
                  <option value="">
                    {!selectedBuilding ? "Pick building first" : "Choose room..."}
                  </option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} {r.floor ? `(${r.floor})` : ""}
                    </option>
                  ))}
                </Select>
              </div>

              {categories.length <= 12 ? (
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-ink">
                    Issue Type <span className="text-semantic-red">*</span>
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {categories.map((c) => {
                      const active = selectedCategory === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCategory(c.id)}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-sm border text-xs font-medium text-left transition-all min-h-[40px] ${
                            active
                              ? "bg-espresso text-paper border-espresso shadow-sm font-semibold"
                              : "bg-parchment text-ink border-borderline hover:bg-ivory"
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          {active && <Check className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <Select
                  label="Issue Type"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  required
                >
                  <option value="">Choose issue type...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </div>

            {/* Step 3: Note & Photo */}
            <div className="space-y-4 pt-3 border-t border-borderline">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                3. Details & Photo
              </p>

              <Textarea
                label="What happened?"
                placeholder="Short summary of the reported issue..."
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />

              <label
                className={`flex items-center gap-3 p-3 rounded-sm border cursor-pointer transition-colors ${
                  isSafetyHazard
                    ? "bg-semantic-red-light border-semantic-red-border"
                    : "bg-parchment border-borderline hover:bg-ivory"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSafetyHazard}
                  onChange={(e) => setIsSafetyHazard(e.target.checked)}
                  className="h-4 w-4 rounded-sm border-semantic-red accent-burgundy"
                />
                <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      isSafetyHazard ? "text-semantic-red" : "text-semantic-amber"
                    }`}
                    aria-hidden="true"
                  />
                  Urgent safety hazard (escalates to Critical)
                </span>
              </label>

              <FileDropzone
                label="Photo (Optional)"
                onFileSelect={(file) => setPhotoFile(file)}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full h-11 text-sm font-semibold"
              isLoading={isSubmitting}
            >
              {isSubmitting ? "Creating..." : "Create Ticket"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
