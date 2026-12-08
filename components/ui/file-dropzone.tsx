"use client";

import React, { useState, useRef } from "react";
import { UploadCloud, X, AlertCircle } from "lucide-react";
import { STRINGS } from "@/lib/constants/strings";
import { cn } from "./button";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/jpg"];

interface FileDropzoneProps {
  onFileSelect: (file: File | null) => void;
  error?: string;
  label?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function FileDropzone({ onFileSelect, error, label }: FileDropzoneProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const clearSelection = (errorMessage: string | null = null) => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setLocalError(errorMessage);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onFileSelect(null);
  };

  const handleFile = (file: File | null) => {
    if (!file) {
      clearSelection(null);
      return;
    }

    if (file.size <= 0) {
      clearSelection("Selected file is empty. Please choose a valid JPG or PNG photo.");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      clearSelection(
        `File "${file.name}" (${formatFileSize(file.size)}) exceeds the 5 MB maximum limit.`
      );
      return;
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      clearSelection(
        `Invalid file type for "${file.name}". Only JPG and PNG images are allowed.`
      );
      return;
    }

    setLocalError(null);
    setSelectedFile(file);
    onFileSelect(file);

    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const displayError = localError || error;

  return (
    <div className="w-full space-y-2">
      <label className="block text-sm font-medium text-navy">
        {label || STRINGS.requestForm.photoLabel}
      </label>

      {!previewUrl ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-white hover:bg-slate-50",
            isDragging ? "border-sky bg-ice/10" : "border-borderline",
            displayError && "border-semantic-red bg-red-50/30"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/png, image/jpeg, image/jpg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              if (file) {
                handleFile(file);
              }
            }}
          />
          <UploadCloud className="w-10 h-10 text-blue mb-2" />
          <p className="text-sm font-medium text-navy">
            {STRINGS.requestForm.dropzoneDrag}
          </p>
          <p className="text-xs text-muted mt-1">{STRINGS.requestForm.photoHint}</p>
        </div>
      ) : (
        <div className="relative border border-borderline rounded-lg p-3 bg-white flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Upload preview"
            className="w-20 h-20 object-cover rounded border border-borderline"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-navy truncate">
              {selectedFile?.name}
            </p>
            <p className="text-xs text-muted">
              {selectedFile ? formatFileSize(selectedFile.size) : "0 KB"}
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-xs text-blue hover:underline mt-1 block"
            >
              {STRINGS.requestForm.dropzoneChange}
            </button>
          </div>
          <button
            type="button"
            aria-label="Remove attached photo"
            onClick={() => handleFile(null)}
            className="p-1.5 text-muted hover:text-semantic-red hover:bg-red-50 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png, image/jpeg, image/jpg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              if (file) {
                handleFile(file);
              }
            }}
          />
        </div>
      )}

      {displayError && (
        <p
          role="alert"
          className="text-xs font-medium text-semantic-red flex items-center gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{displayError}</span>
        </p>
      )}
    </div>
  );
}
