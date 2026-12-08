import { ref, uploadBytes } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase/client";
import { reportAttachmentPrefix } from "@/lib/payout-gating";
import type { RequestAttachment } from "@/lib/types";
import type { PendingFile } from "@/components/requests/FileAttachmentPicker";

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function uploadRequestAttachments(
  firmId: string,
  batchId: string,
  files: PendingFile[]
): Promise<RequestAttachment[]> {
  if (files.length === 0) return [];

  const storage = getFirebaseStorage();
  const uploads = files.map(async ({ file }) => {
    const storagePath = `uploads/${firmId}/${batchId}/${sanitizeFileName(file.name)}`;
    const storageRef = ref(storage, storagePath);

    await uploadBytes(storageRef, file, {
      contentType: file.type,
    });

    return {
      name: file.name,
      storagePath,
      contentType: file.type,
      sizeBytes: file.size,
    };
  });

  return Promise.all(uploads);
}

/** Attorney uploads for the post-appearance report (see storage.rules). */
export async function uploadReportAttachments(
  requestId: string,
  attorneyId: string,
  files: PendingFile[]
): Promise<RequestAttachment[]> {
  if (files.length === 0) return [];

  const storage = getFirebaseStorage();
  const stamp = Date.now();
  return Promise.all(
    files.map(async ({ file }, index) => {
      const storagePath = `${reportAttachmentPrefix(requestId, attorneyId)}${stamp}-${index}-${sanitizeFileName(file.name)}`;
      await uploadBytes(ref(storage, storagePath), file, { contentType: file.type });
      return {
        name: file.name,
        storagePath,
        contentType: file.type,
        sizeBytes: file.size,
      };
    })
  );
}
