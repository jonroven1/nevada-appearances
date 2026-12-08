"use client";

import { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import {
  ALLOWED_ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
} from "@/lib/constants";

export interface PendingFile {
  id: string;
  file: File;
}

interface FileAttachmentPickerProps {
  files: PendingFile[];
  onChange: (files: PendingFile[]) => void;
  disabled?: boolean;
  hint?: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileAttachmentPicker({
  files,
  onChange,
  disabled,
  hint,
}: FileAttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSelect = (selected: FileList | null) => {
    if (!selected) return;
    setError(null);

    const next = [...files];

    for (const file of Array.from(selected)) {
      if (next.length >= MAX_ATTACHMENTS) {
        setError(`Maximum ${MAX_ATTACHMENTS} files allowed.`);
        break;
      }

      if (file.size > MAX_ATTACHMENT_BYTES) {
        setError(`${file.name} exceeds 10 MB limit.`);
        continue;
      }

      if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type as (typeof ALLOWED_ATTACHMENT_TYPES)[number])) {
        setError(`${file.name}: PDF, Word, JPEG, or PNG only.`);
        continue;
      }

      next.push({
        id: `${Date.now()}-${file.name}`,
        file,
      });
    }

    onChange(next);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeFile = (id: string) => {
    onChange(files.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-3">
      <Label>Attachments (optional)</Label>
      <p className="text-xs text-navy-500">
        {hint ?? "Notices, minute orders, or appearance instructions."} PDF, Word,
        JPEG, PNG — max 10 MB each, up to {MAX_ATTACHMENTS} files.
      </p>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
        className="hidden"
        disabled={disabled}
        onChange={(e) => handleSelect(e.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || files.length >= MAX_ATTACHMENTS}
        onClick={() => inputRef.current?.click()}
      >
        <Paperclip className="mr-2 h-4 w-4" />
        Attach files
      </Button>
      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map(({ id, file }) => (
            <li
              key={id}
              className="flex items-center justify-between rounded-lg border border-navy-100 bg-navy-50 px-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate text-navy-800">
                {file.name}{" "}
                <span className="text-navy-500">({formatFileSize(file.size)})</span>
              </span>
              <button
                type="button"
                onClick={() => removeFile(id)}
                className="ml-2 shrink-0 text-navy-500 hover:text-navy-800"
                aria-label={`Remove ${file.name}`}
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
