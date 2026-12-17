import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { statusQuery } from '../src/lesson/defense.ts'

test('No verified member means no status query', () => {
  for (const missing of [null, undefined, '', '  ']) {
    assert.equal(statusQuery(missing, 'F01'), null)
  }
})

test('Filing number and verified identity are bound separately to a fixed statement', () => {
  const first = statusQuery('M01', 'F01')
  const second = statusQuery('M02', 'F02')
  assert.equal(first.text, second.text)
  assert.deepEqual(first.values, ['F01', 'M01'])
  assert.deepEqual(second.values, ['F02', 'M02'])
})

test('The displayed statement returns only the requested filing status for its verified owner', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`
    CREATE TABLE filings (filing_id TEXT PRIMARY KEY, member_id TEXT, status TEXT);
    INSERT INTO filings VALUES ('F01', 'M01', '待核验'), ('F02', 'M02', '已受理');
  `)
  const lookup = (member, filing) => {
    const { text, values } = statusQuery(member, filing)
    // SQLite treats PostgreSQL's numbered placeholders as named parameters.
    return db.prepare(text).all({ $1: values[0], $2: values[1] }).map(row => ({ ...row }))
  }
  assert.deepEqual(lookup('M01', 'F01'), [{ status: '待核验' }])
  assert.deepEqual(lookup('M02', 'F02'), [{ status: '已受理' }])
  assert.deepEqual(lookup('M01', 'F02'), [])
  assert.deepEqual(lookup('M02', 'F01'), [])
  assert.deepEqual(lookup('M01', 'F03'), [])
})
