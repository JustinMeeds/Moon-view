/**
 * Regression tests added in the 2026-12 health pass.
 *
 * Reference values: astronomy-engine 2.1.19 itself (SearchRiseSet / Horizon), queried
 * on 2026-12-10 at the pinned instants below, NOT an external almanac. They pin the
 * app's day-window and window-finding logic, not the ephemeris (moon.test.ts covers
 * that against USNO).
 *
 * This file switches the process zone to America/Toronto, because DST only exists in a
 * local zone; the rest of the suite runs in UTC (package.json `TZ=UTC`). Node re-reads
 * process.env.TZ on assignment, and the zone is restored afterwards.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import * as Astronomy from "astronomy-engine";
import { getMoonTimes, buildNightChart } from "../moon";
import { getSunTimes } from "../sun";
import { localDayLengthDays } from "../utils";

const SARNIA = { lat: 42.97, lng: -82.4, label: "Sarnia, ON" };
const LONGYEARBYEN = { lat: 78.22, lng: 15.65, label: "Longyearbyen" };

const MIN = 60_000;
let savedTZ: string | undefined;

beforeAll(() => {
  savedTZ = process.env.TZ;
  process.env.TZ = "America/Toronto";
});
afterAll(() => {
  process.env.TZ = savedTZ;
});

/** Local noon on a Toronto calendar date, built in the local zone. */
const localNoon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const iso = (s: string) => new Date(s).getTime();

describe("local day length across DST (America/Toronto)", () => {
  it("is 25 h on fall-back, 23 h on spring-forward, 24 h otherwise", () => {
    expect(new Date(2026, 10, 1).getTimezoneOffset()).toBe(240); // sanity: zone switched
    expect(localDayLengthDays(new Date(2026, 10, 1))).toBeCloseTo(25 / 24, 10);
    expect(localDayLengthDays(new Date(2026, 2, 8))).toBeCloseTo(23 / 24, 10);
    expect(localDayLengthDays(new Date(2026, 6, 14))).toBe(1);
  });
});

describe("moonrise/set across a DST change, Sarnia ON", () => {
  it("finds the moonrise in the 25th hour of the fall-back day (2026-11-01 23:43 EST)", () => {
    // Before the fix the search window was a fixed 24 h from local midnight, which ends
    // at 23:00 EST on this day, so this rise was reported as 'no moonrise'.
    const t = getMoonTimes(localNoon(2026, 11, 1), SARNIA);
    expect(t.rise).not.toBeNull();
    expect(Math.abs(t.rise!.getTime() - iso("2026-11-02T04:43:38Z"))).toBeLessThan(2 * MIN);
    expect(Math.abs(t.set!.getTime() - iso("2026-11-01T18:47:38Z"))).toBeLessThan(2 * MIN);
  });

  it("does not borrow the next day's rise on the spring-forward day (2026-03-08)", () => {
    const t = getMoonTimes(localNoon(2026, 3, 8), SARNIA);
    expect(t.rise).toBeNull(); // next rise is 2026-03-09 01:25 EDT
    expect(Math.abs(t.set!.getTime() - iso("2026-03-08T13:49:50Z"))).toBeLessThan(2 * MIN);
  });

  it("every event it reports falls inside the local calendar day", () => {
    for (const [y, m, ds] of [[2026, 3, [6, 7, 8, 9, 10]], [2026, 10, [30, 31]], [2026, 11, [1, 2, 3]]] as const) {
      for (const d of ds) {
        const start = new Date(y, m - 1, d).getTime();
        const end = new Date(y, m - 1, d + 1).getTime();
        const t = getMoonTimes(localNoon(y, m, d), SARNIA);
        for (const e of [t.rise, t.set]) {
          if (e) {
            expect(e.getTime()).toBeGreaterThanOrEqual(start);
            expect(e.getTime()).toBeLessThan(end);
          }
        }
      }
    }
  });

  it("sun times keep working across the change", () => {
    const s = getSunTimes(localNoon(2026, 11, 1), SARNIA);
    expect(s.sunrise).not.toBeNull();
    expect(s.sunset).not.toBeNull();
    expect(s.sunset!.getTime()).toBeGreaterThan(s.sunrise!.getTime());
  });
});

