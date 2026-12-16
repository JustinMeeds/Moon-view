import { describe, it, expect } from "vitest";
import { getSunDay, getSunPosition, sunPhaseAt } from "../sun";
// Tests run with TZ=UTC, so use Greenwich: its local solar day matches the UTC calendar day.
const GREENWICH = { lat: 51.48, lng: 0 };

const TROMSO = { lat: 69.65, lng: 18.96 };

describe("getSunDay", () => {
  it("orders the light windows through an ordinary day", () => {
    const d = getSunDay(new Date("2026-06-21T12:00:00Z"), GREENWICH);
    const seq = [
      d.dawn, d.blueMorning.end, d.sunrise, d.goldenMorning.end,
      d.solarNoon, d.goldenEvening.start, d.sunset, d.goldenEvening.end, d.dusk,
    ].map((x) => x!.getTime());
    // dawn starts blue hour, golden starts at −4°, sunrise in golden, golden ends at +6°...
    for (let i = 1; i < seq.length; i++) expect(seq[i]).toBeGreaterThan(seq[i - 1]);
    expect(d.blueMorning.start).toEqual(d.dawn);
    expect(d.goldenMorning.start).toEqual(d.blueMorning.end);
    expect(d.blueEvening.start).toEqual(d.goldenEvening.end);
    // ~16h38m of daylight at Greenwich on the June solstice
    expect(d.dayLengthMs! / 3_600_000).toBeGreaterThan(16.5);
    expect(d.dayLengthMs! / 3_600_000).toBeLessThan(16.8);
    expect(d.noonAltitudeDeg!).toBeGreaterThan(61);
    expect(d.alwaysUp || d.alwaysDown).toBe(false);
  });

  it("window edges sit at the stated altitudes", () => {
    const d = getSunDay(new Date("2026-03-20T12:00:00Z"), GREENWICH);
    expect(getSunPosition(d.goldenMorning.start!, GREENWICH).altitudeDeg).toBeCloseTo(-4, 0);
    expect(getSunPosition(d.goldenEvening.start!, GREENWICH).altitudeDeg).toBeCloseTo(6, 0);
    expect(getSunPosition(d.blueEvening.end!, GREENWICH).altitudeDeg).toBeCloseTo(-6, 0);
  });

  it("reports polar night and midnight sun", () => {
    const winter = getSunDay(new Date("2026-12-21T12:00:00Z"), TROMSO);
    expect(winter.sunrise).toBeNull();
    expect(winter.alwaysDown).toBe(true);
    expect(winter.dayLengthMs).toBeNull();
    const summer = getSunDay(new Date("2026-06-21T12:00:00Z"), TROMSO);
    expect(summer.sunrise).toBeNull();
    expect(summer.alwaysUp).toBe(true);
  });
});

describe("sunPhaseAt", () => {
  it("maps altitude bands", () => {
    expect(sunPhaseAt(30)).toBe("day");
    expect(sunPhaseAt(6)).toBe("day");
    expect(sunPhaseAt(2)).toBe("golden");
    expect(sunPhaseAt(-4)).toBe("golden");
    expect(sunPhaseAt(-5)).toBe("blue");
    expect(sunPhaseAt(-7)).toBe("night");
  });
});
