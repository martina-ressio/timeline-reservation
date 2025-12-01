#!/usr/bin/env node
// Simple generator for stress-testing data sets. Run with:
//   node scripts/generateReservations.cjs 200 2025-10-15
// or specify an output path (use "-" for stdout):
//   node scripts/generateReservations.cjs 200 2025-10-15 ./tmp.json
// Arguments: [count] [date] [outputPath?]

const fs = require("fs");
const path = require("path");

const STATUSES = [
  "PENDING",
  "CONFIRMED",
  "SEATED",
  "FINISHED",
  "NO_SHOW",
  "CANCELLED",
];
const REGULAR_PRIORITIES = ["STANDARD", "VIP"];
const LARGE_GROUP_THRESHOLD = 6;
const TABLES = [
  { id: "T1", sectorId: "S1", name: "Table 1", capacity: { min: 2, max: 2 } },
  { id: "T2", sectorId: "S1", name: "Table 2", capacity: { min: 2, max: 2 } },
  { id: "T3", sectorId: "S1", name: "Table 3", capacity: { min: 2, max: 4 } },
  { id: "T4", sectorId: "S1", name: "Table 4", capacity: { min: 2, max: 4 } },
  { id: "T5", sectorId: "S1", name: "Table 5", capacity: { min: 2, max: 4 } },
  { id: "T6", sectorId: "S1", name: "Table 6", capacity: { min: 4, max: 6 } },
  { id: "T7", sectorId: "S1", name: "Table 7", capacity: { min: 4, max: 6 } },
  { id: "T8", sectorId: "S1", name: "Table 8", capacity: { min: 4, max: 8 } },
  { id: "T9", sectorId: "S1", name: "Table 9", capacity: { min: 4, max: 8 } },
  { id: "T10", sectorId: "S1", name: "Table 10", capacity: { min: 2, max: 4 } },
  { id: "T11", sectorId: "S1", name: "Table 11", capacity: { min: 2, max: 2 } },
  { id: "T12", sectorId: "S1", name: "Table 12", capacity: { min: 2, max: 4 } },
  { id: "T13", sectorId: "S1", name: "Table 13", capacity: { min: 2, max: 3 } },
  { id: "T14", sectorId: "S2", name: "Table 14", capacity: { min: 2, max: 4 } },
  { id: "T15", sectorId: "S2", name: "Table 15", capacity: { min: 2, max: 4 } },
  { id: "T16", sectorId: "S2", name: "Table 16", capacity: { min: 2, max: 4 } },
  { id: "T17", sectorId: "S2", name: "Table 17", capacity: { min: 2, max: 4 } },
  { id: "T18", sectorId: "S2", name: "Table 18", capacity: { min: 4, max: 6 } },
  { id: "T19", sectorId: "S2", name: "Table 19", capacity: { min: 4, max: 8 } },
  { id: "T20", sectorId: "S2", name: "Table 20", capacity: { min: 4, max: 8 } },
];

// Service window constants so slot math stays centralized.
const START_HOUR = 11;
const END_HOUR = 24;
const SLOT_MINUTES = 15;
const SERVICE_MINUTES = (END_HOUR - START_HOUR) * 60;
const MIN_DURATION_SLOTS = 6; // 90 minutes minimum (6 slots * 15 min)
const MAX_DURATION_SLOTS = 16; // 4 hours maximum (16 slots * 15 min)
const MIN_BREAK_SLOTS = 1;
const MAX_BREAK_SLOTS = 3;

const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const ISODate = (baseDate, minutesFromOpen, dayOffset = 0) => {
  const [year, month, day] = baseDate.split("-").map(Number);
  const date = new Date(
    Date.UTC(year, month - 1, day + dayOffset, START_HOUR, 0, 0),
  );
  date.setUTCMinutes(minutesFromOpen);
  return date.toISOString().replace(".000", "");
};

// Build the JSON payload for a single reservation with derived fields.
const buildReservationRecord = ({
  index,
  date,
  dayOffset,
  table,
  startMinutes,
  durationMinutes,
}) => {
  const startTime = ISODate(date, startMinutes, dayOffset);
  const endTime = ISODate(date, startMinutes + durationMinutes, dayOffset);
  const partySize = randomInt(table.capacity.min, table.capacity.max);
  const priority =
    partySize >= LARGE_GROUP_THRESHOLD
      ? "LARGE_GROUP"
      : randomItem(REGULAR_PRIORITIES);

  return {
    id: `RES_GEN_${index}`,
    tableId: table.id,
    customer: {
      name: `Guest ${index}`,
      phone: `+1-555-01${(index % 100).toString().padStart(2, "0")}`,
      email: `guest${index}@example.com`,
    },
    partySize,
    startTime,
    endTime,
    durationMinutes,
    status: randomItem(STATUSES),
    priority,
    notes: Math.random() > 0.9 ? "Generated for stress testing" : undefined,
    source: randomItem(["app", "web", "phone", "walkin"]),
    createdAt: startTime,
    updatedAt: endTime,
  };
};

// Walk a single table sequentially through the day to avoid overlaps.
const generateSequentialBlocks = ({
  table,
  date,
  dayOffset,
  reservations,
  count,
}) => {
  let cursor = randomInt(0, 2) * SLOT_MINUTES;
  while (
    cursor + MIN_DURATION_SLOTS * SLOT_MINUTES <= SERVICE_MINUTES &&
    reservations.length < count
  ) {
    const durationSlots = randomInt(MIN_DURATION_SLOTS, MAX_DURATION_SLOTS);
    const durationMinutes = durationSlots * SLOT_MINUTES;
    if (cursor + durationMinutes > SERVICE_MINUTES) {
      break;
    }

    const nextIndex = reservations.length + 1;
    reservations.push(
      buildReservationRecord({
        index: nextIndex,
        date,
        dayOffset,
        table,
        startMinutes: cursor,
        durationMinutes,
      }),
    );

    const breakSlots = randomInt(MIN_BREAK_SLOTS, MAX_BREAK_SLOTS);
    cursor += durationMinutes + breakSlots * SLOT_MINUTES;
  }
};

const [
  countArg = "200",
  dateArg = new Date().toISOString().slice(0, 10),
  outArg,
] = process.argv.slice(2);
const count = Number(countArg);
if (Number.isNaN(count) || count <= 0) {
  console.error("Count must be a positive number");
  process.exit(1);
}

const reservations = [];
let dayOffset = 0;

while (reservations.length < count) {
  for (const table of TABLES) {
    if (reservations.length >= count) {
      break;
    }

    generateSequentialBlocks({
      table,
      date: dateArg,
      dayOffset,
      reservations,
      count,
    });
  }

  dayOffset += 1;
}

if (reservations.length > count) {
  reservations.length = count;
}

const json = JSON.stringify(reservations, null, 2);
const outputPath =
  outArg ?? path.resolve(__dirname, "../src/data/generated-reservations.json");

if (outputPath === "-") {
  process.stdout.write(json);
} else {
  fs.writeFileSync(outputPath, json);
  console.log(`Generated ${count} reservations -> ${outputPath}`);
}
