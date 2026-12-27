"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, Sparkles, X } from "lucide-react";
import {
  formatLocalClock,
  formatLocalDateTime,
  formatMoney,
  type SupportedCurrency,
} from "@/lib/format";
import {
  DEFAULT_REGION_PROFILE,
  deriveTimezoneLabel,
  EU_COUNTRY_CODES,
  FALLBACK_FX_RATES,
  isValidTimeZone,
  REGION_PRESETS,
  resolveRegionForCountry,
  type RegionPreset,
  type RegionProfile,
} from "@/lib/geo";
import {
  convertCurrency,
  formatNativePrice,
  getRegionKey,
  getTargetBoundsForCurrency,
  REGION_PROFILES,
  type RegionAviationProfile,
  type RegionKey,
} from "@/lib/regions";

const STORAGE_KEY = "avialedger_user_v1";
const GEO_CACHE_KEY = "avialedger_geo_cache_v1";
const FX_CACHE_KEY = "avialedger_fx_cache_v1";
const FX_CLIENT_TTL_MS = 60 * 60 * 1000; // 1h sessionStorage cache
const CANONICAL_APP_URL = "https://avialedger.vercel.app";

export type ViewScope = "personal" | "all";
export type FxSource = "live" | "fallback";

interface RegionOverride {
  country: string;
  currency: SupportedCurrency;
  timezone: string;
  timezoneLabel?: string;
  countryName?: string;
}

interface PersistedPersonalizationState {
  watchedSlugs: string[];
  personalTargets: Record<string, number>;
  viewScope: ViewScope;
  regionOverride: RegionOverride | null;
}

interface CachedFxSession {
  rates: Record<SupportedCurrency, number>;
  source: FxSource;
  updatedAt: string;
  savedAtMs: number;
}

interface PersonalizationContextValue {
  hasHydrated: boolean;
  watchedSlugs: string[];
  personalTargets: Record<string, number>;
  isWatched: (slug: string) => boolean;
  toggleWatch: (slug: string) => void;
  addWatched: (slug: string) => void;
  setPersonalTarget: (
    slug: string,
    targetAmount: number | null,
    routeCurrency?: string | null
  ) => void;
  getPersonalTarget: (slug: string) => number | null;
  viewScope: ViewScope;
  setViewScope: (scope: ViewScope) => void;
  hasPersonalWatchlist: boolean;
  country: string;
  countryName: string;
  regionKey: RegionKey;
  regionProfile: RegionAviationProfile;
  detectedCountry: string;
  detectedCountryName: string;
  currency: SupportedCurrency;
  timezone: string;
  timezoneShort: string;
  rates: Record<SupportedCurrency, number>;
  fxSource: FxSource;
  isConvertedCurrency: boolean;
  isManualRegion: boolean;
  setRegionPreference: (preset: RegionPreset) => void;
  resetRegionToAuto: () => void;
  formatFare: (amountInr: number) => string;
  formatRouteFare: (amountLocal: number, sourceCurrency?: string | null) => string;
  convertRouteAmount: (amountLocal: number, sourceCurrency?: string | null) => number;
  formatTime: (iso: string | Date) => string;
  formatDateTime: (iso: string | null | undefined) => string;
  copyWatchlistShareUrl: () => Promise<boolean>;
  showNotice: (message: string) => void;
  clearAllLocalData: () => void;
}

const DEFAULT_PERSISTED: PersistedPersonalizationState = {
  watchedSlugs: [],
  personalTargets: {},
  viewScope: "all",
  regionOverride: null,
};

const SUPPORTED_QUERY_COUNTRIES = new Set([
  "IN",
  "AE",
  "SA",
  "QA",
  "OM",
  "KW",
  "BH",
  "SG",
  "MY",
  "TH",
  "AU",
  "JP",
  "GB",
  "US",
  "CA",
  "EU",
  ...EU_COUNTRY_CODES,
]);

function normalizeSlug(slug: string): string {
  return slug.trim().toLowerCase();
}

function isValidRouteSlug(slug: string): boolean {
  // Expected format like "del-bom-2026-12-29" or conservative alphanumeric slug
  return /^[a-z0-9]{2,5}-[a-z0-9]{2,5}-\d{4}-\d{2}-\d{2}$/.test(slug) || /^[a-z0-9][a-z0-9-]{4,60}$/.test(slug);
}

