"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { STRINGS } from "@/lib/constants/strings";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { submitFormDataWithTimeout } from "@/lib/client-api";
import { ShieldAlert, ArrowLeft, AlertTriangle, Check, MapPin } from "lucide-react";
import { calculateSuggestedPriority } from "@/lib/priority";
import { Priority } from "@prisma/client";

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

export function NewRequestForm() {
  const router = useRouter();
  const { error: toastError, success: toastSuccess } = useToast();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [selectedBuilding, setSelectedBuilding] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [description, setDescription] = useState("");
  const [isSafetyHazard, setIsSafetyHazard] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    async function loadData() {
      try {
        const [bRes, cRes] = await Promise.all([
          fetch("/api/buildings"),
          fetch("/api/categories"),
        ]);
        const bData = await bRes.json();
        const cData = await cRes.json();
        if (bData.buildings) setBuildings(bData.buildings);
        if (cData.categories) setCategories(cData.categories);
      } catch {
        toastError("Failed to load locations and categories");
      }
    }
    loadData();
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
        if (data.rooms) {
          setRooms(data.rooms);
        }
      } catch {
        toastError("Failed to load rooms");
      } finally {
        setIsLoadingRooms(false);
      }
    }
    loadRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBuilding]);

  const activeCategoryObj = categories.find((c) => c.id === selectedCategory);
  const suggestedPriority = activeCategoryObj
    ? calculateSuggestedPriority(activeCategoryObj.name, isSafetyHazard)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!selectedBuilding) newErrors.building = "Pick a building";
    if (!selectedRoom) newErrors.room = "Pick a room";
    if (!selectedCategory) newErrors.category = "Pick an issue type";
    if (!description.trim() || description.trim().length < 5) {
      newErrors.description = "Enter at least 5 characters";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("buildingId", selectedBuilding);
      formData.append("roomId", selectedRoom);
      formData.append("categoryId", selectedCategory);
      formData.append("description", description.trim());
      formData.append("isSafetyHazard", String(isSafetyHazard));
      if (photoFile) {
        formData.append("photo", photoFile);
      }

      const data = await submitFormDataWithTimeout<{ ticket: { ticketNo: string } }>(
        "/api/tickets",
        formData,
        25000
      );

      toastSuccess("Report submitted!");
      router.push(`/requests/new/success?ticket=${data.ticket.ticketNo}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to submit report.";
      setErrors((prev) => ({ ...prev, form: msg }));
      toastError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 cf-animate-enter">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/requests"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-burgundy transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Requests</span>
        </Link>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-semantic-red-light border border-semantic-red-border text-[#7D1F19] text-[11px] font-semibold tabular-nums">
          <ShieldAlert className="w-3.5 h-3.5 text-semantic-red" aria-hidden="true" />
          <span>
            Emergency: {process.env.NEXT_PUBLIC_EMERGENCY_PHONE || "+62 21 555-0911"}
          </span>
        </div>
      </div>

      {/* Header Strip */}
      <div className="rounded-md bg-espresso text-paper px-5 py-4 sm:px-6 sm:py-5 shadow-editorial">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone">
          Quick Report
        </span>
        <h1 className="text-xl sm:text-2xl font-semibold text-paper mt-0.5">
          {STRINGS.requestForm.title}
        </h1>
        <p className="text-xs sm:text-sm text-stone/90 mt-1">
          {STRINGS.requestForm.subtitle}
        </p>
      </div>

      <Card>
        <CardContent className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Location */}
            <fieldset className="space-y-3">
              <legend className="text-xs font-semibold uppercase tracking-[0.12em] text-muted flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-burgundy" aria-hidden="true" />
                1. Location
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Select
                  label={STRINGS.requestForm.buildingLabel}
                  value={selectedBuilding}
                  onChange={(e) => {
                    setSelectedBuilding(e.target.value);
                    setErrors((prev) => ({ ...prev, building: "" }));
                  }}
                  error={errors.building}
                  required
                >
                  <option value="">{STRINGS.requestForm.buildingPlaceholder}</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </Select>

                <Select
                  label={STRINGS.requestForm.roomLabel}
                  value={selectedRoom}
                  onChange={(e) => {
                    setSelectedRoom(e.target.value);
                    setErrors((prev) => ({ ...prev, room: "" }));
                  }}
                  disabled={!selectedBuilding || isLoadingRooms}
                  error={errors.room}
                  required
                >
                  <option value="">
                    {!selectedBuilding
                      ? STRINGS.requestForm.roomSelectBuildingFirst
                      : isLoadingRooms
                      ? "Loading rooms..."
                      : STRINGS.requestForm.roomPlaceholder}
                  </option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} {r.floor ? `(${r.floor})` : ""}
                    </option>
                  ))}
                </Select>
              </div>
            </fieldset>

            {/* Step 2: Interactive Category Chips */}
            <fieldset className="space-y-2.5 pt-2 border-t border-borderline">
              <div className="flex items-center justify-between gap-2">
                <legend className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                  2. Issue Type <span className="text-semantic-red">*</span>
                </legend>
                {suggestedPriority && (
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-sm text-[11px] border ${
                      suggestedPriority === Priority.CRITICAL
                        ? "bg-semantic-red-light text-[#7D1F19] border-semantic-red-border"
                        : suggestedPriority === Priority.HIGH
                        ? "bg-semantic-orange-light text-[#7A3510] border-semantic-orange-border"
                        : suggestedPriority === Priority.MEDIUM
                        ? "bg-semantic-amber-light text-[#6B440E] border-semantic-amber-border"
                        : "bg-semantic-slate-light text-ink border-semantic-slate-border"
                    }`}
                  >
                    Auto Priority: {STRINGS.priority[suggestedPriority]}
                  </span>
                )}
              </div>

              {categories.length <= 12 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.map((c) => {
                    const active = selectedCategory === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(c.id);
                          setErrors((prev) => ({ ...prev, category: "" }));
                        }}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-sm border text-xs font-medium text-left transition-all min-h-[42px] active:scale-[0.98] ${
                          active
                            ? "bg-espresso text-paper border-espresso shadow-sm font-semibold"
                            : "bg-parchment text-ink border-borderline hover:bg-ivory hover:border-stone-deep"
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        {active && <Check className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Select
                  label={STRINGS.requestForm.categoryLabel}
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setErrors((prev) => ({ ...prev, category: "" }));
                  }}
                  error={errors.category}
                  required
                >
                  <option value="">{STRINGS.requestForm.categoryPlaceholder}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}

              {errors.category && (
                <p role="alert" className="text-xs font-medium text-semantic-red">
                  {errors.category}
                </p>
              )}
            </fieldset>

            {/* Step 3: Short Note, Safety Toggle & Optional Photo */}
            <div className="space-y-4 pt-2 border-t border-borderline">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                3. Details & Photo
              </p>

              <Textarea
                label={STRINGS.requestForm.descriptionLabel}
                placeholder={STRINGS.requestForm.descriptionPlaceholder}
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setErrors((prev) => ({ ...prev, description: "" }));
                }}
                error={errors.description}
                required
              />

              <label
                className={`flex items-start gap-3 p-3.5 rounded-sm border cursor-pointer transition-colors ${
                  isSafetyHazard
                    ? "bg-semantic-red-light border-semantic-red-border"
                    : "bg-parchment border-borderline hover:bg-ivory"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isSafetyHazard}
                  onChange={(e) => setIsSafetyHazard(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded-sm border-semantic-red accent-burgundy"
                />
                <div className="text-xs">
                  <span className="font-semibold text-ink flex items-center gap-1.5">
                    <AlertTriangle
                      className={`w-4 h-4 ${
                        isSafetyHazard ? "text-semantic-red" : "text-semantic-amber"
                      }`}
                      aria-hidden="true"
                    />
                    {STRINGS.requestForm.safetyHazardLabel}
                  </span>
                  <p className="text-muted mt-0.5">{STRINGS.requestForm.safetyHazardHint}</p>
                </div>
              </label>

              <FileDropzone
                label={STRINGS.requestForm.photoLabel}
                onFileSelect={(file) => setPhotoFile(file)}
              />
            </div>

            {errors.form && (
              <div
                role="alert"
                className="p-3 rounded-sm bg-semantic-red-light border border-semantic-red-border text-[#7D1F19] text-xs font-medium"
              >
                {errors.form}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full h-11 text-sm font-semibold"
              isLoading={isSubmitting}
            >
              {isSubmitting
                ? photoFile
                  ? "Uploading photo & submitting..."
                  : STRINGS.requestForm.submitting
                : STRINGS.requestForm.submitButton}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
