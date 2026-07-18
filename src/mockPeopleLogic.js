/**
 * Local "AI-style" analytics engine.
 *
 * This replaces live calls to the Anthropic API with logic that runs
 * entirely offline against the 150-person MOCK_PEOPLE dataset. No API key,
 * no network request. It still produces the same kind of output the
 * dashboard/chatbot need (a crowd briefing, answers to natural questions),
 * just via straightforward aggregation + template text instead of an LLM.
 *
 * Swap-back note: if you later want real generative answers, replace
 * `generateCrowdInsight` / `answerAssistantQuestion` with a fetch to your
 * own backend proxy that holds an Anthropic API key server-side. Keep the
 * stats functions (`gateLoad`, `demographics`, etc.) — they're useful either way.
 */

/** Attendee count and % breakdown per gate (whole dataset, or one stadium). */
function gateLoad(people, stadiumId) {
  const pool = stadiumId ? people.filter((p) => p.stadiumId === stadiumId) : people;
  const counts = {};
  pool.forEach((p) => { counts[p.gate] = (counts[p.gate] || 0) + 1; });
  const total = pool.length || 1;
  return Object.entries(counts)
    .map(([gate, count]) => ({ gate, count, pct: Math.round((count / total) * 100) }))
    .sort((a, b) => b.count - a.count);
}

/** The single busiest gate, or null if there's no data. */
function busiestGate(people, stadiumId) {
  const load = gateLoad(people, stadiumId);
  return load.length ? load[0] : null;
}

/** Age/gender/ticket-type breakdown. */
function demographics(people) {
  if (people.length === 0) return { avgAge: 0, genderSplit: {}, ticketSplit: {} };
  const avgAge = Math.round(people.reduce((s, p) => s + p.age, 0) / people.length);
  const genderSplit = {};
  const ticketSplit = {};
  people.forEach((p) => {
    genderSplit[p.gender] = (genderSplit[p.gender] || 0) + 1;
    ticketSplit[p.ticketType] = (ticketSplit[p.ticketType] || 0) + 1;
  });
  return { avgAge, genderSplit, ticketSplit };
}

/** Check-in rate as a whole-number percentage. */
function checkInRate(people) {
  if (people.length === 0) return 0;
  return Math.round((people.filter((p) => p.checkedIn).length / people.length) * 100);
}

/** Most represented home city among attendees. */
function topCity(people) {
  const counts = {};
  people.forEach((p) => { counts[p.city] = (counts[p.city] || 0) + 1; });
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return entries.length ? { city: entries[0][0], count: entries[0][1] } : null;
}

/** People attending a specific stadium (and optionally a specific event). */
function peopleAt(people, stadiumId, eventId) {
  return people.filter((p) => p.stadiumId === stadiumId && (!eventId || p.eventId === eventId));
}

/**
 * Builds a short ops-style crowd briefing purely from local stats —
 * this is what the Dashboard's "Generate" button calls instead of the
 * Anthropic API.
 */
function generateCrowdInsight(people, stadiums) {
  const rate = checkInRate(people);
  const gate = busiestGate(people);
  const { avgAge, genderSplit } = demographics(people);
  const busiestStadium = stadiums
    .map((s) => ({ s, count: peopleAt(people, s.id).length }))
    .sort((a, b) => b.count - a.count)[0];

  const genderLine = Object.entries(genderSplit)
    .map(([g, c]) => `${c} ${g.toLowerCase()}`)
    .join(", ");

  const lines = [
    `${busiestStadium.s.name} is currently the busiest venue with ${busiestStadium.count} tracked attendees.`,
    gate ? `${gate.gate} is the most congested entry point, handling ${gate.pct}% of foot traffic — consider opening an extra lane or redirecting flow to a quieter gate.` : `No gate data available yet.`,
    `${rate}% of attendees have checked in so far. Average attendee age is ${avgAge}, with a split of ${genderLine}.`,
    rate < 50
      ? `Check-in pace is slow relative to event time — a reminder push notification could help smooth the entry curve before kickoff.`
      : `Check-in pace looks healthy — no immediate action needed beyond monitoring the busiest gate.`,
  ];
  return lines.join(" ");
}

/**
 * Very small rule-based intent matcher for the AI Assistant chat — looks
 * for keywords in the question and answers from local stats. Falls back to
 * a helpful default if nothing matches.
 */
function answerAssistantQuestion(question, people, stadiums, events) {
  const q = question.toLowerCase();

  const findStadium = () => stadiums.find((s) => q.includes(s.name.toLowerCase()) || q.includes(s.city.toLowerCase()));

  if (q.includes("busiest") && q.includes("gate")) {
    const stadium = findStadium();
    const gate = busiestGate(people, stadium?.id);
    if (!gate) return "I don't have gate data for that yet.";
    return stadium
      ? `At ${stadium.name}, ${gate.gate} is busiest right now with ${gate.pct}% of tracked foot traffic.`
      : `Across all venues, ${gate.gate} is busiest with ${gate.pct}% of tracked foot traffic.`;
  }

  if (q.includes("least crowd") || q.includes("less crowded") || q.includes("quietest")) {
    const counts = stadiums.map((s) => ({ s, count: peopleAt(people, s.id).length })).sort((a, b) => a.count - b.count);
    const least = counts[0];
    return `${least.s.name} in ${least.s.city} currently has the fewest tracked attendees (${least.count}).`;
  }

  if (q.includes("parking")) {
    const stadium = findStadium();
    if (stadium) return `${stadium.name} has parking listed among its facilities — check the Stadium Detail page for live slot counts.`;
    return "Every venue in the directory lists its parking slot availability on its Stadium Detail page.";
  }

  if (q.includes("check") && q.includes("in")) {
    const stadium = findStadium();
    const pool = stadium ? peopleAt(people, stadium.id) : people;
    return `${checkInRate(pool)}% of tracked attendees${stadium ? ` at ${stadium.name}` : ""} have checked in so far.`;
  }

  if (q.includes("event") || q.includes("match") || q.includes("concert") || q.includes("tournament")) {
    const stadium = findStadium();
    const relevant = stadium ? events.filter((e) => e.stadiumId === stadium.id) : events;
    if (relevant.length === 0) return "I couldn't find an event matching that.";
    const e = relevant[0];
    return `${e.title} — ${e.date} at ${e.time}${stadium ? ` at ${stadium.name}` : ""}.`;
  }

  const stadium = findStadium();
  if (stadium) {
    const pool = peopleAt(people, stadium.id);
    return `${stadium.name} (${stadium.city}) currently has ${pool.length} tracked attendees and ${checkInRate(pool)}% checked in.`;
  }

  return "I can help with busiest gates, crowd levels, check-in rates, parking, and upcoming events — try asking about one of those, or name a stadium.";
}

export {
  gateLoad,
  busiestGate,
  demographics,
  checkInRate,
  topCity,
  peopleAt,
  generateCrowdInsight,
  answerAssistantQuestion,
};
