"use client";

import React, { useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { geocode, PLACE_LOOKUP_FAILED, PLACE_NOT_FOUND } from "@/lib/geocode";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function LocationBar() {
  const { location, locationLoading, locationError, requestLocation, setManualLocation } = useApp();
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  const handleGeocode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setGeocoding(true);
    setGeocodeError(null);
    try {
      const result = await geocode(query.trim());
      if (result) {
        setManualLocation(result);
        setEditing(false);
        setQuery("");
      } else {
        setGeocodeError(PLACE_NOT_FOUND);
      }
    } catch {
      setGeocodeError(PLACE_LOOKUP_FAILED);
    }
    setGeocoding(false);
  };

  if (editing) {
    return (
      <div className="space-y-2">
        <form onSubmit={handleGeocode} className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="City name or address…"
            aria-label="City name or address"
            autoFocus
            disabled={geocoding}
          />
          <Button type="submit" size="sm" disabled={geocoding || !query.trim()}>
            {geocoding ? "…" : "Go"}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)} aria-label="Cancel">
            ✕
          </Button>
        </form>
        {geocodeError && <p role="alert" className="text-xs text-red-400 px-1">{geocodeError}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-1">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
        <span className="text-sm text-white/70 truncate">
          {locationLoading
            ? "Getting location…"
            : location?.label ?? "No location set"}
        </span>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={requestLocation}
          title="Use GPS"
          aria-label="Use GPS location"
          className="w-8 h-8"
        >
          <Navigation className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setEditing(true)}
          className="text-xs h-8 px-3"
        >
          Change
        </Button>
      </div>
    </div>
    {/* A refused GPS request was silent once a location existed; say why nothing changed. */}
    {locationError && <p role="status" className="text-xs text-red-400 px-1">{locationError}</p>}
    </div>
  );
}
