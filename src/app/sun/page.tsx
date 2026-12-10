"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Sun, Sunrise, Sunset, Camera } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getSunDay, getSunPosition, sunPhaseAt, SunPhase, TimeWindow } from "@/lib/sun";
import { formatAltitude, formatDateLabel, formatDeg, formatDuration, formatTime } from "@/lib/utils";
import { LocationBar } from "@/components/LocationBar";
import { NoLocation } from "@/components/NoLocation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const PHASE_LABEL: Record<SunPhase, string> = {
  day: "Daylight",
  golden: "Golden hour",
  blue: "Blue hour",
  night: "Night",
};

// Day-mode and night-mode (red) colours for each light phase in the timeline bar
const PHASE_COLOR: Record<SunPhase, [string, string]> = {
  day:    ["#38bdf8", "rgba(200,40,0,0.55)"],
  golden: ["#f59e0b", "rgba(230,60,0,0.85)"],
  blue:   ["#4f46e5", "rgba(140,20,0,0.6)"],
  night:  ["#0f172a", "rgba(40,0,0,0.9)"],
};

export default function SunPage() {
  const { location, preferences, requestLocation, dayOffset, setDayOffset } = useApp();
  const { use24h, useCardinal, nightMode } = preferences;
  const now = useNow();

  useEffect(() => {
    if (!location) requestLocation();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const isToday = dayOffset === 0;
  const displayDate = useMemo(() => {
    if (isToday) return now;
    const d = new Date(now);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(12, 0, 0, 0);
    return d;
  }, [now, dayOffset, isToday]);

  const dayKey = displayDate.toDateString();
  const sunDay = useMemo(
    () => (location ? getSunDay(displayDate, location) : null),
    // Recompute when the calendar day or location changes, not every tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dayKey, location]
  );

  // 10-minute samples across the local day, for the light timeline
  const timeline = useMemo(() => {
    if (!location) return [];
    const start = new Date(displayDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const out: { t: Date; phase: SunPhase }[] = [];
    for (let t = start.getTime(); t < end.getTime(); t += 10 * 60_000) {
      const d = new Date(t);
      out.push({ t: d, phase: sunPhaseAt(getSunPosition(d, location).altitudeDeg) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayKey, location]);

  if (!location || !sunDay) return <NoLocation />;

  const pos = getSunPosition(isToday ? now : displayDate, location);
  const phaseNow = sunPhaseAt(pos.altitudeDeg);

  const dayLabel =
    isToday ? "Today" : dayOffset === 1 ? "Tomorrow" : dayOffset === -1 ? "Yesterday" : formatDateLabel(displayDate);

  const t = (d: Date | null) => (d ? formatTime(d, use24h) : "—");
  const windowText = (w: TimeWindow) =>
    w.start && w.end ? `${t(w.start)} – ${t(w.end)}` : w.start ? `from ${t(w.start)}` : w.end ? `until ${t(w.end)}` : "None today";

  // Next light change, today only
  const upcoming = isToday
    ? ([
        { at: sunDay.goldenMorning.start, label: "Morning golden hour" },
        { at: sunDay.sunrise, label: "Sunrise" },
        { at: sunDay.goldenMorning.end, label: "Golden hour ends" },
        { at: sunDay.goldenEvening.start, label: "Evening golden hour" },
        { at: sunDay.sunset, label: "Sunset" },
        { at: sunDay.blueEvening.end, label: "Blue hour ends" },
      ].filter((e) => e.at && e.at > now) as { at: Date; label: string }[]).sort((a, b) => a.at.getTime() - b.at.getTime())[0]
    : undefined;

  const accent = nightMode ? "text-[#ff3300]" : "text-amber-400";
  const dayStartMs = timeline[0]?.t.getTime() ?? 0;
  const nowPct = isToday && timeline.length ? ((now.getTime() - dayStartMs) / 86_400_000) * 100 : null;

  return (
    <div className="px-4 pt-2 space-y-5">
      <LocationBar />

      {/* Date navigator (shared with the Now tab) */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => setDayOffset(dayOffset - 1)} className="shrink-0 w-9 h-9" aria-label="Previous day">
          <ChevronLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1 text-center">
          <p className="text-sm font-medium text-white">{dayLabel}</p>
          <p className="text-xs text-white/60">
            {formatDateLabel(displayDate)}{isToday ? ` · ${formatTime(now, use24h)}` : ""}
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setDayOffset(dayOffset + 1)} className="shrink-0 w-9 h-9" aria-label="Next day">
          <ChevronRight className="w-5 h-5" />
        </Button>
      </div>

      {!isToday && (
        <button
          onClick={() => setDayOffset(0)}
          className="w-full text-center text-xs text-indigo-400 hover:text-indigo-300 transition-colors py-0.5 -mt-2"
        >
          ← Back to today
        </button>
      )}

      {/* Hero readout */}
      <div className="space-y-3">
        {isToday ? (
          <Badge variant={phaseNow === "golden" ? "warning" : phaseNow === "day" ? "success" : phaseNow === "blue" ? "default" : "muted"}>
            {PHASE_LABEL[phaseNow]}
          </Badge>
        ) : (
          <Badge variant="default">{dayOffset > 0 ? "Upcoming" : "Past"}</Badge>
        )}
        {isToday && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] text-white/60 uppercase tracking-widest">Direction</p>
              <p className="text-2xl font-bold tracking-tight text-white leading-tight">
                {useCardinal ? `${pos.cardinal} (${formatDeg(pos.azimuthDeg)})` : formatDeg(pos.azimuthDeg)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-white/60 uppercase tracking-widest">Altitude</p>
              <p className={`text-2xl font-bold leading-tight ${pos.isUp ? "text-white" : "text-white/60"}`}>
                {formatAltitude(pos.altitudeDeg)}
              </p>
            </div>
          </div>
        )}
        {upcoming && (
          <p className="text-sm text-white/70">
            <span className={accent}>{upcoming.label}</span> in {formatDuration(upcoming.at.getTime() - now.getTime())}
            <span className="text-white/60"> · {t(upcoming.at)}</span>
          </p>
        )}
      </div>

      {/* Sunrise / Sunset */}
      <Card>
        <CardHeader><CardTitle>{dayLabel}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0">
                <Sunrise className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <p className="text-[10px] text-white/60 uppercase tracking-wide">Sunrise</p>
                <p className="text-base font-semibold text-white">
                  {sunDay.sunrise ? t(sunDay.sunrise) : sunDay.alwaysUp ? "Always up" : sunDay.alwaysDown ? "Always down" : "—"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center shrink-0">
                <Sunset className="w-4 h-4 text-indigo-400" />
              </div>
              <div>
                <p className="text-[10px] text-white/60 uppercase tracking-wide">Sunset</p>
                <p className="text-base font-semibold text-white">
                  {sunDay.sunset ? t(sunDay.sunset) : sunDay.alwaysUp ? "Always up" : sunDay.alwaysDown ? "Always down" : "—"}
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[10px] text-white/60 uppercase tracking-wide">Day length</p>
              <p className="text-white">
                {sunDay.dayLengthMs != null ? formatDuration(sunDay.dayLengthMs) : sunDay.alwaysUp ? "24h" : sunDay.alwaysDown ? "0m" : "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-white/60 uppercase tracking-wide">Solar noon</p>
              <p className="text-white">
                {t(sunDay.solarNoon)}
                {sunDay.noonAltitudeDeg != null && <span className="text-white/60"> · {formatAltitude(sunDay.noonAltitudeDeg)}</span>}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Light timeline */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Light through the day</CardTitle></CardHeader>
        <CardContent>
          <div
            className="relative h-6 w-full rounded-full overflow-hidden flex"
            role="img"
            aria-label={`Light timeline: golden hour ${windowText(sunDay.goldenMorning)} and ${windowText(sunDay.goldenEvening)}`}
          >
            {timeline.map((s) => (
              <div key={s.t.getTime()} className="h-full flex-1" style={{ background: PHASE_COLOR[s.phase][nightMode ? 1 : 0] }} />
            ))}
            {nowPct != null && (
              <div className="absolute top-0 bottom-0 w-0.5 bg-white" style={{ left: `${nowPct}%` }} aria-hidden />
            )}
          </div>
          <div className="flex justify-between text-[10px] text-white/60 mt-1">
            <span>{use24h ? "00:00" : "12 AM"}</span>
            <span>{use24h ? "12:00" : "12 PM"}</span>
            <span>{use24h ? "24:00" : "12 AM"}</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[10px] text-white/60">
            {(["day", "golden", "blue", "night"] as SunPhase[]).map((p) => (
              <span key={p} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ background: PHASE_COLOR[p][nightMode ? 1 : 0] }} />
                {PHASE_LABEL[p]}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Golden & blue hour */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2 pb-2">
          <Camera className={`w-3.5 h-3.5 ${accent}`} />
          <CardTitle>Photo light</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {[
            { label: "Morning blue hour", w: sunDay.blueMorning, dot: "bg-indigo-500" },
            { label: "Morning golden hour", w: sunDay.goldenMorning, dot: "bg-amber-500" },
            { label: "Evening golden hour", w: sunDay.goldenEvening, dot: "bg-amber-500" },
            { label: "Evening blue hour", w: sunDay.blueEvening, dot: "bg-indigo-500" },
          ].map(({ label, w, dot }) => (
            <div key={label} className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full shrink-0 ${nightMode ? "bg-[rgba(220,50,0,0.8)]" : dot}`} />
              <span className="text-white/70">{label}</span>
              <span className="text-white ml-auto tabular-nums">{windowText(w)}</span>
            </div>
          ))}
          <p className="text-[10px] text-white/60 pt-1">
            Golden hour: sun between −4° and +6°. Blue hour: −6° to −4°.
          </p>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-[10px] text-white/60 justify-center pb-2">
        <Sun className="w-3 h-3" /> Civil twilight {t(sunDay.dawn)} – {t(sunDay.dusk)}
      </div>
    </div>
  );
}
