import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import { MOCK_PEOPLE } from "./mockPeople";
import { generateCrowdInsight, answerAssistantQuestion } from "./mockPeopleLogic";

/* ---------------------------------------------------------------
   DESIGN TOKENS
   Theme: "Floodlit Night" — a stadium after dark, seen from the
   control room. Deep navy sky, turf green, floodlight amber.
--------------------------------------------------------------- */
const T = {
  bg: "#0A1120",
  panel: "#111B2E",
  panel2: "#16223A",
  line: "#233250",
  turf: "#3FA34D",
  turfDeep: "#2C7A3B",
  amber: "#FFC94A",
  amberDeep: "#E5A72B",
  chalk: "#F3F6FA",
  muted: "#8494B3",
  danger: "#E5566B",
  bookedColor: "#3A4A6B",
};

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Teko:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap');`;

/* ---------------------------------------------------------------
   SEED DATA
--------------------------------------------------------------- */
const SEED_STADIUMS = [
  { id: "st1", name: "Narendra Modi Stadium", city: "Ahmedabad", sport: "Cricket", capacity: 132000, facilities: ["Parking", "Food Court", "Wi-Fi", "Wheelchair Access", "First Aid"], foodCourts: 8, washrooms: 60, exits: 12, accessible: true },
  { id: "st2", name: "Eden Gardens", city: "Kolkata", sport: "Cricket", capacity: 68000, facilities: ["Parking", "Food Court", "First Aid", "Restrooms"], foodCourts: 5, washrooms: 40, exits: 9, accessible: false },
  { id: "st3", name: "Salt Lake Stadium", city: "Kolkata", sport: "Football", capacity: 85000, facilities: ["Parking", "Wi-Fi", "Wheelchair Access", "Restrooms"], foodCourts: 6, washrooms: 45, exits: 10, accessible: true },
  { id: "st4", name: "M. Chinnaswamy Stadium", city: "Bengaluru", sport: "Cricket", capacity: 40000, facilities: ["Food Court", "First Aid", "Restrooms", "Wi-Fi"], foodCourts: 4, washrooms: 26, exits: 7, accessible: false },
  { id: "st5", name: "Jawaharlal Nehru Stadium", city: "New Delhi", sport: "Multi-purpose", capacity: 60000, facilities: ["Parking", "Food Court", "Wheelchair Access", "First Aid", "Restrooms"], foodCourts: 5, washrooms: 34, exits: 8, accessible: true },
];

const SEED_EVENTS = [
  { id: "ev1", stadiumId: "st1", title: "India vs Australia — ODI", date: "2026-07-22", time: "14:00", type: "Match" },
  { id: "ev2", stadiumId: "st1", title: "Coldplay: Music of the Spheres", date: "2026-08-03", time: "19:30", type: "Concert" },
  { id: "ev3", stadiumId: "st2", title: "IPL Qualifier — KKR vs MI", date: "2026-07-19", time: "19:00", type: "Match" },
  { id: "ev4", stadiumId: "st3", title: "ISL Final — Bengal FC vs Kerala Blasters", date: "2026-07-27", time: "18:00", type: "Match" },
  { id: "ev5", stadiumId: "st4", title: "Ranji Trophy Final", date: "2026-07-25", time: "09:30", type: "Match" },
  { id: "ev6", stadiumId: "st5", title: "National Athletics Championship", date: "2026-08-01", time: "08:00", type: "Tournament" },
];

const STANDS = [
  { key: "north", label: "North Stand", rows: 4, seatsPerRow: 8, price: 1500 },
  { key: "south", label: "South Stand", rows: 4, seatsPerRow: 8, price: 1500 },
  { key: "east", label: "East Pavilion", rows: 3, seatsPerRow: 6, price: 3200 },
  { key: "west", label: "West Pavilion", rows: 3, seatsPerRow: 6, price: 3200 },
];

function genSeats(stadiumId) {
  // deterministic-ish pseudo-random booked seats for demo occupancy
  let seed = stadiumId.charCodeAt(2) * 17;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const seats = [];
  STANDS.forEach((stand) => {
    for (let r = 0; r < stand.rows; r++) {
      for (let s = 0; s < stand.seatsPerRow; s++) {
        seats.push({
          id: `${stadiumId}-${stand.key}-${r}-${s}`,
          stand: stand.key,
          row: r + 1,
          seatNo: s + 1,
          price: stand.price,
          status: rand() < 0.38 ? "booked" : "available",
        });
      }
    }
  });
  return seats;
}

/* Pure helpers — mirrored 1:1 in src/lib/stadiumLogic.js where they are
   unit-tested with Jest (see that file / stadiumLogic.test.js). Kept inline
   here too so this file stays a single-file artifact. */
function computeOccupancy(seats) {
  const total = seats.length;
  const booked = seats.filter((s) => s.status === "booked").length;
  return { total, booked, available: total - booked, pct: total ? Math.round((booked / total) * 100) : 0 };
}

// Returns updated seats array, or null if the seat can't be booked
// (already booked, or doesn't exist) — guards against double-booking.
function bookSeatSafely(seats, seatId) {
  const target = seats.find((s) => s.id === seatId);
  if (!target || target.status !== "available") return null;
  return seats.map((s) => (s.id === seatId ? { ...s, status: "booked" } : s));
}

const SEED_PARKING = SEED_STADIUMS.map((s, i) => ({
  stadiumId: s.id,
  totalSlots: 400 + i * 60,
  availableSlots: Math.floor((400 + i * 60) * (0.15 + i * 0.05)),
}));

const GATES = ["Gate 1", "Gate 2", "Gate 3", "Gate 4"];

