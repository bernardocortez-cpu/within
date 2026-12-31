import { validateSet } from "../strength/model";
import {
  entryNutrients,
  validDateKey,
  validateFood,
  validateNutritionSettings,
} from "../nutrition/model";
import {
  CYCLE_ACTS, CYCLE_DISCHARGE, CYCLE_DRIVE, CYCLE_MOODS, CYCLE_OTHER, CYCLE_OVULATION_TEST,
  CYCLE_PILL, CYCLE_PREGNANCY_TEST, CYCLE_SEX, CYCLE_SYMPTOMS, type WellnessDocument,
} from "./model";
/** `size` is the length of the document as JSON, for a caller that already has it. */
export function validWellnessDocument(
  value: unknown,
  owner: string,
  id: string,
  size?: number,
): value is WellnessDocument {
  try {
    if (!value || typeof value !== "object") return false;
    const d = value as WellnessDocument;
    if (
      d.owner !== owner ||
      d.id !== id ||
      d.version !== 1 ||
      !Number.isFinite(d.updatedAt) ||
      (d.deletedAt !== null && !Number.isFinite(d.deletedAt)) ||
      (size ?? JSON.stringify(value).length) > 1000000
    )
      return false;
    const x = d.data;
    switch (d.kind) {
      case "food":
        validateFood(x as never);
        return true;
      case "meal": {
        const e = x as import("../nutrition/model").FoodEntry;
        if (
          !validDateKey(e.date) ||
          !["breakfast", "lunch", "dinner", "snacks"].includes(e.meal)
        )
          return false;
        entryNutrients(e);
        return true;
      }
      case "nutrition-settings":
        validateNutritionSettings(x as never);
        return true;
      case "water": {
        const e = x as import("../nutrition/model").WaterEntry;
        return (
          validDateKey(e.date) &&
          Number.isFinite(e.amountMl) &&
          e.amountMl > 0 &&
          e.amountMl <= 20000
        );
      }
      case "weight": {
        const e = x as import("../nutrition/model").WeightEntry;
        return (
          validDateKey(e.date) &&
          Number.isFinite(e.kg) &&
          e.kg >= 20 &&
          e.kg <= 400
        );
      }
      case "body-day": {
        const e = x as import("../health/types").HealthDay;
        const inRange = (v: number | null, lo: number, hi: number) => v === null || (Number.isFinite(v) && v >= lo && v <= hi);
        return (
          validDateKey(e.date) &&
          e.source === "healthkit" &&
          inRange(e.hrv, 1, 400) && inRange(e.restingHr, 20, 250) && inRange(e.respRate, 3, 60) && inRange(e.spo2, 50, 100) &&
          inRange(e.sleepHr, 20, 250) && inRange(e.steps, 0, 200000) && inRange(e.activeKcal, 0, 20000) &&
          inRange(e.activeMin, 0, 1440) && inRange(e.maxHr, 20, 260) &&
          (e.zones === null || (Array.isArray(e.zones) && e.zones.length === 5 && e.zones.every((m) => Number.isFinite(m) && m >= 0 && m <= 1440))) &&
          (e.wristTemp == null || (Number.isFinite(e.wristTemp) && e.wristTemp >= 20 && e.wristTemp <= 45)) &&
          (e.intraday == null || (Array.isArray(e.intraday) && e.intraday.length <= 48 && e.intraday.every((b) =>
            Number.isFinite(b.m) && b.m >= 0 && b.m < 1440 && typeof b.still === "boolean" && inRange(b.hrv, 1, 400) && inRange(b.hr, 20, 250)))) &&
          Array.isArray(e.workouts) && e.workouts.length <= 30 &&
          e.workouts.every((w) => typeof w.name === "string" && w.name.length <= 60 && Number.isFinite(w.minutes) && w.minutes >= 0 && w.minutes <= 1440 && Number.isFinite(w.kcal) && w.kcal >= 0 && w.kcal <= 20000 && (w.startMin === undefined || (Number.isFinite(w.startMin) && w.startMin >= 0 && w.startMin < 1440))) &&
          (e.sleep === null || (
            Number.isFinite(e.sleep.startClock) && e.sleep.startClock >= 0 && e.sleep.startClock < 1440 && Number.isFinite(e.sleep.endMs) &&
            Array.isArray(e.sleep.segments) && e.sleep.segments.length <= 500 &&
            e.sleep.segments.every((g) => ["awake", "rem", "light", "deep"].includes(g.stage) && Number.isFinite(g.minutes) && g.minutes > 0 && g.minutes <= 1440)
          ))
        );
      }
      case "cycle-day": {
        const e = x as import("./model").CycleDay;
        // A value from a fixed list, or nothing; and lists of them without repeats.
        const one = (v: unknown, values: readonly string[]) => v == null || values.includes(v as string);
        const many = (v: unknown, values: readonly string[]) =>
          Array.isArray(v) && v.length <= values.length && new Set(v).size === v.length && v.every((i) => values.includes(i));
        return (
          validDateKey(e.date) &&
          (e.flow === null || ["spotting", "light", "medium", "heavy", "unspecified"].includes(e.flow)) &&
          many(e.symptoms, CYCLE_SYMPTOMS) &&
          (e.moods === undefined || many(e.moods, CYCLE_MOODS)) &&
          (e.acts === undefined || many(e.acts, CYCLE_ACTS)) &&
          (e.other === undefined || many(e.other, CYCLE_OTHER)) &&
          one(e.sex, CYCLE_SEX) && one(e.drive, CYCLE_DRIVE) && one(e.discharge, CYCLE_DISCHARGE) &&
          one(e.pregnancyTest, CYCLE_PREGNANCY_TEST) && one(e.ovulationTest, CYCLE_OVULATION_TEST) && one(e.pill, CYCLE_PILL) &&
          typeof e.note === "string" && e.note.length <= 500 &&
          (e.source === "manual" || e.source === "healthkit")
        );
      }
      case "cycle-settings": {
        const e = x as import("./model").CycleSettings;
        const days = (v: number | null, lo: number, hi: number) => v === null || (Number.isInteger(v) && v >= lo && v <= hi);
        return (
          typeof e.enabled === "boolean" && typeof e.healthImport === "boolean" &&
          Number.isFinite(e.consentAt) && e.consentAt > 0 &&
          days(e.cycleDays, 15, 60) && days(e.periodDays, 1, 14) &&
          (e.pillReminder == null || (typeof e.pillReminder === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.pillReminder))) &&
          (e.periodReminder === undefined || typeof e.periodReminder === "boolean")
        );
      }
      case "exercise": {
        const e = x as import("../strength/model").Exercise;
        return (
          typeof e.id === "string" &&
          typeof e.name === "string" &&
          e.name.trim().length > 0 &&
          e.name.length <= 150 &&
          typeof e.muscle === "string" &&
          typeof e.equipment === "string" &&
          ["load-reps", "reps", "time", "distance-time"].includes(e.mode)
        );
      }
      case "routine": {
        const s = x as import("../strength/model").Routine;
        if (
          typeof s.name !== "string" ||
          !s.name.trim() ||
          s.name.length > 150 ||
          !Array.isArray(s.exercises) ||
          s.exercises.length > 100
        )
          return false;
        return s.exercises.every(
          (e) =>
            e &&
            typeof e.id === "string" &&
            typeof e.notes === "string" &&
            e.notes.length <= 2000 &&
            typeof e.superset === "string" &&
            e.superset.length <= 30 &&
            Number.isFinite(e.restSec) &&
            e.restSec >= 0 &&
            e.restSec <= 3600 &&
            e.exercise &&
            typeof e.exercise.id === "string" &&
            typeof e.exercise.name === "string" &&
            ["load-reps", "reps", "time", "distance-time"].includes(
              e.exercise.mode,
            ) &&
            Array.isArray(e.sets) &&
            e.sets.length <= 100 &&
            e.sets.every((set) => {
              if (
                !set ||
                typeof set.id !== "string" ||
                typeof set.completed !== "boolean" ||
                typeof set.warmup !== "boolean"
              )
                return false;
              for (const key of [
                "loadKg",
                "reps",
                "seconds",
                "distanceM",
                "rpe",
              ] as const)
                if (
                  set[key] !== null &&
                  (!Number.isFinite(set[key]) || set[key]! < 0)
                )
                  return false;
              if (set.completed) validateSet(e.exercise.mode, set);
              return true;
            }),
        );
      }
      default:
        return false;
    }
  } catch {
    return false;
  }
}
