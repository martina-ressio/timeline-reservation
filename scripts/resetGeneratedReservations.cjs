#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const target = path.resolve(__dirname, "../src/data/generated-reservations.json");
fs.writeFileSync(target, "[\n]\n");
console.log(`Cleared generated reservations -> ${target}`);
