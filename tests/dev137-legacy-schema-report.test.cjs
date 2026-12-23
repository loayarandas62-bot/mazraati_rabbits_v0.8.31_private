'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sql = fs.readFileSync(
  path.join(__dirname, '..', 'supabase', 'diagnostics', '20261214_readonly_legacy_compatibility_report.sql'),
  'utf8'
);

test('legacy compatibility report is read-only and scopes itself to public base tables', () => {
  assert.match(sql, /information_schema\.columns/i);
  assert.match(sql, /information_schema\.tables/i);
  assert.match(sql, /c\.table_schema = 'public'/i);
  assert.match(sql, /t\.table_type = 'BASE TABLE'/i);
  assert.doesNotMatch(sql, /\b(insert\s+into|update\s+\w|delete\s+from|alter\s+table|drop\s+table|create\s+table)\b/i);
});

test('legacy report recognizes old membership and rabbit column naming variants', () => {
  assert.match(sql, /'user_id','iduser_id','userid'/i);
  assert.match(sql, /'role','farm_role','farmrole'/i);
  assert.match(sql, /'rabbit_number','rabbitnumber','rabbit_no'/i);
  assert.match(sql, /'birth_date','birthdate'/i);
  assert.match(sql, /'mother_number','mothernumber'/i);
  assert.match(sql, /'legacy_membership_candidate'/i);
  assert.match(sql, /'legacy_rabbit_records_candidate'/i);
});

test('legacy report explicitly reports whether farm_id exists instead of assuming it', () => {
  assert.match(sql, /has_farm_id/i);
  assert.match(sql, /'farm_id','farmid'/i);
  assert.match(sql, /columns\s*$/im);
});