describe("polar latitude, Longyearbyen 78.22N", () => {
  it("reports a day the moon never rises as alwaysDown, not as missing data", () => {
    const t = getMoonTimes(localNoon(2026, 1, 14), LONGYEARBYEN);
    expect(t.rise).toBeNull();
    expect(t.set).toBeNull();
    expect(t.alwaysDown).toBe(true);
    expect(t.alwaysUp).toBe(false);
  });

  it("reports a day the moon never sets as alwaysUp", () => {
    const t = getMoonTimes(localNoon(2026, 1, 29), LONGYEARBYEN);
    expect(t.rise).toBeNull();
    expect(t.set).toBeNull();
    expect(t.alwaysUp).toBe(true);
  });

  it("has no best viewing window when the moon stays down all day", () => {
    const n = buildNightChart(localNoon(2026, 1, 14), LONGYEARBYEN);
    expect(n.chartPoints.every((p) => !p.isVisible)).toBe(true);
    expect(n.bestWindowStart).toBeNull();
    expect(n.bestWindowEnd).toBeNull();
  });

  it("spans the whole chart when the moon stays up all day", () => {
    const n = buildNightChart(localNoon(2026, 1, 29), LONGYEARBYEN);
    expect(n.bestWindowStart!.getTime()).toBe(n.chartPoints[0].timestamp);
    expect(n.bestWindowEnd!.getTime()).toBe(n.chartPoints[n.chartPoints.length - 1].timestamp);
  });
});

describe("best viewing window", () => {
  it("runs from moonrise to moonset, to the 15-minute grid, when both fall in the day", () => {
    // 2026-10-30, Sarnia: moonset 13:26 EDT, then rise 22:09 EDT -> the longest
    // contiguous run is the morning one, from local midnight to the set.
    const n = buildNightChart(localNoon(2026, 10, 30), SARNIA);
    const midnight = new Date(2026, 9, 30).getTime();
    expect(n.bestWindowStart!.getTime()).toBe(midnight);
    const set = iso("2026-10-30T17:26:23Z");
    expect(n.bestWindowEnd!.getTime()).toBeLessThanOrEqual(set);
    expect(set - n.bestWindowEnd!.getTime()).toBeLessThan(15 * MIN);
  });

  it("is the longest run above the horizon, by astronomy-engine altitude", () => {
    const date = localNoon(2026, 7, 14);
    const n = buildNightChart(date, SARNIA);
    const obs = new Astronomy.Observer(SARNIA.lat, SARNIA.lng, 0);
    // Every point inside the window is above the horizon...
    for (const p of n.chartPoints) {
      if (p.timestamp >= n.bestWindowStart!.getTime() && p.timestamp <= n.bestWindowEnd!.getTime()) {
        const eq = Astronomy.Equator(Astronomy.Body.Moon, p.time, obs, true, true);
        expect(Astronomy.Horizon(p.time, obs, eq.ra, eq.dec).altitude).toBeGreaterThan(0);
      }
    }
    // ...and no other contiguous run is longer.
    let longest = 0, run = 0;
    for (const p of n.chartPoints) { run = p.isVisible ? run + 1 : 0; longest = Math.max(longest, run); }
    const windowPoints = (n.bestWindowEnd!.getTime() - n.bestWindowStart!.getTime()) / (15 * MIN) + 1;
    expect(windowPoints).toBe(longest);
  });

  it("starts at the first point after moonrise on an evening-rise day", () => {
    // 2026-10-31, Sarnia: set 14:12 EDT, rise 23:26 EDT. Morning run is longer, so the
    // window is the morning; the evening run starts shortly after the rise.
    const n = buildNightChart(localNoon(2026, 10, 31), SARNIA);
    const rise = iso("2026-11-01T03:26:33Z");
    const firstUpAfterRise = n.chartPoints.find((p) => p.timestamp > rise && p.isVisible);
    expect(firstUpAfterRise).toBeDefined();
    // Rise is the refracted upper limb; isVisible is the airless centre above 0 deg, which
    // trails it by roughly 15-20 min at this latitude. Allow one grid step plus that lag.
    expect(firstUpAfterRise!.timestamp - rise).toBeLessThanOrEqual(30 * MIN);
    expect(n.bestWindowEnd!.getTime()).toBeLessThan(rise);
  });
});
