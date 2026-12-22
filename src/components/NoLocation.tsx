"use client";

import React, { useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { geocode, PLACE_LOOKUP_FAILED, PLACE_NOT_FOUND } from "@/lib/geocode";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function NoLocation() {
  const { requestLocation, setManualLocation, locationError, locationLoading } = useApp();
  const [query, setQuery] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setGeocoding(true);
    setError(null);
    try {
      const r = await geocode(query.trim());
      if (r) setManualLocation(r);
      else setError(PLACE_NOT_FOUND);
    } catch {
      setError(PLACE_LOOKUP_FAILED);
    }
    setGeocoding(false);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 gap-6 text-center">
      <div className="text-6xl">🌙</div>
      <div>
        <h1 className="text-xl font-bold text-white mb-2">Find the Moon</h1>
        <p className="text-sm text-white/70 max-w-xs">
          See where it is right now, when it rises, and how high it gets tonight.
          It depends on where you&apos;re standing, so start with your location.
        </p>
      </div>

      <Button onClick={requestLocation} disabled={locationLoading} size="lg" className="w-full max-w-xs">
        <Navigation className="w-5 h-5" />
        {locationLoading ? "Getting location…" : "Use My Location"}
      </Button>

      {locationError && (
        <p role="alert" className="text-xs text-red-400 max-w-xs">{locationError}</p>
      )}

      <div className="w-full max-w-xs">
        <div className="flex items-center gap-3 my-1">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-xs text-white/60">or</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>
        <form onSubmit={handleSearch} className="flex gap-2 mt-3">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a town or address…"
            aria-label="Town or address"
            disabled={geocoding}
          />
          <Button type="submit" disabled={geocoding || !query.trim()} aria-label="Search for this location">
            {geocoding ? "…" : <MapPin className="w-4 h-4" />}
          </Button>
        </form>
        {error && <p role="alert" className="text-xs text-red-400 mt-2">{error}</p>}
      </div>

      <p className="text-xs text-white/60 max-w-xs">
        Free, with no account. Your location stays on this device. If you type a
        place, only that name goes to OpenStreetMap to look it up.
      </p>
    </div>
  );
}
