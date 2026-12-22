import { useEffect, useState } from 'react';
import { trackEvent } from '../utils/analytics';
import { sanitizePlainText } from '../utils/securitySanitizer';
import { tabSyncBus } from '../utils/tabSyncBus';

export function normalizeCouponCode(raw: string): string {
  return sanitizePlainText(raw, 24).toUpperCase().replace(/\s+/g, '');
}

export interface GamificationState {
  points: number;
  streakCount: number;
  lastCheckInDate: string | null;
  lastScratchDate: string | null;
  lastScratchPrize: string | null;
  lastFlashGameDate: string | null;
  lastWheelDate: string | null;
  lastWheelPrize: string | null;
  catchBestScore: number;
  mysteryBoxClaimed: boolean;
  mysteryGiftName: string | null;
  unlockedCoupons: string[];
  recentSearches: string[];
  celebratedTiers: number[];
}

const STORAGE_KEY = 'ec_gamify_v1';

const DEFAULT_STATE: GamificationState = {
  points: 120,
  streakCount: 1,
  lastCheckInDate: null,
  lastScratchDate: null,
  lastScratchPrize: null,
  lastFlashGameDate: null,
  lastWheelDate: null,
  lastWheelPrize: null,
  catchBestScore: 0,
  mysteryBoxClaimed: false,
  mysteryGiftName: null,
  unlockedCoupons: ['WECOM30', 'VELOZA20', 'ENVIOGRATIS'],
  recentSearches: ['Reloj inteligente', 'Audífonos inalámbricos'],
  celebratedTiers: [],
};

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDayDifference(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`);
  const b = new Date(`${toISO}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function loadGamificationState(): GamificationState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<GamificationState>;
    return {
      points:
        typeof parsed.points === 'number' ? parsed.points : DEFAULT_STATE.points,
      streakCount:
        typeof parsed.streakCount === 'number'
          ? parsed.streakCount
          : DEFAULT_STATE.streakCount,
      lastCheckInDate:
        typeof parsed.lastCheckInDate === 'string'
          ? parsed.lastCheckInDate
          : null,
      lastScratchDate:
        typeof parsed.lastScratchDate === 'string'
          ? parsed.lastScratchDate
          : null,
      lastScratchPrize:
        typeof parsed.lastScratchPrize === 'string'
          ? parsed.lastScratchPrize
          : null,
      lastFlashGameDate:
        typeof parsed.lastFlashGameDate === 'string'
          ? parsed.lastFlashGameDate
          : null,
      lastWheelDate:
        typeof parsed.lastWheelDate === 'string' ? parsed.lastWheelDate : null,
      lastWheelPrize:
        typeof parsed.lastWheelPrize === 'string'
          ? parsed.lastWheelPrize
          : null,
      catchBestScore:
        typeof parsed.catchBestScore === 'number' ? parsed.catchBestScore : 0,
      mysteryBoxClaimed: Boolean(parsed.mysteryBoxClaimed),
      mysteryGiftName:
        typeof parsed.mysteryGiftName === 'string'
          ? parsed.mysteryGiftName
          : null,
      unlockedCoupons: Array.isArray(parsed.unlockedCoupons)
        ? parsed.unlockedCoupons
        : DEFAULT_STATE.unlockedCoupons,
      recentSearches: Array.isArray(parsed.recentSearches)
        ? parsed.recentSearches
        : DEFAULT_STATE.recentSearches,
      celebratedTiers: Array.isArray(parsed.celebratedTiers)
        ? parsed.celebratedTiers
        : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function fireEditorialConfetti() {
  if (typeof window === 'undefined') return;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }

  void import('canvas-confetti')
    .then(({ default: confetti }) => {
      confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.72 },
        colors: ['#C84B28', '#2F5E4E', '#C49A45', '#F5F1E8'],
        disableForReducedMotion: true,
      });
    })
    .catch(() => {
      // Ignorar si confetti no carga
    });
}

