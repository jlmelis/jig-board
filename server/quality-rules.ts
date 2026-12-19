import type { QualityRate, QualityResponse } from '../shared/types'

export type QualityRow = {
  prState: string | null
  reviewerProfile: string | null
  handEditLines: number | null
  reviewHit: number | null
  reviewFixResolved: number | null
}

function rate(hits: number, samples: number): QualityRate {
  return { hits, samples, value: samples === 0 ? null : hits / samples }
}

function rateOf<T>(rows: readonly T[], hit: (r: T) => boolean): QualityRate {
  return rate(rows.filter(hit).length, rows.length)
}

/** Hand-edit, review-hit and review-fix rates over rows already limited to the window. */
export function computeQuality(
  rows: readonly QualityRow[],
): Pick<QualityResponse, 'handEdit' | 'reviewHit' | 'reviewFix'> {
  const merged = rows.filter((r) => r.prState === 'MERGED')
  const handEdited = (r: QualityRow) => (r.handEditLines ?? 0) > 0
  const reviewerSet = (r: QualityRow) => r.reviewerProfile !== null && r.reviewerProfile !== ''
  return {
    handEdit: {
      all: rateOf(merged, handEdited),
      reviewerOn: rateOf(merged.filter(reviewerSet), handEdited),
      reviewerOff: rateOf(
        merged.filter((r) => !reviewerSet(r)),
        handEdited,
      ),
    },
    reviewHit: rateOf(
      rows.filter((r) => r.reviewHit !== null),
      (r) => r.reviewHit === 1,
    ),
    reviewFix: rateOf(
      rows.filter((r) => r.reviewFixResolved !== null),
      (r) => r.reviewFixResolved === 1,
    ),
  }
}
