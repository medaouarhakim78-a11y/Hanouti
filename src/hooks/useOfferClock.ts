import { useEffect, useState } from 'react';
import type { ScheduledOffer } from '../utils/offers';

export const useOfferClock = (offers: readonly ScheduledOffer[]): number => {
  const [now, setNow] = useState(() => Date.now());
  const schedule = offers
    .flatMap((offer) => [offer.offerStartsAt, offer.offerEndsAt])
    .map((value) => (value ? Date.parse(value) : Number.NaN))
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp > now);
  const nextTransition = schedule.length > 0 ? Math.min(...schedule) : undefined;

  useEffect(() => {
    if (nextTransition === undefined) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(1, nextTransition - Date.now() + 20)
    );
    return () => window.clearTimeout(timer);
  }, [nextTransition]);

  return now;
};