/* ---------------------------------------------------------------
   SMALL UI PRIMITIVES
--------------------------------------------------------------- */
function Pill({ children, tone = "muted" }) {
  const tones = {
    muted: { bg: "rgba(132,148,179,0.15)", fg: T.muted },
    turf: { bg: "rgba(63,163,77,0.18)", fg: T.turf },
    amber: { bg: "rgba(255,201,74,0.18)", fg: T.amber },
    danger: { bg: "rgba(229,86,107,0.18)", fg: T.danger },
  };
  const c = tones[tone];
  return (
    <span style={{ background: c.bg, color: c.fg, fontSize: 12, fontWeight: 600, padding: "3px 10px", borderRadius: 999, letterSpacing: 0.3 }}>
      {children}
    </span>
  );
}

function Card({ children, style, onClick, role, ...rest }) {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : role}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(e); } } : undefined}
      className={onClick ? "focusable" : undefined}
      style={{
        background: T.panel,
        border: `1px solid ${T.line}`,
        borderRadius: 14,
        padding: 20,
        cursor: onClick ? "pointer" : "default",
        transition: "border-color .15s, transform .15s",
        ...style,
      }}
      onMouseEnter={(e) => onClick && (e.currentTarget.style.borderColor = T.amberDeep)}
      onMouseLeave={(e) => onClick && (e.currentTarget.style.borderColor = T.line)}
      {...rest}
    >
      {children}
    </div>
  );
}

