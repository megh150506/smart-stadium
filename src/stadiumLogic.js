/**
 * Pure, framework-free business logic for the Smart Stadium Management System.
 * Kept separate from the React UI (StadiumApp.jsx) specifically so it can be
 * unit tested in isolation — see stadiumLogic.test.js.
 *
 * NOTE: The same logic is inlined inside StadiumApp.jsx (as computeOccupancy /
 * bookSeatSafely / genSeats) because the live chat-artifact preview only
 * renders a single self-contained file. In a real repo, StadiumApp.jsx would
 * simply `import { genSeats, computeOccupancy, bookSeatSafely, ... } from
 * "./lib/stadiumLogic"` instead of duplicating it.
 */

const STANDS = [
  { key: "north", label: "North Stand", rows: 4, seatsPerRow: 8, price: 1500 },
  { key: "south", label: "South Stand", rows: 4, seatsPerRow: 8, price: 1500 },
  { key: "east", label: "East Pavilion", rows: 3, seatsPerRow: 6, price: 3200 },
  { key: "west", label: "West Pavilion", rows: 3, seatsPerRow: 6, price: 3200 },
];

/** Deterministic pseudo-random generator so seed data (and tests) are stable. */
function makeRand(seedInput) {
  let seed = seedInput;
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

/** Generates the full seat map for a stadium (all stands, rows, seats). */
function genSeats(stadiumId, stands = STANDS, bookedRatio = 0.38) {
  const rand = makeRand(stadiumId.charCodeAt(2) * 17);
  const seats = [];
  stands.forEach((stand) => {
    for (let r = 0; r < stand.rows; r++) {
      for (let s = 0; s < stand.seatsPerRow; s++) {
        seats.push({
          id: `${stadiumId}-${stand.key}-${r}-${s}`,
          stand: stand.key,
          row: r + 1,
          seatNo: s + 1,
          price: stand.price,
          status: rand() < bookedRatio ? "booked" : "available",
        });
      }
    }
  });
  return seats;
}

/** Summarizes occupancy for any list of seats. */
function computeOccupancy(seats) {
  const total = seats.length;
  const booked = seats.filter((s) => s.status === "booked").length;
  return {
    total,
    booked,
    available: total - booked,
    pct: total ? Math.round((booked / total) * 100) : 0,
  };
}

/**
 * Books a seat immutably. Returns the new seats array on success, or null
 * if the seat doesn't exist or is already booked — this is the guard that
 * prevents double-booking a seat two people clicked at the same time.
 */
function bookSeatSafely(seats, seatId) {
  const target = seats.find((s) => s.id === seatId);
  if (!target || target.status !== "available") return null;
  return seats.map((s) => (s.id === seatId ? { ...s, status: "booked" } : s));
}

/** Total confirmed-booking revenue. */
function computeRevenue(bookings) {
  return bookings.reduce((sum, b) => sum + b.price, 0);
}

/** Validates the Admin "add stadium" form; returns {valid, errors}. */
function validateStadiumForm({ name, city, capacity }) {
  const errors = [];
  if (!name || !name.trim()) errors.push("Stadium name is required.");
  if (!city || !city.trim()) errors.push("City is required.");
  const cap = Number(capacity);
  if (!Number.isFinite(cap) || cap <= 0 || cap > 250000) {
    errors.push("Capacity must be a number between 1 and 250,000.");
  }
  return { valid: errors.length === 0, errors };
}

/** Validates the Admin "add event" form; returns {valid, errors}. */
function validateEventForm({ title, date }) {
  const errors = [];
  if (!title || !title.trim()) errors.push("Event title is required.");
  if (!date) errors.push("Event date is required.");
  return { valid: errors.length === 0, errors };
}

export {
  STANDS,
  genSeats,
  computeOccupancy,
  bookSeatSafely,
  computeRevenue,
  validateStadiumForm,
  validateEventForm,
};
