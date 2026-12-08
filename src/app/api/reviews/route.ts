import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, verifyIdToken } from "@/lib/firebase/admin";
import {
  isValidStarRating,
  nextAverageRating,
  reviewDocId,
} from "@/lib/reviews";
import { formatFullName, getProfileFullName } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const db = getAdminDb();

  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const decoded = await verifyIdToken(token);
    const body = await request.json();
    const requestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
    const rating = body.rating;
    const comment =
      typeof body.comment === "string" ? body.comment.trim().slice(0, 1000) : "";

    if (!requestId) {
      return NextResponse.json({ error: "requestId is required." }, { status: 400 });
    }

    if (!isValidStarRating(rating)) {
      return NextResponse.json(
        { error: "Rating must be an integer from 1 to 5." },
        { status: 400 }
      );
    }

    const userSnap = await db.collection("users").doc(decoded.uid).get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }

    const reviewer = userSnap.data()!;
    const requestRef = db.collection("appearance_requests").doc(requestId);
    const reviewRef = db.collection("reviews").doc(reviewDocId(requestId, decoded.uid));

    const result = await db.runTransaction(async (transaction) => {
      const requestSnap = await transaction.get(requestRef);
      const existingReviewSnap = await transaction.get(reviewRef);

      if (!requestSnap.exists) {
        throw new Error("Request not found.");
      }

      if (existingReviewSnap.exists) {
        throw new Error("You already left a review for this appearance.");
      }

      const appearance = requestSnap.data()!;

      if (appearance.status !== "completed") {
        throw new Error("You can only review after the appearance report is submitted.");
      }

      const isFirmReviewer = appearance.firmId === decoded.uid;
      const isAttorneyReviewer = appearance.attorneyId === decoded.uid;

      if (!isAttorneyReviewer) {
        throw new Error(
          isFirmReviewer
            ? "Attorney reviews are not available."
            : "Only participants in this appearance can leave a review."
        );
      }

      if (!appearance.attorneyId) {
        throw new Error("No attorney is assigned to this request.");
      }

      const revieweeId = appearance.firmId as string;
      const revieweeRole = "firm" as const;
      const reviewerRole = "attorney" as const;
      const publicRef = db.collection("firms_public").doc(revieweeId);
      const publicSnap = await transaction.get(publicRef);

      let firmUser: Record<string, unknown> | undefined;
      if (!publicSnap.exists) {
        const firmUserSnap = await transaction.get(db.collection("users").doc(revieweeId));
        firmUser = firmUserSnap.data() as Record<string, unknown> | undefined;
      }

      let revieweeName =
        (appearance.firmName as string | undefined) || "Hiring firm";

      let currentRating = 0;
      let currentCount = 0;

      if (publicSnap.exists) {
        const data = publicSnap.data()!;
        currentRating = typeof data.rating === "number" ? data.rating : 0;
        currentCount = typeof data.ratingCount === "number" ? data.ratingCount : 0;
        revieweeName =
          (data.firmName as string | undefined) ||
          formatFullName(data.firstName, data.lastName) ||
          revieweeName;
      } else {
        revieweeName =
          (firmUser?.firmName as string | undefined) ||
          getProfileFullName(firmUser ?? {}) ||
          revieweeName;
      }

      const { rating: nextRating, ratingCount: nextCount } = nextAverageRating(
        currentRating,
        currentCount,
        rating
      );

      const reviewerName =
        getProfileFullName(reviewer) || "Appearance attorney";

      const reviewData: Record<string, unknown> = {
        requestId,
        reviewerId: decoded.uid,
        reviewerName,
        reviewerRole,
        revieweeId,
        revieweeRole,
        revieweeName,
        rating,
        createdAt: FieldValue.serverTimestamp(),
      };

      if (comment) {
        reviewData.comment = comment;
      }

      transaction.set(reviewRef, reviewData);

      if (publicSnap.exists) {
        transaction.update(publicRef, {
          rating: nextRating,
          ratingCount: nextCount,
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        transaction.set(publicRef, {
          uid: revieweeId,
          firmName:
            (firmUser?.firmName as string | undefined) ||
            (appearance.firmName as string) ||
            "Hiring firm",
          firstName: (firmUser?.firstName as string | undefined) || "",
          lastName: (firmUser?.lastName as string | undefined) || "",
          ...(firmUser?.website ? { website: firmUser.website } : {}),
          ...(firmUser?.city ? { city: firmUser.city } : {}),
          rating: nextRating,
          ratingCount: nextCount,
          completedAppearances: 1,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      return {
        reviewId: reviewRef.id,
        revieweeId,
        revieweeRole,
        rating: nextRating,
        ratingCount: nextCount,
      };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Create review error:", error);
    const message = error instanceof Error ? error.message : "Failed to submit review.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
