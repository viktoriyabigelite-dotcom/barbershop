import { describe, expect, it } from "vitest";
import { shopInstant, toMinutes } from "@/lib/time";
import { getAvailableSlots, type BusyBooking, type ExceptionRow, type ScheduleDay, type SlotQuery } from "@/server/booking/slots";

const TUESDAY = "2030-01-15";
const WEDNESDAY = "2030-01-16";
const SUNDAY = "2030-01-20";

/** Каждый день 10:00–20:00, обед 14:00–15:00, воскресенье выходной. */
const schedule: ScheduleDay[] = Array.from({ length: 7 }, (_, weekday) => ({ weekday, isWorking: weekday !== 0, startMin: 600, endMin: 1200, breakStart: 840, breakEnd: 900 }));

const at = (date: string, time: string) => shopInstant(date, toMinutes(time));

function slots(change: Partial<SlotQuery> = {}) {
  return getAvailableSlots({ from: TUESDAY, to: TUESDAY, durationMin: 60, now: at("2030-01-14", "12:00"), audience: "CLIENT", schedule, exceptions: [], bookings: [], ...change });
}
const times = (change: Partial<SlotQuery> = {}) => slots(change).map((slot) => slot.time);
const dates = (change: Partial<SlotQuery> = {}) => [...new Set(slots(change).map((slot) => slot.date))];

function exception(type: ExceptionRow["type"], change: Partial<ExceptionRow> & { hours?: [string, string]; days?: [string, string] } = {}): ExceptionRow {
  const { hours, days = [TUESDAY, TUESDAY], ...rest } = change;
  return { type, status: "APPROVED", dateFrom: new Date(days[0]), dateTo: new Date(days[1]), startMin: hours ? toMinutes(hours[0]) : null, endMin: hours ? toMinutes(hours[1]) : null, ...rest };
}

function booking(from: string, to: string, change: Partial<BusyBooking> = {}): BusyBooking {
  return { status: "CONFIRMED", startsAt: at(TUESDAY, from), endsAt: at(TUESDAY, to), holdExpiresAt: null, ...change };
}

describe("рабочий день и обед", () => {
  it("предлагает время с шагом 15 минут, услуга не задевает обед и конец дня", () => {
    const morning = ["10:00", "10:15", "10:30", "10:45", "11:00", "11:15", "11:30", "11:45", "12:00", "12:15", "12:30", "12:45", "13:00"];
    const evening = ["15:00", "15:15", "15:30", "15:45", "16:00", "16:15", "16:30", "16:45", "17:00", "17:15", "17:30", "17:45", "18:00", "18:15", "18:30", "18:45", "19:00"];
    expect(times()).toEqual([...morning, ...evening]);
  });

  it("возвращает точные моменты начала и конца по Ташкенту", () => {
    expect(slots()[0]).toEqual({ date: TUESDAY, time: "10:00", startsAt: new Date("2030-01-15T05:00:00Z"), endsAt: new Date("2030-01-15T06:00:00Z") });
  });

  it("не предлагает услугу, которая не помещается ни до, ни после обеда", () => {
    expect(times({ durationMin: 300 })).toEqual(["15:00"]);
    expect(times({ durationMin: 315 })).toEqual([]);
  });

  it("начинает с ближайшей четверти часа, если день открывается не ровно", () => {
    const uneven = schedule.map((day) => ({ ...day, startMin: 610 }));
    expect(times({ schedule: uneven })[0]).toBe("10:15");
  });

  it("не предлагает ничего без графика на этот день", () => {
    expect(times({ schedule: [] })).toEqual([]);
  });
});

describe("выходной, отпуск, больничный", () => {
  it("закрывает выходной по графику", () => {
    expect(times({ from: SUNDAY, to: SUNDAY })).toEqual([]);
  });

  it.each(["DAY_OFF", "VACATION", "SICK_LEAVE"] as const)("%s закрывает все дни включительно", (type) => {
    const exceptions = [exception(type, { days: [WEDNESDAY, "2030-01-17"] })];
    expect(dates({ to: "2030-01-18", exceptions })).toEqual([TUESDAY, "2030-01-18"]);
  });

  it.each(["REQUESTED", "REJECTED"] as const)("исключение со статусом %s ничего не меняет", (status) => {
    expect(times({ exceptions: [exception("VACATION", { status })] })).toEqual(times());
  });
});