export function useGamificationStore() {
  const [state, setState] = useState<GamificationState>(loadGamificationState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sincronización entre pestañas con prevención de eco de tabSyncBus y storage events
  useEffect(() => {
    const unsubscribe = tabSyncBus.subscribe((event) => {
      if (
        event.type === 'CACHE_UPDATED' &&
        event.meta?.domain === 'gamification'
      ) {
        setState(loadGamificationState());
      }
    });
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setState(loadGamificationState());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const today = getTodayISO();
  const hasCheckedInToday = state.lastCheckInDate === today;
  const hasScratchedToday = state.lastScratchDate === today;
  const hasPlayedFlashToday = state.lastFlashGameDate === today;
  const hasSpunWheelToday = state.lastWheelDate === today;

  const claimDailyCheckIn = (): {
    ok: boolean;
    earnedPoints: number;
    unlockedCoupon: string | null;
    newStreak: number;
  } => {
    if (state.lastCheckInDate === today) {
      return {
        ok: false,
        earnedPoints: 0,
        unlockedCoupon: null,
        newStreak: state.streakCount,
      };
    }

    let nextStreak = 1;
    if (state.lastCheckInDate) {
      const diff = getDayDifference(state.lastCheckInDate, today);
      if (diff === 1) {
        nextStreak = state.streakCount >= 7 ? 1 : state.streakCount + 1;
      }
    }

    const pointsByDay: Record<number, number> = {
      1: 10,
      2: 15,
      3: 25,
      4: 20,
      5: 30,
      6: 35,
      7: 100,
    };
    const earnedPoints = pointsByDay[nextStreak] ?? 25;
    let unlockedCoupon: string | null = null;
    if (nextStreak === 3) unlockedCoupon = 'RACHA15';
    if (nextStreak === 5) unlockedCoupon = 'ENVIOGRATIS';
    if (nextStreak === 7) unlockedCoupon = 'RACHA30';

    setState((prev) => ({
      ...prev,
      points: prev.points + earnedPoints,
      streakCount: nextStreak,
      lastCheckInDate: today,
      unlockedCoupons:
        unlockedCoupon && !prev.unlockedCoupons.includes(unlockedCoupon)
          ? [unlockedCoupon, ...prev.unlockedCoupons]
          : prev.unlockedCoupons,
    }));

    tabSyncBus.emit('CACHE_UPDATED', {
      meta: {
        domain: 'gamification',
        action: 'checkin',
        coupon: unlockedCoupon ?? '',
      },
    });
    fireEditorialConfetti();
    trackEvent({ type: 'game_played', meta: `streak-day-${nextStreak}` });
    return { ok: true, earnedPoints, unlockedCoupon, newStreak: nextStreak };
  };

  const completeScratch = (prizeCode: string, bonusPoints = 40) => {
    const cleanCode = normalizeCouponCode(prizeCode) || 'WECOM25';
    setState((prev) => ({
      ...prev,
      points: prev.points + bonusPoints,
      lastScratchDate: today,
      lastScratchPrize: cleanCode,
      unlockedCoupons: prev.unlockedCoupons.includes(cleanCode)
        ? prev.unlockedCoupons
        : [cleanCode, ...prev.unlockedCoupons],
    }));
    tabSyncBus.emit('CACHE_UPDATED', {
      meta: { domain: 'gamification', action: 'scratch', coupon: cleanCode },
    });
    fireEditorialConfetti();
    trackEvent({ type: 'game_played', meta: `scratch-${cleanCode}` });
  };

  const completeFlashGame = (score: number, prizeCode: string | null) => {
    const earnedPoints = Math.max(15, score);
    const cleanCode = prizeCode ? normalizeCouponCode(prizeCode) : null;
    setState((prev) => ({
      ...prev,
      points: prev.points + earnedPoints,
      catchBestScore: Math.max(prev.catchBestScore, score),
      lastFlashGameDate: today,
      unlockedCoupons:
        cleanCode && !prev.unlockedCoupons.includes(cleanCode)
          ? [cleanCode, ...prev.unlockedCoupons]
          : prev.unlockedCoupons,
    }));
    tabSyncBus.emit('CACHE_UPDATED', {
      meta: { domain: 'gamification', action: 'catch', coupon: cleanCode ?? '' },
    });
    if (cleanCode) fireEditorialConfetti();
    trackEvent({ type: 'game_played', meta: `flash-${score}` });
  };

  const completeWheelSpin = (
    bonusPoints: number,
    prizeCode: string | null,
    prizeLabel: string
  ) => {
    const cleanCode = prizeCode ? normalizeCouponCode(prizeCode) : null;
    const cleanLabel = sanitizePlainText(prizeLabel, 80);
    setState((prev) => ({
      ...prev,
      points: prev.points + bonusPoints,
      lastWheelDate: today,
      lastWheelPrize: cleanCode ?? cleanLabel,
      unlockedCoupons:
        cleanCode && !prev.unlockedCoupons.includes(cleanCode)
          ? [cleanCode, ...prev.unlockedCoupons]
          : prev.unlockedCoupons,
    }));
    tabSyncBus.emit('CACHE_UPDATED', {
      meta: { domain: 'gamification', action: 'wheel', coupon: cleanCode ?? '' },
    });
    fireEditorialConfetti();
    trackEvent({
      type: 'game_played',
      meta: `wheel-${cleanCode ?? cleanLabel}`,
    });
  };

  const claimMysteryBox = (giftName: string, bonusCoupon: string) => {
    const cleanGift = sanitizePlainText(giftName, 80);
    const cleanCode = normalizeCouponCode(bonusCoupon) || 'MYSTERY35';
    setState((prev) => ({
      ...prev,
      points: prev.points + 60,
      mysteryBoxClaimed: true,
      mysteryGiftName: cleanGift,
      unlockedCoupons: prev.unlockedCoupons.includes(cleanCode)
        ? prev.unlockedCoupons
        : [cleanCode, ...prev.unlockedCoupons],
    }));
    tabSyncBus.emit('CACHE_UPDATED', {
      meta: { domain: 'gamification', action: 'mystery', coupon: cleanCode },
    });
    fireEditorialConfetti();
    trackEvent({ type: 'game_played', meta: `mystery-${cleanCode}` });
  };

  const addRecentSearch = (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setState((prev) => ({
      ...prev,
      recentSearches: [
        cleaned,
        ...prev.recentSearches.filter(
          (item) => item.toLowerCase() !== cleaned.toLowerCase()
        ),
      ].slice(0, 5),
    }));
  };

  const markTierCelebrated = (tier: number) => {
    setState((prev) => {
      if (prev.celebratedTiers.includes(tier)) return prev;
      fireEditorialConfetti();
      return {
        ...prev,
        celebratedTiers: [...prev.celebratedTiers, tier],
      };
    });
  };

  return {
    ...state,
    hasCheckedInToday,
    hasScratchedToday,
    hasPlayedFlashToday,
    hasSpunWheelToday,
    claimDailyCheckIn,
    completeScratch,
    completeFlashGame,
    completeWheelSpin,
    claimMysteryBox,
    addRecentSearch,
    markTierCelebrated,
  };
}
