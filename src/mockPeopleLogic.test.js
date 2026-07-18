import {
  gateLoad,
  busiestGate,
  demographics,
  checkInRate,
  topCity,
  peopleAt,
  generateCrowdInsight,
  answerAssistantQuestion,
} from "./mockPeopleLogic";

const stadiums = [
  { id: "s1", name: "Alpha Arena", city: "Testville" },
  { id: "s2", name: "Beta Bowl", city: "Sampleton" },
];

const events = [
  { id: "e1", stadiumId: "s1", title: "Alpha Cup Final", date: "2026-08-10", time: "18:00" },
  { id: "e2", stadiumId: "s2", title: "Beta Concert Night", date: "2026-08-12", time: "19:30" },
];

const people = [
  { id: "p1", name: "A", age: 20, gender: "Male", city: "Testville", stadiumId: "s1", eventId: "e1", gate: "Gate 1", checkedIn: true },
  { id: "p2", name: "B", age: 30, gender: "Female", city: "Testville", stadiumId: "s1", eventId: "e1", gate: "Gate 1", checkedIn: true },
  { id: "p3", name: "C", age: 40, gender: "Female", city: "Sampleton", stadiumId: "s1", eventId: "e1", gate: "Gate 2", checkedIn: false },
  { id: "p4", name: "D", age: 25, gender: "Male", city: "Sampleton", stadiumId: "s2", eventId: "e2", gate: "Gate 3", checkedIn: true },
];

describe("gateLoad / busiestGate", () => {
  test("counts and sorts gates by attendance, descending", () => {
    const load = gateLoad(people);
    expect(load[0]).toEqual({ gate: "Gate 1", count: 2, pct: 50 });
  });

  test("can be scoped to a single stadium", () => {
    const load = gateLoad(people, "s2");
    expect(load).toEqual([{ gate: "Gate 3", count: 1, pct: 100 }]);
  });

  test("busiestGate returns the top entry", () => {
    expect(busiestGate(people).gate).toBe("Gate 1");
  });

  test("busiestGate returns null for an empty list", () => {
    expect(busiestGate([])).toBeNull();
  });
});

describe("demographics", () => {
  test("computes average age and gender split", () => {
    const d = demographics(people);
    expect(d.avgAge).toBe(29); // (20+30+40+25)/4 = 28.75 -> 29
    expect(d.genderSplit).toEqual({ Male: 2, Female: 2 });
  });

  test("handles an empty list without dividing by zero", () => {
    expect(demographics([])).toEqual({ avgAge: 0, genderSplit: {}, ticketSplit: {} });
  });
});

describe("checkInRate", () => {
  test("computes the percentage checked in", () => {
    expect(checkInRate(people)).toBe(75); // 3 of 4
  });

  test("returns 0 for an empty list", () => {
    expect(checkInRate([])).toBe(0);
  });
});

describe("topCity", () => {
  test("finds the most represented city", () => {
    expect(topCity(people)).toEqual({ city: "Testville", count: 2 });
  });

  test("returns null for an empty list", () => {
    expect(topCity([])).toBeNull();
  });
});

describe("peopleAt", () => {
  test("filters by stadium", () => {
    expect(peopleAt(people, "s1")).toHaveLength(3);
  });

  test("filters by stadium and event", () => {
    expect(peopleAt(people, "s1", "e1")).toHaveLength(3);
    expect(peopleAt(people, "s1", "no-such-event")).toHaveLength(0);
  });
});

describe("generateCrowdInsight", () => {
  test("produces a non-empty string mentioning the busiest venue and gate", () => {
    const text = generateCrowdInsight(people, stadiums);
    expect(typeof text).toBe("string");
    expect(text.length).toBeGreaterThan(20);
    expect(text).toContain("Alpha Arena"); // s1 has 3 people vs s2's 1
    expect(text).toContain("Gate 1");
  });
});

describe("answerAssistantQuestion", () => {
  test("answers a busiest-gate question", () => {
    const answer = answerAssistantQuestion("which gate is busiest?", people, stadiums, events);
    expect(answer).toContain("Gate 1");
  });

  test("answers a least-crowded question", () => {
    const answer = answerAssistantQuestion("which stadium has the least crowd?", people, stadiums, events);
    expect(answer).toContain("Beta Bowl");
  });

  test("answers a check-in question", () => {
    const answer = answerAssistantQuestion("how many people have checked in?", people, stadiums, events);
    expect(answer).toContain("75%");
  });

  test("falls back gracefully for an unrelated question", () => {
    const answer = answerAssistantQuestion("what's the weather like?", people, stadiums, events);
    expect(answer.length).toBeGreaterThan(0);
  });
});