describe("особые часы", () => {
  it("заменяют обычный график, обед остаётся", () => {
    expect(times({ exceptions: [exception("CUSTOM_HOURS", { hours: ["13:00", "16:15"] })] })).toEqual(["13:00", "15:00", "15:15"]);
  });

  it("могут начаться раньше и закончиться позже обычного", () => {
    const result = times({ exceptions: [exception("CUSTOM_HOURS", { hours: ["08:00", "22:00"] })] });
    expect([result[0], result.at(-1)]).toEqual(["08:00", "21:00"]);
  });

  it("открывают выходной", () => {
    const exceptions = [exception("CUSTOM_HOURS", { days: [SUNDAY, SUNDAY], hours: ["11:00", "12:30"] })];
    expect(times({ from: SUNDAY, to: SUNDAY, exceptions })).toEqual(["11:00", "11:15", "11:30"]);
  });

  it.each(["DAY_OFF", "VACATION", "SICK_LEAVE"] as const)("%s важнее особых часов", (type) => {
    expect(times({ exceptions: [exception("CUSTOM_HOURS", { hours: ["10:00", "20:00"] }), exception(type)] })).toEqual([]);
  });
});

describe("дополнительный перерыв", () => {
  it("убирает время, которое его задевает, и разрешает встык", () => {
    const result = times({ exceptions: [exception("EXTRA_BREAK", { hours: ["16:00", "17:00"] })] });
    expect(result.filter((time) => time >= "15:00" && time <= "17:15")).toEqual(["15:00", "17:00", "17:15"]);
  });

  it("действует только в свой день", () => {
    const exceptions = [exception("EXTRA_BREAK", { hours: ["10:00", "20:00"] })];
    expect(dates({ to: WEDNESDAY, exceptions })).toEqual([WEDNESDAY]);
  });
});

describe("занятое время", () => {
  it("убирает пересечения с записью и разрешает встык", () => {
    const result = times({ bookings: [booking("11:00", "12:00")] });
    expect(result.filter((time) => time < "12:30")).toEqual(["10:00", "12:00", "12:15"]);
  });

  it("неоплаченная бронь держит время до истечения срока", () => {
    const now = at("2030-01-14", "12:00");
    const hold = (ms: number) => times({ now, bookings: [booking("11:00", "12:00", { status: "PENDING", holdExpiresAt: new Date(now.getTime() + ms) })] });
    expect(hold(1)).not.toContain("11:00");
    expect(hold(0)).toContain("11:00");
    expect(hold(-1)).toContain("11:00");
  });

  it.each(["CANCELLED", "EXPIRED", "COMPLETED", "NO_SHOW"] as const)("запись со статусом %s время не занимает", (status) => {
    expect(times({ bookings: [booking("11:00", "12:00", { status })] })).toEqual(times());
  });
});

describe("границы дня и периода", () => {
  it("работает до полуночи и не переходит на следующий день", () => {
    const late = schedule.map((day) => ({ ...day, startMin: 1320, endMin: 1440, breakStart: null, breakEnd: null }));
    const result = slots({ schedule: late });
    expect(result.map((slot) => slot.time)).toEqual(["22:00", "22:15", "22:30", "22:45", "23:00"]);
    expect(result.at(-1)?.endsAt).toEqual(at(WEDNESDAY, "00:00"));
  });

  it("запись через полночь занимает время в обоих днях", () => {
    const allDay = schedule.map((day) => ({ ...day, startMin: 0, endMin: 1440, breakStart: null, breakEnd: null }));
    const night = booking("23:30", "23:45", { endsAt: at(WEDNESDAY, "00:30") });
    const result = slots({ to: WEDNESDAY, schedule: allDay, bookings: [night] });
    expect(result.filter((slot) => slot.date === TUESDAY).at(-1)?.time).toBe("22:30");
    expect(result.find((slot) => slot.date === WEDNESDAY)?.time).toBe("00:30");
  });

  it("определяет сегодняшний день по Ташкенту, а не по UTC", () => {
    // 20:00 UTC 14 января: в Ташкенте уже 01:00 15 января.
    const now = new Date("2030-01-14T20:00:00Z");
    expect(dates({ from: "2030-01-14", now })).toEqual([TUESDAY]);
  });

  it("клиенту нужен запас 30 минут, ровно 30 подходит", () => {
    expect(times({ now: at(TUESDAY, "10:30") })[0]).toBe("11:00");
    expect(times({ now: new Date(at(TUESDAY, "10:30").getTime() + 1) })[0]).toBe("11:15");
  });

  it("клиент видит 30 дней вперёд, администратор дальше", () => {
    const period = { from: "2030-02-13", to: "2030-02-14" };
    expect(dates(period)).toEqual(["2030-02-13"]);
    expect(dates({ ...period, audience: "STAFF" })).toEqual(["2030-02-13", "2030-02-14"]);
  });

  it("администратор записывает без запаса, но не в прошлое", () => {
    expect(times({ now: at(TUESDAY, "10:30"), audience: "STAFF" })[0]).toBe("10:30");
    expect(times({ now: at(WEDNESDAY, "09:00"), audience: "STAFF" })).toEqual([]);
  });
});
