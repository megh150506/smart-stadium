import {
  STANDS,
  genSeats,
  computeOccupancy,
  bookSeatSafely,
  computeRevenue,
  validateStadiumForm,
  validateEventForm,
} from "./stadiumLogic";

describe("genSeats", () => {
  test("generates the exact seat count implied by the stand configuration", () => {
    const seats = genSeats("st1");
    const expectedTotal = STANDS.reduce((sum, s) => sum + s.rows * s.seatsPerRow, 0);
    expect(seats.length).toBe(expectedTotal);
  });

  test("every seat has a unique id", () => {
    const seats = genSeats("st1");
    const ids = new Set(seats.map((s) => s.id));
    expect(ids.size).toBe(seats.length);
  });

  test("is deterministic for the same stadium id (stable demo data)", () => {
    expect(genSeats("st1")).toEqual(genSeats("st1"));
  });

  test("only produces 'available' or 'booked' statuses", () => {
    const statuses = new Set(genSeats("st2").map((s) => s.status));
    expect([...statuses].every((s) => s === "available" || s === "booked")).toBe(true);
  });
});

describe("computeOccupancy", () => {
  test("returns zeros for an empty seat list", () => {
    expect(computeOccupancy([])).toEqual({ total: 0, booked: 0, available: 0, pct: 0 });
  });

  test("counts booked vs available correctly", () => {
    const seats = [
      { status: "booked" }, { status: "booked" }, { status: "available" }, { status: "available" },
    ];
    expect(computeOccupancy(seats)).toEqual({ total: 4, booked: 2, available: 2, pct: 50 });
  });

  test("rounds percentage to nearest whole number", () => {
    const seats = [{ status: "booked" }, { status: "available" }, { status: "available" }];
    expect(computeOccupancy(seats).pct).toBe(33); // 1/3 -> 33%
  });
});

describe("bookSeatSafely", () => {
  const baseSeats = [
    { id: "a", status: "available" },
    { id: "b", status: "booked" },
  ];

  test("books an available seat and returns a new array (immutability)", () => {
    const result = bookSeatSafely(baseSeats, "a");
    expect(result).not.toBeNull();
    expect(result.find((s) => s.id === "a").status).toBe("booked");
    // original array must be untouched
    expect(baseSeats.find((s) => s.id === "a").status).toBe("available");
  });

  test("refuses to double-book an already-booked seat", () => {
    const result = bookSeatSafely(baseSeats, "b");
    expect(result).toBeNull();
  });

  test("returns null for a seat id that doesn't exist", () => {
    expect(bookSeatSafely(baseSeats, "does-not-exist")).toBeNull();
  });
});

describe("computeRevenue", () => {
  test("sums booking prices", () => {
    expect(computeRevenue([{ price: 1500 }, { price: 3200 }])).toBe(4700);
  });

  test("returns 0 for no bookings", () => {
    expect(computeRevenue([])).toBe(0);
  });
});

describe("validateStadiumForm", () => {
  test("accepts a valid form", () => {
    expect(validateStadiumForm({ name: "Wankhede", city: "Mumbai", capacity: "33000" }).valid).toBe(true);
  });

  test("rejects missing name/city", () => {
    const { valid, errors } = validateStadiumForm({ name: "", city: "", capacity: "1000" });
    expect(valid).toBe(false);
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });

  test("rejects non-positive or absurd capacity", () => {
    expect(validateStadiumForm({ name: "X", city: "Y", capacity: "0" }).valid).toBe(false);
    expect(validateStadiumForm({ name: "X", city: "Y", capacity: "-5" }).valid).toBe(false);
    expect(validateStadiumForm({ name: "X", city: "Y", capacity: "9999999" }).valid).toBe(false);
    expect(validateStadiumForm({ name: "X", city: "Y", capacity: "not-a-number" }).valid).toBe(false);
  });
});

describe("validateEventForm", () => {
  test("accepts a valid form", () => {
    expect(validateEventForm({ title: "Final", date: "2026-08-01" }).valid).toBe(true);
  });

  test("rejects missing title or date", () => {
    expect(validateEventForm({ title: "", date: "2026-08-01" }).valid).toBe(false);
    expect(validateEventForm({ title: "Final", date: "" }).valid).toBe(false);
  });
});
