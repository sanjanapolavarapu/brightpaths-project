import assert from "node:assert/strict";
import test from "node:test";
import { readVolunteerCsv, tagIdsForLabels } from "./import-csv.ts";

const tags = [
  { id: 1, name: "First Steps bags" },
  { id: 2, name: "Childcare" },
  { id: 3, name: "Family Resource Closet" },
  { id: 4, name: "Donation drives" },
  { id: 5, name: "Events and community" },
];

test("a full spreadsheet keeps name, phone, role, availability, background, and interests", () => {
  const csv = [
    "Name,Email,Phone,Role,Availability,Background check,Interests",
    "Jane Doe,jane@example.org,(706) 555-0101,Intern,Weekday mornings,Approved,\"First Steps bags, Childcare\"",
    "Sam Lee,sam@example.org,706-555-0102,Volunteer,Weekends,Not approved,Donation drives",
    "Alex Staff,staff@example.org,706-555-0103,Staff,Weekdays,Approved,Childcare",
  ].join("\n");
  const parsed = readVolunteerCsv(csv);
  assert.equal("error" in parsed, false);
  if ("error" in parsed) return;
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.skipped, 1);
  assert.deepEqual(parsed.rows[0], {
    name: "Jane Doe",
    email: "jane@example.org",
    phone: "(706) 555-0101",
    role: "intern",
    availability: "Weekday mornings",
    background: "approved",
    tags: ["First Steps bags", "Childcare"],
  });
  assert.equal(parsed.rows[1].background, "not_started");
  assert.deepEqual(tagIdsForLabels(parsed.rows[0].tags, tags), [1, 2]);
  assert.deepEqual(tagIdsForLabels(parsed.rows[1].tags, tags), [4]);
});

test("an interests list written with commas still keeps every interest", () => {
  const csv = [
    "First name,Last name,Email address,Volunteer or intern,Interests",
    "Maya,Chen,maya@example.org,Volunteer,First Steps, Childcare, Closet",
  ].join("\n");
  const parsed = readVolunteerCsv(csv);
  assert.equal("error" in parsed, false);
  if ("error" in parsed) return;
  assert.equal(parsed.rows[0].name, "Maya Chen");
  assert.equal(parsed.rows[0].role, "volunteer");
  assert.deepEqual(tagIdsForLabels(parsed.rows[0].tags, tags), [1, 2, 3]);
});

test("yes and no columns become the matching interests", () => {
  const csv = ["Name,Email,Childcare,Events and community", "Priya Shah,priya@example.org,Yes,No"].join("\n");
  const parsed = readVolunteerCsv(csv);
  assert.equal("error" in parsed, false);
  if ("error" in parsed) return;
  assert.deepEqual(tagIdsForLabels(parsed.rows[0].tags, tags), [2]);
});