function Btn({ children, onClick, variant = "primary", disabled, style }) {
  const variants = {
    primary: { background: T.amber, color: "#1a1305", border: "none" },
    ghost: { background: "transparent", color: T.chalk, border: `1px solid ${T.line}` },
    turf: { background: T.turf, color: "#062b0b", border: "none" },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        ...variants[variant],
        fontFamily: "Inter, sans-serif",
        fontWeight: 700,
        fontSize: 13.5,
        padding: "10px 18px",
        borderRadius: 9,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.45 : 1,
        letterSpacing: 0.2,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function SectionTitle({ eyebrow, title, right }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
      <div>
        <div style={{ color: T.turf, fontSize: 12, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>{eyebrow}</div>
        <div style={{ fontFamily: "Teko, sans-serif", fontSize: 36, fontWeight: 600, color: T.chalk, lineHeight: 1 }}>{title}</div>
      </div>
      {right}
    </div>
  );
}

/* ---------------------------------------------------------------
   NAV
--------------------------------------------------------------- */
function NavBar({ view, setView }) {
  const tabs = [
    ["home", "Stadiums"],
    ["events", "Events"],
    ["booking", "Book Seats"],
    ["dashboard", "Dashboard"],
    ["assistant", "AI Assistant"],
    ["admin", "Admin"],
  ];
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(10,17,32,0.92)", backdropFilter: "blur(8px)", borderBottom: `1px solid ${T.line}` }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: 8, background: `linear-gradient(135deg, ${T.turf}, ${T.amber})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Teko", fontWeight: 700, fontSize: 20, color: "#0A1120" }}>SS</div>
          <div style={{ fontFamily: "Teko, sans-serif", fontSize: 24, color: T.chalk, letterSpacing: 0.5 }}>SMART<span style={{ color: T.amber }}>STADIUM</span></div>
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {tabs.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setView(key)}
              style={{
                background: view === key ? "rgba(255,201,74,0.12)" : "transparent",
                color: view === key ? T.amber : T.muted,
                border: "none",
                padding: "8px 14px",
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "Inter, sans-serif",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   HOME
--------------------------------------------------------------- */
function Home({ stadiums, events, seatsByStadium, setView, setSelectedStadium }) {
  const [q, setQ] = useState("");
  const [sport, setSport] = useState("All");
  const sports = ["All", ...Array.from(new Set(stadiums.map((s) => s.sport)))];

  const filtered = stadiums.filter((s) => {
    const matchesQ = (s.name + s.city).toLowerCase().includes(q.toLowerCase());
    const matchesSport = sport === "All" || s.sport === sport;
    return matchesQ && matchesSport;
  });

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 24px 80px" }}>
      <div style={{ marginBottom: 36 }}>
        <div style={{ color: T.turf, fontSize: 12, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", marginBottom: 6 }}>Live across {stadiums.length} venues</div>
        <div style={{ fontFamily: "Teko, sans-serif", fontSize: 56, color: T.chalk, lineHeight: 0.95, marginBottom: 10 }}>
          Every stand,<br />gate and seat — <span style={{ color: T.amber }}>one dashboard.</span>
        </div>
        <div style={{ color: T.muted, fontSize: 15, maxWidth: 560 }}>
          Explore stadiums, book verified seats, and see live-style crowd and parking insight before you leave home.
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 28, flexWrap: "wrap" }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by stadium or city…"
          aria-label="Search stadiums by name or city"
          maxLength={80}
          className="focusable"
          style={{ flex: 1, minWidth: 220, background: T.panel, border: `1px solid ${T.line}`, borderRadius: 9, padding: "11px 14px", color: T.chalk, fontSize: 14 }}
        />
        <select value={sport} onChange={(e) => setSport(e.target.value)} aria-label="Filter by sport" className="focusable" style={{ background: T.panel, border: `1px solid ${T.line}`, borderRadius: 9, padding: "11px 14px", color: T.chalk, fontSize: 14 }}>
          {sports.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 18 }}>
        {filtered.map((s) => {
          const seats = seatsByStadium[s.id] || [];
          const booked = seats.filter((x) => x.status === "booked").length;
          const occ = seats.length ? Math.round((booked / seats.length) * 100) : 0;
          const nextEvent = events.find((e) => e.stadiumId === s.id);
          return (
            <Card key={s.id} onClick={() => { setSelectedStadium(s.id); setView("stadium"); }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                <div>
                  <div style={{ fontFamily: "Teko, sans-serif", fontSize: 26, color: T.chalk, lineHeight: 1 }}>{s.name}</div>
                  <div style={{ color: T.muted, fontSize: 13, marginTop: 3 }}>{s.city}</div>
                </div>
                <Pill tone="turf">{s.sport}</Pill>
              </div>
              <div style={{ display: "flex", gap: 16, margin: "14px 0", fontSize: 13, color: T.muted }}>
                <div><span style={{ color: T.chalk, fontWeight: 700 }}>{s.capacity.toLocaleString()}</span> capacity</div>
                <div><span style={{ color: occ > 70 ? T.danger : T.amber, fontWeight: 700 }}>{occ}%</span> booked</div>
              </div>
              {nextEvent && (
                <div style={{ fontSize: 12.5, color: T.muted, marginBottom: 10 }}>
                  Next: <span style={{ color: T.chalk }}>{nextEvent.title}</span> · {nextEvent.date}
                </div>
              )}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {s.facilities.slice(0, 3).map((f) => <Pill key={f}>{f}</Pill>)}
                {s.facilities.length > 3 && <Pill>+{s.facilities.length - 3}</Pill>}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   STADIUM DETAIL
--------------------------------------------------------------- */
function StadiumDetail({ stadium, seats, parking, events, setView }) {
  const booked = seats.filter((s) => s.status === "booked").length;
  const occ = Math.round((booked / seats.length) * 100);
  const stadiumEvents = events.filter((e) => e.stadiumId === stadium.id);
  const p = parking.find((x) => x.stadiumId === stadium.id);

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 24px 80px" }}>
      <button onClick={() => setView("home")} style={{ background: "none", border: "none", color: T.muted, fontSize: 13, cursor: "pointer", marginBottom: 20 }}>← All stadiums</button>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16, marginBottom: 30 }}>
        <div>
          <Pill tone="turf">{stadium.sport}</Pill>
          <div style={{ fontFamily: "Teko, sans-serif", fontSize: 48, color: T.chalk, marginTop: 8, lineHeight: 1 }}>{stadium.name}</div>
          <div style={{ color: T.muted, fontSize: 14, marginTop: 4 }}>{stadium.city} · Capacity {stadium.capacity.toLocaleString()}</div>
        </div>
        <Btn onClick={() => setView("booking")}>Book a Seat →</Btn>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 18, marginBottom: 18 }}>
        <Card>
          <div style={{ fontSize: 12, color: T.turf, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>Facilities</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {stadium.facilities.map((f) => <Pill key={f} tone="amber">{f}</Pill>)}
          </div>
          <div style={{ fontSize: 12, color: T.turf, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", margin: "22px 0 12px" }}>Upcoming Events</div>
          {stadiumEvents.length === 0 && <div style={{ color: T.muted, fontSize: 13 }}>No events scheduled.</div>}
          {stadiumEvents.map((e) => (
            <div key={e.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderTop: `1px solid ${T.line}`, fontSize: 13.5 }}>
              <div style={{ color: T.chalk, fontWeight: 600 }}>{e.title}</div>
              <div style={{ color: T.muted }}>{e.date} · {e.time}</div>
            </div>
          ))}
        </Card>

        <Card>
          <div style={{ fontSize: 12, color: T.turf, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>Live Occupancy</div>
          <div style={{ fontFamily: "Teko", fontSize: 54, color: occ > 70 ? T.danger : T.amber, lineHeight: 1 }} aria-label={`${occ} percent occupied`}>{occ}%</div>
          <div style={{ height: 8, background: T.bookedColor, borderRadius: 99, overflow: "hidden", margin: "12px 0 18px" }} role="img" aria-label={`Occupancy bar, ${occ} percent full`}>
            <div style={{ width: `${occ}%`, height: "100%", background: occ > 70 ? T.danger : T.turf }} />
          </div>
          <div style={{ fontSize: 13, color: T.muted, marginBottom: 4 }}>Parking</div>
          <div style={{ fontSize: 14, color: T.chalk }}>{p.availableSlots} / {p.totalSlots} slots free</div>
        </Card>
      </div>

      <Card>
        <div style={{ fontSize: 12, color: T.turf, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>Parking &amp; Facilities</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 14 }}>
          {[
            ["Parking slots", `${p.availableSlots}/${p.totalSlots} free`],
            ["Food courts", stadium.foodCourts],
            ["Washrooms", stadium.washrooms],
            ["Emergency exits", stadium.exits],
            ["Wheelchair access", stadium.accessible ? "Available" : "Limited"],
          ].map(([k, v]) => (
            <div key={k}>
              <div style={{ fontSize: 11.5, color: T.muted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 3 }}>{k}</div>
              <div style={{ fontSize: 15, color: T.chalk, fontWeight: 600 }}>{v}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------------
   SEAT BOOKING
--------------------------------------------------------------- */
function StandBlock({ stand, seats, gridArea, selectedStandKey, setSelectedStandKey, selectedSeat, setSelectedSeat }) {
  const standSeats = seats.filter((s) => s.stand === stand.key);
  const availCount = standSeats.filter((s) => s.status === "available").length;
  const active = selectedStandKey === stand.key;

  return (
    <div style={{ gridArea, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <button
        type="button"
        onClick={() => setSelectedStandKey(active ? null : stand.key)}
        aria-expanded={active}
        aria-controls={`seatgrid-${stand.key}`}
        className="focusable"
        style={{
          cursor: "pointer",
          width: "100%",
          background: active ? "rgba(255,201,74,0.10)" : T.panel2,
          border: `1px solid ${active ? T.amberDeep : T.line}`,
          borderRadius: 10,
          padding: "10px 12px",
          textAlign: "center",
          font: "inherit",
        }}
      >
        <div style={{ fontSize: 12.5, fontWeight: 700, color: T.chalk }}>{stand.label}</div>
        <div style={{ fontSize: 11, color: T.muted }}>{availCount} seats free · ₹{stand.price}</div>
      </button>
      {active && (
        <div id={`seatgrid-${stand.key}`} style={{ marginTop: 10, background: T.panel, border: `1px solid ${T.line}`, borderRadius: 10, padding: 10 }}>
          {Array.from({ length: stand.rows }).map((_, r) => (
            <div key={r} style={{ display: "flex", gap: 4, marginBottom: 4, justifyContent: "center" }}>
              {Array.from({ length: stand.seatsPerRow }).map((__, s) => {
                const seat = standSeats.find((x) => x.row === r + 1 && x.seatNo === s + 1);
                if (!seat) return null;
                const isSelected = selectedSeat?.id === seat.id;
                const isBooked = seat.status === "booked";
                const bg = isBooked ? T.bookedColor : isSelected ? T.amber : T.turf;
                const label = `Row ${seat.row} seat ${seat.seatNo}, ₹${seat.price}, ${isBooked ? "already booked" : isSelected ? "selected" : "available"}`;
                return (
                  <button
                    key={seat.id}
                    type="button"
                    onClick={() => !isBooked && setSelectedSeat(seat)}
                    disabled={isBooked}
                    aria-label={label}
                    aria-pressed={isSelected}
                    title={label}
                    className="focusable seat-btn"
                    style={{
                      width: 16, height: 16, borderRadius: 3, background: bg,
                      border: "none", padding: 0, lineHeight: 0,
                      cursor: isBooked ? "not-allowed" : "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    {isBooked && <span aria-hidden="true" style={{ fontSize: 9, color: "rgba(255,255,255,0.55)" }}>×</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Booking({ stadiums, selectedStadiumId, setSelectedStadium, events, seatsByStadium, bookSeat }) {
  const stadium = stadiums.find((s) => s.id === selectedStadiumId) || stadiums[0];
  const stadiumEvents = events.filter((e) => e.stadiumId === stadium.id);
  const [selectedEventId, setSelectedEventId] = useState(stadiumEvents[0]?.id || "");
  const [selectedStandKey, setSelectedStandKey] = useState(null);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [confirmed, setConfirmed] = useState(null);
  const seats = seatsByStadium[stadium.id];

  useEffect(() => {
    const se = events.filter((e) => e.stadiumId === stadium.id);
    setSelectedEventId(se[0]?.id || "");
    setSelectedStandKey(null);
    setSelectedSeat(null);
    setConfirmed(null);
  }, [stadium.id]);

  const [bookingError, setBookingError] = useState("");

  const handleConfirm = () => {
    if (!selectedSeat || !selectedEventId) return;
    const ok = bookSeat(stadium.id, selectedSeat.id, selectedEventId);
    if (!ok) {
      setBookingError("That seat was just taken — please pick another one.");
      setConfirmed(null);
      setSelectedSeat(null);
      return;
    }
    setBookingError("");
    setConfirmed({ ...selectedSeat, eventTitle: events.find((e) => e.id === selectedEventId)?.title });
    setSelectedSeat(null);
  };

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 24px 80px" }}>
      <SectionTitle eyebrow="Reserve your spot" title="Seat Booking" />

      <div style={{ display: "flex", gap: 10, marginBottom: 24, flexWrap: "wrap" }}>
        <select value={stadium.id} onChange={(e) => setSelectedStadium(e.target.value)} style={selectStyle}>
          {stadiums.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={selectedEventId} onChange={(e) => setSelectedEventId(e.target.value)} style={selectStyle}>
          {stadiumEvents.length === 0 && <option value="">No events</option>}
          {stadiumEvents.map((e) => <option key={e.id} value={e.id}>{e.title} — {e.date}</option>)}
        </select>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 18 }}>
        {/* Stadium bowl layout */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 2fr 1fr",
            gridTemplateRows: "auto auto auto",
            gridTemplateAreas: `". north ." "west pitch east" ". south ."`,
            gap: 16,
            background: T.panel,
            border: `1px solid ${T.line}`,
            borderRadius: 16,
            padding: 28,
          }}
        >
          {STANDS.map((stand) => (
            <StandBlock
              key={stand.key}
              stand={stand}
              seats={seats}
              gridArea={stand.key}
              selectedStandKey={selectedStandKey}
              setSelectedStandKey={setSelectedStandKey}
              selectedSeat={selectedSeat}
              setSelectedSeat={setSelectedSeat}
            />
          ))}
          <div style={{ gridArea: "pitch", background: `linear-gradient(180deg, ${T.turfDeep}, ${T.turf})`, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 120 }}>
            <div style={{ fontFamily: "Teko", fontSize: 22, color: "rgba(255,255,255,0.85)", letterSpacing: 2 }}>FIELD</div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
          <div style={{ display: "flex", gap: 18, fontSize: 12.5, color: T.muted }}>
            <div><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: T.turf, marginRight: 6 }} />Available</div>
            <div><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: T.amber, marginRight: 6 }} />Selected</div>
            <div><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: T.bookedColor, marginRight: 6 }} />Booked</div>
          </div>

          {selectedSeat && (
            <Card style={{ padding: "12px 18px", display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ fontSize: 13 }}>
                <div style={{ color: T.chalk, fontWeight: 700 }}>{selectedSeat.stand.toUpperCase()} · Row {selectedSeat.row}, Seat {selectedSeat.seatNo}</div>
                <div style={{ color: T.muted }}>₹{selectedSeat.price}</div>
              </div>
              <Btn onClick={handleConfirm}>Confirm Booking</Btn>
            </Card>
          )}
        </div>

        {confirmed && (
          <Card style={{ borderColor: T.turf }} role="status">
            <div style={{ color: T.turf, fontWeight: 700, fontSize: 13, marginBottom: 4 }}>✓ Booking confirmed</div>
            <div style={{ color: T.chalk, fontSize: 14 }}>{confirmed.eventTitle} — {confirmed.stand.toUpperCase()} Row {confirmed.row}, Seat {confirmed.seatNo} · ₹{confirmed.price}</div>
          </Card>
        )}
        {bookingError && (
          <Card style={{ borderColor: T.danger }} role="alert">
            <div style={{ color: T.danger, fontWeight: 700, fontSize: 13 }}>{bookingError}</div>
          </Card>
        )}
      </div>
    </div>
  );
}

const selectStyle = { background: T.panel, border: `1px solid ${T.line}`, borderRadius: 9, padding: "11px 14px", color: T.chalk, fontSize: 13.5 };

/* ---------------------------------------------------------------
   EVENTS PAGE
--------------------------------------------------------------- */
function Events({ events, stadiums, seatsByStadium, setSelectedStadium, setView }) {
  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 24px 80px" }}>
      <SectionTitle eyebrow="What's on" title="Upcoming Events" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
        {events.map((e) => {
          const stadium = stadiums.find((s) => s.id === e.stadiumId);
          const seats = seatsByStadium[e.stadiumId] || [];
          const avail = seats.filter((s) => s.status === "available").length;
          return (
            <Card key={e.id}>
              <Pill tone={e.type === "Match" ? "turf" : e.type === "Concert" ? "amber" : "muted"}>{e.type}</Pill>
              <div style={{ fontFamily: "Teko, sans-serif", fontSize: 26, color: T.chalk, marginTop: 8 }}>{e.title}</div>
              <div style={{ color: T.muted, fontSize: 13, margin: "4px 0 14px" }}>{stadium?.name} · {stadium?.city}</div>
              <div style={{ fontSize: 13, color: T.chalk, marginBottom: 14 }}>{e.date} · {e.time}</div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12.5, color: T.muted }}>{avail} seats left</span>
                <Btn variant="ghost" onClick={() => { setSelectedStadium(e.stadiumId); setView("booking"); }}>Book →</Btn>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   DASHBOARD (with GenAI insight)
--------------------------------------------------------------- */
function Dashboard({ stadiums, seatsByStadium, bookings, parking }) {
  const totalRevenue = useMemo(() => bookings.reduce((sum, b) => sum + b.price, 0), [bookings]);
  const totalBooked = bookings.length;
  const parkingFree = useMemo(
    () => parking.reduce((sum, p) => sum + p.availableSlots, 0),
    [parking]
  );
  const parkingTotal = useMemo(
    () => parking.reduce((sum, p) => sum + p.totalSlots, 0),
    [parking]
  );

  const occData = useMemo(
    () => stadiums.map((s) => ({
      name: s.name.split(" ").slice(0, 2).join(" "),
      occupancy: computeOccupancy(seatsByStadium[s.id]).pct,
    })),
    [stadiums, seatsByStadium]
  );

  const allSeatsOccupancy = useMemo(
    () => computeOccupancy(Object.values(seatsByStadium).flat()),
    [seatsByStadium]
  );
  const totalAvailable = allSeatsOccupancy.available;

  const pieData = useMemo(() => [
    { name: "Booked", value: allSeatsOccupancy.booked },
    { name: "Available", value: allSeatsOccupancy.available },
  ], [allSeatsOccupancy]);
  const PIE_COLORS = [T.amber, T.turf];

  const gateData = useMemo(
    () => GATES.map((g, i) => ({ name: g, load: Math.round(30 + Math.sin(i * 1.7 + totalBooked) * 20 + totalBooked * 3) % 100 })),
    [totalBooked]
  );

  const [insight, setInsight] = useState("");
  const [loadingInsight, setLoadingInsight] = useState(false);

  // Runs entirely locally against MOCK_PEOPLE — no network call, no API key.
  // The tiny setTimeout just keeps the "Thinking…" affordance so the UI
  // reads the same way it would with a real async AI call.
  const generateInsight = () => {
    setLoadingInsight(true);
    setInsight("");
    setTimeout(() => {
      try {
        const text = generateCrowdInsight(MOCK_PEOPLE, stadiums);
        setInsight(text);
      } catch (err) {
        setInsight("Couldn't generate an insight from the current data.");
      } finally {
        setLoadingInsight(false);
      }
    }, 400);
  };

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "36px 24px 80px" }}>
      <SectionTitle eyebrow="Control room" title="Operations Dashboard" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px,1fr))", gap: 14, marginBottom: 20 }}>
        {[
          ["Total Bookings", totalBooked],
          ["Seats Available", totalAvailable],
          ["Est. Revenue", `₹${totalRevenue.toLocaleString()}`],
          ["Live Venues", stadiums.length],
          ["Parking Free", `${parkingFree}/${parkingTotal}`],
        ].map(([label, val]) => (
          <Card key={label}>
            <div style={{ fontSize: 12, color: T.muted, marginBottom: 6 }}>{label}</div>
            <div style={{ fontFamily: "Teko, sans-serif", fontSize: 34, color: T.chalk }}>{val}</div>
          </Card>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 18, marginBottom: 18 }}>
        <Card>
          <div style={{ fontSize: 12, color: T.turf, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>Occupancy by Venue (%)</div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={occData}>
              <CartesianGrid strokeDasharray="3 3" stroke={T.line} />
              <XAxis dataKey="name" tick={{ fill: T.muted, fontSize: 11 }} />
              <YAxis tick={{ fill: T.muted, fontSize: 11 }} />
              <Tooltip contentStyle={{ background: T.panel2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.chalk }} />
              <Bar dataKey="occupancy" fill={T.amber} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <div style={{ fontSize: 12, color: T.turf, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>Seat Status (All Venues)</div>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                {pieData.map((entry, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
              </Pie>
              <Legend wrapperStyle={{ fontSize: 12, color: T.muted }} />
              <Tooltip contentStyle={{ background: T.panel2, border: `1px solid ${T.line}`, borderRadius: 8, color: T.chalk }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
        <Card>
          <div style={{ fontSize: 12, color: T.turf, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>Gate Congestion</div>
          {gateData.map((g) => (
            <div key={g.name} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                <span style={{ color: T.chalk }}>{g.name}</span>
                <span style={{ color: g.load > 70 ? T.danger : T.muted }}>{g.load}%</span>
              </div>
              <div style={{ height: 6, background: T.bookedColor, borderRadius: 99 }}>
                <div style={{ width: `${g.load}%`, height: "100%", borderRadius: 99, background: g.load > 70 ? T.danger : T.turf }} />
              </div>
            </div>
          ))}
        </Card>

        <Card style={{ background: "linear-gradient(160deg, rgba(255,201,74,0.08), transparent)", borderColor: T.amberDeep }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: T.amber, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" }}>✦ AI Crowd Insight</div>
            <Btn onClick={generateInsight} disabled={loadingInsight} style={{ padding: "7px 14px", fontSize: 12 }}>
              {loadingInsight ? "Thinking…" : "Generate"}
            </Btn>
          </div>
          <div aria-live="polite" style={{ fontSize: 13.5, color: insight ? T.chalk : T.muted, lineHeight: 1.6, minHeight: 60 }}>
            {insight || "Generate a crowd briefing — occupancy, busiest gate, and one recommended action — computed locally from 150 tracked attendees, no external API."}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   ADMIN
--------------------------------------------------------------- */
function Admin({ stadiums, addStadium, addEvent, bookings, events }) {
  const [tab, setTab] = useState("stadium");
  const [sForm, setSForm] = useState({ name: "", city: "", sport: "Cricket", capacity: "", facilities: "" });
  const [eForm, setEForm] = useState({ stadiumId: stadiums[0]?.id || "", title: "", date: "", time: "", type: "Match" });
  const [msg, setMsg] = useState("");

  const submitStadium = () => {
    const name = sForm.name.trim();
    const city = sForm.city.trim();
    const capacity = Number(sForm.capacity);
    if (!name || !city) { setMsg("Stadium name and city are required."); return; }
    if (!Number.isFinite(capacity) || capacity <= 0 || capacity > 250000) { setMsg("Capacity must be a number between 1 and 250,000."); return; }
    addStadium({
      id: "st" + Date.now(),
      name, city, sport: sForm.sport,
      capacity: Math.round(capacity),
      facilities: sForm.facilities.split(",").map((f) => f.trim()).filter(Boolean).slice(0, 10),
      foodCourts: 3, washrooms: 20, exits: 6, accessible: true,
    });
    setSForm({ name: "", city: "", sport: "Cricket", capacity: "", facilities: "" });
    setMsg("Stadium added.");
  };

  const submitEvent = () => {
    const title = eForm.title.trim();
    if (!title) { setMsg("Event title is required."); return; }
    if (!eForm.date) { setMsg("Pick a date for the event."); return; }
    addEvent({ ...eForm, title, id: "ev" + Date.now() });
    setEForm({ stadiumId: stadiums[0]?.id || "", title: "", date: "", time: "", type: "Match" });
    setMsg("Event added.");
  };

  const inputStyle = { width: "100%", background: T.panel2, border: `1px solid ${T.line}`, borderRadius: 8, padding: "10px 12px", color: T.chalk, fontSize: 13.5, marginBottom: 12, boxSizing: "border-box" };
  const label = { fontSize: 11.5, color: T.muted, marginBottom: 5, display: "block", textTransform: "uppercase", letterSpacing: 1 };

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "36px 24px 80px" }}>
      <SectionTitle eyebrow="Manage the network" title="Admin Panel" />
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        <Btn variant={tab === "stadium" ? "primary" : "ghost"} onClick={() => setTab("stadium")}>Add Stadium</Btn>
        <Btn variant={tab === "event" ? "primary" : "ghost"} onClick={() => setTab("event")}>Add Event</Btn>
        <Btn variant={tab === "bookings" ? "primary" : "ghost"} onClick={() => setTab("bookings")}>View Bookings ({bookings.length})</Btn>
      </div>

      {tab === "stadium" && (
        <Card>
          <label style={label} htmlFor="s-name">Stadium name</label>
          <input id="s-name" style={inputStyle} value={sForm.name} maxLength={80} onChange={(e) => setSForm({ ...sForm, name: e.target.value })} placeholder="e.g. Barabati Stadium" />
          <label style={label} htmlFor="s-city">City</label>
          <input id="s-city" style={inputStyle} value={sForm.city} maxLength={60} onChange={(e) => setSForm({ ...sForm, city: e.target.value })} placeholder="e.g. Cuttack" />
          <label style={label} htmlFor="s-sport">Sport</label>
          <select id="s-sport" style={inputStyle} value={sForm.sport} onChange={(e) => setSForm({ ...sForm, sport: e.target.value })}>
            {["Cricket", "Football", "Multi-purpose", "Athletics"].map((s) => <option key={s}>{s}</option>)}
          </select>
          <label style={label} htmlFor="s-capacity">Capacity</label>
          <input id="s-capacity" style={inputStyle} type="number" min="1" max="250000" value={sForm.capacity} onChange={(e) => setSForm({ ...sForm, capacity: e.target.value })} placeholder="e.g. 45000" />
          <label style={label} htmlFor="s-facilities">Facilities (comma separated)</label>
          <input id="s-facilities" style={inputStyle} value={sForm.facilities} maxLength={200} onChange={(e) => setSForm({ ...sForm, facilities: e.target.value })} placeholder="Parking, Food Court, Wi-Fi" />
          <Btn onClick={submitStadium}>Add Stadium</Btn>
          {msg && <div role="status" style={{ marginTop: 12, fontSize: 12.5, color: T.turf }}>{msg}</div>}
        </Card>
      )}

      {tab === "event" && (
        <Card>
          <label style={label} htmlFor="e-stadium">Stadium</label>
          <select id="e-stadium" style={inputStyle} value={eForm.stadiumId} onChange={(e) => setEForm({ ...eForm, stadiumId: e.target.value })}>
            {stadiums.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <label style={label} htmlFor="e-title">Event title</label>
          <input id="e-title" style={inputStyle} value={eForm.title} maxLength={100} onChange={(e) => setEForm({ ...eForm, title: e.target.value })} placeholder="e.g. India vs England — T20" />
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={label} htmlFor="e-date">Date</label>
              <input id="e-date" style={inputStyle} type="date" value={eForm.date} onChange={(e) => setEForm({ ...eForm, date: e.target.value })} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={label} htmlFor="e-time">Time</label>
              <input id="e-time" style={inputStyle} type="time" value={eForm.time} onChange={(e) => setEForm({ ...eForm, time: e.target.value })} />
            </div>
          </div>
          <label style={label} htmlFor="e-type">Type</label>
          <select id="e-type" style={inputStyle} value={eForm.type} onChange={(e) => setEForm({ ...eForm, type: e.target.value })}>
            {["Match", "Concert", "Tournament"].map((s) => <option key={s}>{s}</option>)}
          </select>
          <Btn onClick={submitEvent}>Add Event</Btn>
          {msg && <div role="status" style={{ marginTop: 12, fontSize: 12.5, color: T.turf }}>{msg}</div>}
        </Card>
      )}

      {tab === "bookings" && (
        <Card style={{ padding: 0, overflow: "hidden" }}>
          {bookings.length === 0 ? (
            <div style={{ padding: 24, color: T.muted, fontSize: 13.5 }}>No bookings yet — book a seat to see it appear here.</div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <caption style={{ textAlign: "left", padding: 16, color: T.muted, fontSize: 12 }}>All confirmed bookings across venues</caption>
              <thead>
                <tr style={{ background: T.panel2 }}>
                  {["Stadium", "Event", "Seat", "Price", "Status", "Booked At"].map((h) => (
                    <th key={h} scope="col" style={{ textAlign: "left", padding: "10px 14px", color: T.muted, fontWeight: 600, fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.5 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bookings.slice().reverse().map((b) => {
                  const stadium = stadiums.find((s) => s.id === b.stadiumId);
                  const event = events.find((e) => e.id === b.eventId);
                  return (
                    <tr key={b.id} style={{ borderTop: `1px solid ${T.line}` }}>
                      <td style={{ padding: "10px 14px", color: T.chalk }}>{stadium?.name || "—"}</td>
                      <td style={{ padding: "10px 14px", color: T.chalk }}>{event?.title || "—"}</td>
                      <td style={{ padding: "10px 14px", color: T.muted }}>{b.seatId.split("-").slice(1).join(" · ")}</td>
                      <td style={{ padding: "10px 14px", color: T.chalk }}>₹{b.price}</td>
                      <td style={{ padding: "10px 14px" }}><Pill tone="turf">{b.paymentStatus}</Pill></td>
                      <td style={{ padding: "10px 14px", color: T.muted }}>{new Date(b.bookedAt).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   AI ASSISTANT (chat, GenAI)
--------------------------------------------------------------- */
function Assistant({ stadiums, events }) {
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hi! I'm your Smart Stadium assistant. Ask me about seat availability, facilities, parking, or which event to catch this week." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages]);

  // Answers are computed locally from MOCK_PEOPLE — no network call, no API key.
  const send = () => {
    if (!input.trim() || loading) return;
    const question = input.trim();
    setMessages((m) => [...m, { role: "user", text: question }]);
    setInput("");
    setLoading(true);
    setTimeout(() => {
      try {
        const text = answerAssistantQuestion(question, MOCK_PEOPLE, stadiums, events);
        setMessages((m) => [...m, { role: "assistant", text }]);
      } catch (err) {
        setMessages((m) => [...m, { role: "assistant", text: "Sorry, I couldn't work that out from the current data." }]);
      } finally {
        setLoading(false);
      }
    }, 400);
  };

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "36px 24px 80px" }}>
      <SectionTitle eyebrow="Ask anything" title="AI Assistant" />
      <Card style={{ padding: 0, overflow: "hidden" }}>
        <div ref={scrollRef} role="log" aria-live="polite" aria-label="Conversation with the stadium assistant" style={{ height: 420, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
          {messages.map((m, i) => (
            <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "80%" }}>
              <div style={{
                background: m.role === "user" ? T.amber : T.panel2,
                color: m.role === "user" ? "#1a1305" : T.chalk,
                padding: "10px 14px", borderRadius: 12, fontSize: 13.5, lineHeight: 1.5,
                border: m.role === "user" ? "none" : `1px solid ${T.line}`,
              }}>
                {m.text}
              </div>
            </div>
          ))}
          {loading && <div style={{ color: T.muted, fontSize: 12.5 }}>Assistant is typing…</div>}
        </div>
        <div style={{ display: "flex", gap: 8, padding: 14, borderTop: `1px solid ${T.line}` }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !loading && send()}
            placeholder="e.g. Which stadium has the least crowd right now?"
            aria-label="Message the stadium assistant"
            maxLength={300}
            className="focusable"
            style={{ flex: 1, background: T.panel2, border: `1px solid ${T.line}`, borderRadius: 9, padding: "11px 14px", color: T.chalk, fontSize: 13.5 }}
          />
          <Btn onClick={send} disabled={loading || !input.trim()}>Send</Btn>
        </div>
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------------
   ROOT APP
--------------------------------------------------------------- */
/* ---------------------------------------------------------------
   COVER / SPLASH SCREEN
--------------------------------------------------------------- */
function CoverPage({ onEnter }) {
  const [leaving, setLeaving] = useState(false);

  const enter = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(onEnter, 500); // matches the fade-out transition below
  };

  useEffect(() => {
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(enter, prefersReduced ? 900 : 2600);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      onClick={enter}
      role="button"
      tabIndex={0}
      aria-label="Enter Smart Stadium dashboard"
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && enter()}
      className="focusable"
      style={{
        position: "fixed", inset: 0, zIndex: 100,
        background: `radial-gradient(circle at 50% 40%, #142038 0%, ${T.bg} 70%)`,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        cursor: "pointer",
        opacity: leaving ? 0 : 1,
        transition: "opacity .5s ease",
      }}
    >
      <div style={{ animation: "coverBadge .7s ease both", width: 64, height: 64, borderRadius: 16, background: `linear-gradient(135deg, ${T.turf}, ${T.amber})`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Teko", fontWeight: 700, fontSize: 34, color: "#0A1120", marginBottom: 22, boxShadow: "0 0 60px rgba(255,201,74,0.25)" }}>
        SS
      </div>
      <div style={{ animation: "coverTitle .8s ease .25s both", fontFamily: "Teko, sans-serif", fontSize: "clamp(48px, 9vw, 92px)", color: T.chalk, letterSpacing: 1, lineHeight: 1, textAlign: "center" }}>
        SMART<span style={{ color: T.amber }}>STADIUM</span>
      </div>
      <div style={{ animation: "coverTag .8s ease .55s both", color: T.muted, fontSize: 14, letterSpacing: 3, textTransform: "uppercase", marginTop: 14 }}>
        Booking · Crowd Intelligence · Facilities
      </div>
      <div style={{ animation: "coverTag .8s ease .9s both", marginTop: 46, fontSize: 12, color: T.muted, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 6, height: 6, borderRadius: 99, background: T.turf, animation: "coverPulse 1.4s ease-in-out infinite" }} />
        Tap anywhere to enter
      </div>
    </div>
  );
}

export default function StadiumApp() {
  const [stadiums, setStadiums] = useState(SEED_STADIUMS);
  const [events, setEvents] = useState(SEED_EVENTS);
  const [parking] = useState(SEED_PARKING);
  const [seatsByStadium, setSeatsByStadium] = useState(() => {
    const obj = {};
    SEED_STADIUMS.forEach((s) => { obj[s.id] = genSeats(s.id); });
    return obj;
  });
  const [bookings, setBookings] = useState([]);
  const [view, setView] = useState("cover");
  const [selectedStadiumId, setSelectedStadium] = useState(SEED_STADIUMS[0].id);

  const addStadium = (s) => {
    setStadiums((prev) => [...prev, s]);
    setSeatsByStadium((prev) => ({ ...prev, [s.id]: genSeats(s.id) }));
  };
  const addEvent = (e) => setEvents((prev) => [...prev, e]);

  // Returns true on success, false if the seat was already taken
  // (e.g. booked in another tab/session) — the UI surfaces this.
  const bookSeat = (stadiumId, seatId, eventId) => {
    const currentSeats = seatsByStadium[stadiumId];
    const seat = currentSeats.find((s) => s.id === seatId);
    const updated = bookSeatSafely(currentSeats, seatId);
    if (!updated) return false;
    setSeatsByStadium((prev) => ({ ...prev, [stadiumId]: updated }));
    setBookings((prev) => [...prev, { id: "bk" + Date.now(), stadiumId, seatId, eventId, price: seat.price, paymentStatus: "paid", bookedAt: new Date().toISOString() }]);
    return true;
  };

  const selectedStadium = stadiums.find((s) => s.id === selectedStadiumId) || stadiums[0];

  return (
    <div style={{ minHeight: "100vh", background: T.bg, fontFamily: "Inter, sans-serif" }}>
      <style>{FONT_IMPORT}{`
        * { box-sizing: border-box; }
        select, input { font-family: inherit; }
        ::selection { background: ${T.amber}; color: #1a1305; }
        button { font: inherit; }
        a, button, input, select, [tabindex] { outline: none; }
        .focusable:focus-visible, a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible {
          outline: 2px solid ${T.amber};
          outline-offset: 2px;
        }
        .seat-btn:focus-visible { outline-offset: 1px; }
        @keyframes coverBadge { from { opacity: 0; transform: scale(0.6); } to { opacity: 1; transform: scale(1); } }
        @keyframes coverTitle { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes coverTag { from { opacity: 0; } to { opacity: 1; } }
        @keyframes coverPulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          * { transition: none !important; animation: none !important; }
        }
      `}</style>

      {view === "cover" ? (
        <CoverPage onEnter={() => setView("home")} />
      ) : (
        <>
          <NavBar view={view} setView={setView} />

      {view === "home" && (
        <Home stadiums={stadiums} events={events} seatsByStadium={seatsByStadium} setView={setView} setSelectedStadium={setSelectedStadium} />
      )}
      {view === "stadium" && (
        <StadiumDetail stadium={selectedStadium} seats={seatsByStadium[selectedStadium.id]} parking={parking} events={events} setView={setView} />
      )}
      {view === "booking" && (
        <Booking stadiums={stadiums} selectedStadiumId={selectedStadiumId} setSelectedStadium={setSelectedStadium} events={events} seatsByStadium={seatsByStadium} bookSeat={bookSeat} />
      )}
      {view === "events" && (
        <Events events={events} stadiums={stadiums} seatsByStadium={seatsByStadium} setSelectedStadium={setSelectedStadium} setView={setView} />
      )}
      {view === "dashboard" && (
        <Dashboard stadiums={stadiums} seatsByStadium={seatsByStadium} bookings={bookings} parking={parking} />
      )}
      {view === "assistant" && (
        <Assistant stadiums={stadiums} events={events} />
      )}
      {view === "admin" && (
        <Admin stadiums={stadiums} addStadium={addStadium} addEvent={addEvent} bookings={bookings} events={events} />
      )}
        </>
      )}
    </div>
  );
}
