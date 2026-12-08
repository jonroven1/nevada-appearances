"use client";

import { useEffect, useState } from "react";
import { getDownloadURL, ref } from "firebase/storage";
import { FileText } from "lucide-react";
import { getFirebaseStorage } from "@/lib/firebase/client";
import type { RequestAttachment } from "@/lib/types";

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentLink({ attachment }: { attachment: RequestAttachment }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const storage = getFirebaseStorage();
    getDownloadURL(ref(storage, attachment.storagePath))
      .then(setUrl)
      .catch(() => setError(true));
  }, [attachment.storagePath]);

  if (error) {
    return (
      <span className="text-sm text-navy-500">
        {attachment.name} (unavailable)
      </span>
    );
  }

  return (
    <a
      href={url ?? "#"}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 text-sm text-navy-700 hover:text-navy-900 hover:underline ${
        url ? "" : "pointer-events-none opacity-50"
      }`}
    >
      <FileText className="h-4 w-4" />
      {attachment.name}
      <span className="text-navy-400">({formatFileSize(attachment.sizeBytes)})</span>
    </a>
  );
}

export function AttachmentList({ attachments }: { attachments: RequestAttachment[] }) {
  if (!attachments?.length) return null;

  return (
    <div>
      <p className="text-xs font-medium uppercase text-navy-500">Attachments</p>
      <ul className="mt-2 space-y-2">
        {attachments.map((attachment) => (
          <li key={attachment.storagePath}>
            <AttachmentLink attachment={attachment} />
          </li>
        ))}
      </ul>
    </div>
  );
}
