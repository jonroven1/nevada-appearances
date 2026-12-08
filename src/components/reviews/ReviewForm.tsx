"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { StarRating } from "@/components/reviews/StarRating";
import { useAuth } from "@/contexts/AuthContext";

interface ReviewFormProps {
  requestId: string;
  revieweeLabel: string;
  onSubmitted?: () => void;
}

export function ReviewForm({ requestId, revieweeLabel, onSubmitted }: ReviewFormProps) {
  const { getIdToken } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      setError("Select a star rating.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not authenticated.");

      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requestId,
          rating,
          comment: comment.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to submit review.");
      }

      setDone(true);
      onSubmitted?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <p className="text-sm text-green-700">
        Thanks — your review of {revieweeLabel} was submitted.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label>Rate {revieweeLabel}</Label>
        <div className="mt-2">
          <StarRating
            value={rating}
            onChange={setRating}
            interactive
            size="lg"
            label={`Rate ${revieweeLabel}`}
          />
        </div>
      </div>
      <div>
        <Label htmlFor={`review-comment-${requestId}`}>Comment (optional)</Label>
        <Textarea
          id={`review-comment-${requestId}`}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="Share how the appearance went…"
          className="mt-1"
        />
        <p className="mt-1 text-xs text-navy-500">{comment.length}/1000</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={submitting || rating < 1}>
        {submitting ? "Submitting…" : "Submit review"}
      </Button>
    </form>
  );
}
