"use client";

import { formatDate } from "@/lib/utils";
import type { AppearanceReview } from "@/lib/types";
import { StarRating } from "@/components/reviews/StarRating";

export function ReviewList({ reviews }: { reviews: AppearanceReview[] }) {
  if (reviews.length === 0) {
    return <p className="text-sm text-navy-500">No reviews yet.</p>;
  }

  return (
    <ul className="divide-y divide-navy-100">
      {reviews.map((review) => (
        <li key={review.id} className="py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium text-navy-900">{review.reviewerName}</p>
              <p className="text-xs text-navy-500">
                {review.reviewerRole === "firm" ? "Hiring firm" : "Appearance attorney"}
                {review.createdAt
                  ? ` · ${formatDate(review.createdAt.toDate())}`
                  : null}
              </p>
            </div>
            <StarRating value={review.rating} size="sm" />
          </div>
          {review.comment && (
            <p className="mt-2 whitespace-pre-wrap text-sm text-navy-800">
              {review.comment}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
