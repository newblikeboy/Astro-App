import type { Place } from "./types";

const suggestions = new Map<string, Place[]>();
const suggestionCacheLimit = 32;

/** searchPlaceSuggestions retrieves cancellable trusted locations and reuses a bounded, tab-local cache of successful searches. */
export async function searchPlaceSuggestions(query: string, signal: AbortSignal): Promise<Place[]> {
  if (signal.aborted) throw new DOMException("Search cancelled", "AbortError");
  const text = query.trim().replace(/\s+/g, " ");
  const key = text.toLowerCase();
  const cached = suggestions.get(key);
  if (cached) {
    suggestions.delete(key);
    suggestions.set(key, cached);
    return cached.slice();
  }
  const response = await fetch(`/api/places?q=${encodeURIComponent(text)}`, { signal, credentials: "same-origin" });
  if (!response.ok) throw new Error("Location search unavailable. Try again.");
  const places: unknown = await response.json();
  if (!Array.isArray(places)) throw new Error("Location search unavailable. Try again.");
  if (signal.aborted) throw new DOMException("Search cancelled", "AbortError");
  suggestions.set(key, places as Place[]);
  if (suggestions.size > suggestionCacheLimit) suggestions.delete(suggestions.keys().next().value!);
  return places as Place[];
}
