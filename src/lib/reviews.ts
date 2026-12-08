/** Running average after adding one new star rating (1–5). */
export function nextAverageRating(
  currentAverage: number,
  currentCount: number,
  newStars: number
): { rating: number; ratingCount: number } {
  const ratingCount = currentCount + 1;
  const rating =
    ratingCount === 1
      ? newStars
      : Math.round(((currentAverage * currentCount + newStars) / ratingCount) * 100) / 100;
  return { rating, ratingCount };
}

export function reviewDocId(requestId: string, reviewerId: string): string {
  return `${requestId}_${reviewerId}`;
}

export function isValidStarRating(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}