function readPersistedState(): PersistedPersonalizationState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedPersonalizationState>;
    const watchedSlugs = Array.isArray(parsed.watchedSlugs)
      ? Array.from(
          new Set(
            parsed.watchedSlugs
              .map((s) => (typeof s === "string" ? normalizeSlug(s) : ""))
              .filter((s) => s.length > 0 && isValidRouteSlug(s))
          )
        )
      : [];

    const personalTargets: Record<string, number> = {};
    if (parsed.personalTargets && typeof parsed.personalTargets === "object") {
      for (const [k, v] of Object.entries(parsed.personalTargets)) {
        const cleanKey = normalizeSlug(k);
        const n = Number(v);
        if (cleanKey && Number.isFinite(n) && n >= 1 && n <= 3000000) {
          personalTargets[cleanKey] = Math.round(n);
        }
      }
    }

    const viewScope: ViewScope =
      watchedSlugs.length > 0
        ? parsed.viewScope === "all"
          ? "all"
          : "personal"
        : "all";

    let regionOverride: RegionOverride | null = null;
    if (parsed.regionOverride && typeof parsed.regionOverride === "object") {
      const ov = parsed.regionOverride as Partial<RegionOverride>;
      const validCurrency =
        ov.currency === "INR" ||
        ov.currency === "AED" ||
        ov.currency === "SGD" ||
        ov.currency === "USD" ||
        ov.currency === "GBP" ||
        ov.currency === "EUR";
      if (
        typeof ov.country === "string" &&
        ov.country.length >= 2 &&
        validCurrency &&
        isValidTimeZone(ov.timezone)
      ) {
        regionOverride = {
          country: ov.country.toUpperCase().slice(0, 2),
          currency: ov.currency!,
          timezone: ov.timezone,
          timezoneLabel:
            typeof ov.timezoneLabel === "string" ? ov.timezoneLabel : undefined,
          countryName:
            typeof ov.countryName === "string" ? ov.countryName : undefined,
        };
      }
    }

    return {
      watchedSlugs,
      personalTargets,
      viewScope,
      regionOverride,
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

function writePersistedState(state: PersistedPersonalizationState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

const PersonalizationContext =
  createContext<PersonalizationContextValue | null>(null);

export function PersonalizationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Deterministic SSR initial state (ZERO window/localStorage reads during render)
  const [hasHydrated, setHasHydrated] = useState(false);
  const [watchedSlugs, setWatchedSlugs] = useState<string[]>([]);
  const [personalTargets, setPersonalTargets] = useState<Record<string, number>>(
    {}
  );
  const [viewScope, setViewScopeState] = useState<ViewScope>("all");
  const [regionOverride, setRegionOverride] = useState<RegionOverride | null>(
    null
  );

  const [detectedProfile, setDetectedProfile] = useState<RegionProfile>(
    DEFAULT_REGION_PROFILE
  );
  const [queryPreviewActive, setQueryPreviewActive] = useState(false);
  const [rates, setRates] =
    useState<Record<SupportedCurrency, number>>(FALLBACK_FX_RATES);
  const [fxSource, setFxSource] = useState<FxSource>("fallback");

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(false);
  const skipNextPersistRef = useRef(false);

  const showNotice = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Persist user state after initial hydration
  useEffect(() => {
    if (!mountedRef.current) return;
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    writePersistedState({
      watchedSlugs,
      personalTargets,
      viewScope,
      regionOverride,
    });
  }, [watchedSlugs, personalTargets, viewScope, regionOverride]);

  // Mount hydration: localStorage + ?watch= + ?country= + /api/geo + /api/fx
  useEffect(() => {
    const persisted = readPersistedState();
    let nextWatched = persisted.watchedSlugs;
    let nextScope = persisted.viewScope;

    const params = new URLSearchParams(window.location.search);
    const watchParam = params.get("watch");
    let syncedCount = 0;

    if (watchParam) {
      const incoming = watchParam
        .split(",")
        .map((s) => normalizeSlug(s))
        .filter((s) => s.length > 0 && isValidRouteSlug(s));

      if (incoming.length > 0) {
        const merged = Array.from(new Set([...nextWatched, ...incoming]));
        syncedCount = incoming.length;
        nextWatched = merged;
        nextScope = "personal";
      }

      // Clean ?watch= from URL without page reload
      params.delete("watch");
      const cleanQuery = params.toString();
      const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
    }

    const countryParam = params.get("country")?.trim().toUpperCase() ?? "";
    const hasCountryPreview =
      /^[A-Z]{2}$/.test(countryParam) &&
      SUPPORTED_QUERY_COUNTRIES.has(countryParam);

    mountedRef.current = true;
    setWatchedSlugs(nextWatched);
    setPersonalTargets(persisted.personalTargets);
    setViewScopeState(nextScope);
    setRegionOverride(persisted.regionOverride);
    if (hasCountryPreview) {
      setQueryPreviewActive(true);
      setDetectedProfile(resolveRegionForCountry(countryParam));
    }
    setHasHydrated(true);

    if (syncedCount > 0) {
      showNotice(
        `Synced ${syncedCount} ${syncedCount === 1 ? "route" : "routes"} to your watchlist`
      );
    }

    // Hydrate /api/geo and /api/fx in parallel (with sessionStorage cache)
    const loadGeoAndFx = async () => {
      const geoPromise = (async () => {
        if (!hasCountryPreview) {
          try {
            const cachedGeo = window.sessionStorage.getItem(GEO_CACHE_KEY);
            if (cachedGeo) {
              const parsed = JSON.parse(cachedGeo) as RegionProfile;
              if (parsed?.country && parsed?.currency && parsed?.timezone) {
                setDetectedProfile(parsed);
                return;
              }
            }
          } catch {
            // ignore
          }
        }
        try {
          const url = hasCountryPreview
            ? `/api/geo?country=${encodeURIComponent(countryParam)}`
            : "/api/geo";
          const res = await fetch(url, {
            cache: "no-store",
            signal: AbortSignal.timeout(3000),
          });
          if (!res.ok) return;
          const profile = (await res.json()) as RegionProfile;
          if (profile?.country && profile?.currency && profile?.timezone) {
            setDetectedProfile(profile);
            if (!hasCountryPreview) {
              try {
                window.sessionStorage.setItem(
                  GEO_CACHE_KEY,
                  JSON.stringify(profile)
                );
              } catch {
                // ignore
              }
            }
          }
        } catch {
          // keep default IN/INR/IST
        }
      })();

      const fxPromise = (async () => {
        try {
          const cachedRaw = window.sessionStorage.getItem(FX_CACHE_KEY);
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw) as CachedFxSession;
            if (
              parsed?.rates?.INR === 1 &&
              Date.now() - parsed.savedAtMs < FX_CLIENT_TTL_MS
            ) {
              setRates(parsed.rates);
              setFxSource(parsed.source === "live" ? "live" : "fallback");
              return;
            }
          }
        } catch {
          // ignore
        }
        try {
          const res = await fetch("/api/fx", {
            cache: "default",
            signal: AbortSignal.timeout(3000),
          });
          if (!res.ok) return;
          const json = (await res.json()) as {
            rates?: Record<SupportedCurrency, number>;
            source?: FxSource;
            updatedAt?: string;
          };
          if (json?.rates && typeof json.rates.USD === "number" && json.rates.USD > 0) {
            setRates(json.rates);
            const src: FxSource = json.source === "live" ? "live" : "fallback";
            setFxSource(src);
            try {
              const payload: CachedFxSession = {
                rates: json.rates,
                source: src,
                updatedAt: json.updatedAt ?? new Date().toISOString(),
                savedAtMs: Date.now(),
              };
              window.sessionStorage.setItem(FX_CACHE_KEY, JSON.stringify(payload));
            } catch {
              // ignore
            }
          }
        } catch {
          // keep fallback rates
        }
      })();

      await Promise.all([geoPromise, fxPromise]);
    };

    void loadGeoAndFx();
  }, [showNotice]);

  const isWatched = useCallback(
    (slug: string) => watchedSlugs.includes(normalizeSlug(slug)),
    [watchedSlugs]
  );

  const addWatched = useCallback((slug: string) => {
    const clean = normalizeSlug(slug);
    if (!clean) return;
    setWatchedSlugs((prev) => {
      if (prev.includes(clean)) return prev;
      const next = [clean, ...prev];
      if (prev.length === 0) {
        setViewScopeState("personal");
      }
      return next;
    });
  }, []);

  const toggleWatch = useCallback((slug: string) => {
    const clean = normalizeSlug(slug);
    if (!clean) return;
    setWatchedSlugs((prev) => {
      const exists = prev.includes(clean);
      if (exists) {
        const next = prev.filter((s) => s !== clean);
        if (next.length === 0) {
          setViewScopeState("all");
        }
        return next;
      }
      const next = [clean, ...prev];
      if (prev.length === 0) {
        setViewScopeState("personal");
      }
      return next;
    });
  }, []);

  const setPersonalTarget = useCallback(
    (
      slug: string,
      targetAmount: number | null,
      routeCurrency?: string | null
    ) => {
      const clean = normalizeSlug(slug);
      if (!clean) return;
      const bounds = getTargetBoundsForCurrency(routeCurrency ?? "INR");
      setPersonalTargets((prev) => {
        const next = { ...prev };
        if (
          targetAmount === null ||
          !Number.isFinite(targetAmount) ||
          targetAmount < bounds.min ||
          targetAmount > bounds.max
        ) {
          delete next[clean];
        } else {
          next[clean] = Math.round(targetAmount);
        }
        return next;
      });
    },
    []
  );

  const getPersonalTarget = useCallback(
    (slug: string): number | null => {
      const val = personalTargets[normalizeSlug(slug)];
      return typeof val === "number" ? val : null;
    },
    [personalTargets]
  );

  const setViewScope = useCallback((scope: ViewScope) => {
    setViewScopeState(scope);
  }, []);

  const setRegionPreference = useCallback(
    (preset: RegionPreset) => {
      setQueryPreviewActive(false);
      setRegionOverride({
        country: preset.country,
        currency: preset.currency,
        timezone: preset.timezone,
        timezoneLabel: preset.timezoneLabel,
        countryName: preset.countryName,
      });
      showNotice(`Region set to ${preset.shortLabel} (${preset.currency})`);
    },
    [showNotice]
  );

  const resetRegionToAuto = useCallback(() => {
    setQueryPreviewActive(false);
    setRegionOverride(null);
    showNotice(
      `Using auto-detected region: ${detectedProfile.countryName} (${detectedProfile.currency})`
    );
  }, [detectedProfile.countryName, detectedProfile.currency, showNotice]);

  const clearAllLocalData = useCallback(() => {
    skipNextPersistRef.current = true;
    setQueryPreviewActive(false);
    setWatchedSlugs([]);
    setPersonalTargets({});
    setRegionOverride(null);
    setViewScopeState("all");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem("al_guide_seen");
      window.localStorage.removeItem("al_checkout_notice_seen");
    } catch {
      // Ignore storage restrictions
    }
    try {
      window.sessionStorage.removeItem("al_intro_seen");
      window.sessionStorage.removeItem(GEO_CACHE_KEY);
      window.sessionStorage.removeItem(FX_CACHE_KEY);
    } catch {
      // Ignore storage restrictions
    }
    try {
      document.cookie = "al_intro_seen=; path=/; max-age=0; SameSite=Lax";
    } catch {
      // Ignore cookie restrictions
    }
  }, []);

  // Active region: ?country= preview takes priority during preview session, otherwise user override, otherwise detected geo
  const effectiveRegion = useMemo(() => {
    if (!queryPreviewActive && regionOverride) {
      const preset = REGION_PRESETS.find(
        (p) =>
          p.country === regionOverride.country &&
          p.currency === regionOverride.currency
      );
      return {
        country: regionOverride.country,
        countryName:
          regionOverride.countryName ??
          preset?.countryName ??
          regionOverride.country,
        currency: regionOverride.currency,
        timezone: regionOverride.timezone,
        timezoneShort:
          regionOverride.timezoneLabel ??
          preset?.timezoneLabel ??
          deriveTimezoneLabel(regionOverride.timezone, "IST"),
      };
    }

    const tzShort =
      detectedProfile.timezoneLabel === "GMT/BST"
        ? deriveTimezoneLabel(detectedProfile.timezone, "GMT")
        : detectedProfile.timezoneLabel ||
          deriveTimezoneLabel(detectedProfile.timezone, "IST");

    return {
      country: detectedProfile.country,
      countryName: detectedProfile.countryName,
      currency: detectedProfile.currency,
      timezone: detectedProfile.timezone,
      timezoneShort: tzShort,
    };
  }, [queryPreviewActive, regionOverride, detectedProfile]);

  const formatFare = useCallback(
    (amountInr: number) =>
      formatMoney(amountInr, effectiveRegion.currency, rates),
    [effectiveRegion.currency, rates]
  );

  const convertRouteAmount = useCallback(
    (amountLocal: number, sourceCurrency?: string | null) =>
      convertCurrency(
        amountLocal,
        sourceCurrency ?? "INR",
        effectiveRegion.currency,
        rates
      ),
    [effectiveRegion.currency, rates]
  );

  const formatRouteFare = useCallback(
    (amountLocal: number, sourceCurrency?: string | null) => {
      const from = String(sourceCurrency ?? "INR").trim().toUpperCase() || "INR";
      if (from === effectiveRegion.currency) {
        return formatNativePrice(amountLocal, from);
      }
      const converted = convertCurrency(
        amountLocal,
        from,
        effectiveRegion.currency,
        rates
      );
      return formatNativePrice(converted, effectiveRegion.currency);
    },
    [effectiveRegion.currency, rates]
  );

  const formatTime = useCallback(
    (iso: string | Date) =>
      formatLocalClock(
        iso,
        effectiveRegion.timezone,
        effectiveRegion.timezoneShort
      ),
    [effectiveRegion.timezone, effectiveRegion.timezoneShort]
  );

  const formatDateTime = useCallback(
    (iso: string | null | undefined) =>
      formatLocalDateTime(
        iso,
        effectiveRegion.timezone,
        effectiveRegion.timezoneShort
      ),
    [effectiveRegion.timezone, effectiveRegion.timezoneShort]
  );

  const copyWatchlistShareUrl = useCallback(async (): Promise<boolean> => {
    if (watchedSlugs.length === 0) return false;
    const shareUrl = `${CANONICAL_APP_URL}/?watch=${watchedSlugs.join(",")}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showNotice("Shareable watchlist link copied");
      return true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = shareUrl;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
        showNotice("Shareable watchlist link copied");
        return true;
      } catch {
        return false;
      }
    }
  }, [watchedSlugs, showNotice]);

  const activeRegionKey = getRegionKey(effectiveRegion.country);
  const activeRegionProfile = REGION_PROFILES[activeRegionKey];

  const value = useMemo<PersonalizationContextValue>(
    () => ({
      hasHydrated,
      watchedSlugs,
      personalTargets,
      isWatched,
      toggleWatch,
      addWatched,
      setPersonalTarget,
      getPersonalTarget,
      viewScope: watchedSlugs.length > 0 ? viewScope : "all",
      setViewScope,
      hasPersonalWatchlist: watchedSlugs.length > 0,
      country: effectiveRegion.country,
      countryName: effectiveRegion.countryName,
      regionKey: activeRegionKey,
      regionProfile: activeRegionProfile,
      detectedCountry: detectedProfile.country,
      detectedCountryName: detectedProfile.countryName,
      currency: effectiveRegion.currency,
      timezone: effectiveRegion.timezone,
      timezoneShort: effectiveRegion.timezoneShort,
      rates,
      fxSource,
      isConvertedCurrency: effectiveRegion.currency !== "INR",
      isManualRegion: !queryPreviewActive && regionOverride !== null,
      setRegionPreference,
      resetRegionToAuto,
      formatFare,
      formatRouteFare,
      convertRouteAmount,
      formatTime,
      formatDateTime,
      copyWatchlistShareUrl,
      showNotice,
      clearAllLocalData,
    }),
    [
      hasHydrated,
      watchedSlugs,
      personalTargets,
      isWatched,
      toggleWatch,
      addWatched,
      setPersonalTarget,
      getPersonalTarget,
      viewScope,
      setViewScope,
      effectiveRegion,
      activeRegionKey,
      activeRegionProfile,
      detectedProfile.country,
      detectedProfile.countryName,
      rates,
      fxSource,
      queryPreviewActive,
      regionOverride,
      setRegionPreference,
      resetRegionToAuto,
      formatFare,
      formatRouteFare,
      convertRouteAmount,
      formatTime,
      formatDateTime,
      copyWatchlistShareUrl,
      showNotice,
      clearAllLocalData,
    ]
  );

  return (
    <PersonalizationContext.Provider value={value}>
      {children}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)]"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E6C999]/30 bg-[#18120E]/95 backdrop-blur-md px-4 py-2 text-xs font-medium text-[#F6F1E9] shadow-[0_14px_40px_rgba(0,0,0,0.7)]">
            {toastMsg.toLowerCase().includes("copied") ? (
              <Check className="h-3.5 w-3.5 text-[#34D399] shrink-0" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-[#E6C999] shrink-0" />
            )}
            <span className="truncate">{toastMsg}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              aria-label="Dismiss notification"
              className="ml-1 text-[#74685C] hover:text-[#F6F1E9]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}
    </PersonalizationContext.Provider>
  );
}

export function usePersonalization(): PersonalizationContextValue {
  const ctx = useContext(PersonalizationContext);
  if (!ctx) {
    throw new Error(
      "usePersonalization must be used within a PersonalizationProvider"
    );
  }
  return ctx;
}
