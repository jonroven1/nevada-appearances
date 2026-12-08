import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import { requirePlatformAdmin } from "@/lib/admin";
import { normalizeBarNumber } from "@/lib/matching";
import { barRecordStoragePath, nvBarLookupUrl } from "@/lib/attorney-verification";
import { writeVerificationAudit } from "@/lib/audit";

/**
 * Admin upload of the State Bar of Nevada record (print the Find a Lawyer
 * result to PDF). Required before approval.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uid: string }> }
) {
  const { uid } = await params;
  const db = getAdminDb();

  try {
    const auth = await requirePlatformAdmin(
      request.headers.get("Authorization"),
      db
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const attorneyRef = db.collection("attorneys_public").doc(uid);
    const snap = await attorneyRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Attorney not found." }, { status: 404 });
    }

    const data = snap.data()!;
    const barNumber = normalizeBarNumber(String(data.barNumber ?? ""));
    if (!barNumber) {
      return NextResponse.json(
        { error: "Attorney has no bar number on file." },
        { status: 400 }
      );
    }

    const form = await request.formData();
    const file = form.get("file");
    const barStatusAtCheck = String(form.get("barStatusAtCheck") ?? "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Upload a PDF file as form field `file`." },
        { status: 400 }
      );
    }

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return NextResponse.json({ error: "File must be a PDF." }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "PDF must be under 10 MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.subarray(0, 4).toString() !== "%PDF") {
      return NextResponse.json({ error: "File is not a valid PDF." }, { status: 400 });
    }

    const storagePath = barRecordStoragePath(uid, barNumber);
    const bucket = getAdminStorage().bucket();
    await bucket.file(storagePath).save(buffer, {
      contentType: "application/pdf",
      metadata: {
        metadata: {
          attorneyUid: uid,
          barNumber,
          uploadedBy: auth.decoded.uid,
          source: "manual_admin_upload",
        },
      },
    });

    const updates: Record<string, unknown> = {
      barRecordPdfPath: storagePath,
      barRecordUrl: nvBarLookupUrl(barNumber),
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (barStatusAtCheck) {
      updates.barStatusAtCheck = barStatusAtCheck;
      updates.barStatus = barStatusAtCheck;
    }

    await attorneyRef.update(updates);

    await writeVerificationAudit(db, {
      attorneyUid: uid,
      adminUid: auth.decoded.uid,
      action: "bar_record_pdf_upload",
      details: {
        storagePath,
        bytes: buffer.length,
        barStatusAtCheck: barStatusAtCheck || null,
      },
    });

    return NextResponse.json({
      success: true,
      barRecordPdfPath: storagePath,
    });
  } catch (error) {
    console.error("Admin bar-record upload error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to upload PDF.",
      },
      { status: 500 }
    );
  }
}

/** Signed read URL for an on-file verification PDF (admin only). */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uid: string }> }
) {
  const { uid } = await params;
  const db = getAdminDb();

  try {
    const auth = await requirePlatformAdmin(
      request.headers.get("Authorization"),
      db
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const snap = await db.collection("attorneys_public").doc(uid).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Attorney not found." }, { status: 404 });
    }

    const path = snap.data()?.barRecordPdfPath as string | undefined;
    if (!path) {
      return NextResponse.json({ error: "No PDF on file." }, { status: 404 });
    }

    const [url] = await getAdminStorage()
      .bucket()
      .file(path)
      .getSignedUrl({
        action: "read",
        expires: Date.now() + 15 * 60 * 1000,
      });

    return NextResponse.json({ url, path });
  } catch (error) {
    console.error("Admin bar-record signed URL error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create link.",
      },
      { status: 500 }
    );
  }
}
