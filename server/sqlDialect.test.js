const test = require('node:test');
const assert = require('node:assert/strict');
const { toPostgresSql } = require('./sqlDialect');

test('converts positional placeholders without changing quoted question marks', () => {
  assert.equal(
    toPostgresSql("SELECT ? AS value, '?' AS question, 'it''s?' AS escaped WHERE id = ?"),
    "SELECT $1 AS value, '?' AS question, 'it''s?' AS escaped WHERE id = $2"
  );
});

test('translates SQLite date functions and case-insensitive collation', () => {
  assert.equal(
    toPostgresSql("SELECT datetime('now', 'localtime'), datetime('now', '-180 days'), date('now', 'localtime'), name COLLATE NOCASE"),
    "SELECT LOCALTIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '-180 days', CURRENT_DATE, name"
  );
});
