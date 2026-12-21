import test from 'node:test';
import assert from 'node:assert/strict';
import { fileAction, runAction, calculate, listEntries } from '../src/lib/actions.ts';
test('arithmetic, expression validation and unit conversion', () => {
  assert.equal(calculate('2*(3+4)^2'), 98);
  assert.equal(calculate('3 + 2 * 4'), 11);
  assert.equal(calculate('-2^2'), -4);
  for (const input of ['1 / 0', 'console.log(1)', '1 +', '(2*4', '2(5)'])
    assert.throws(() => calculate(input));
  assert.equal(runAction('what is 765 plus 765?', []).text, '765+765 = 1530');
  assert.match(runAction('Calculate 18% of 2250', []).text, /405$/);
  assert.match(runAction('Convert 5 km to miles', []).text, /3.106/);
  assert.equal(runAction('write an email about 2 + 2', []), null);
  assert.equal(runAction('Write a poem', []), null);
});
test('checklists change only on explicit commands', () => {
  const a = runAction('Create a checklist: Study, Walk', []).items;
  assert.equal(a.length, 2);
  assert.equal(runAction('Explain how to add task: study', a), null);
  const b = runAction('Mark task 2 as done', a).items;
  assert.equal(a[1].done, false);
  assert.equal(b[1].done, true);
  assert.deepEqual(runAction('Reopen 2', b).items, a);
  assert.match(runAction('show my tasks', b).text, /✓ Walk/);
  assert.equal(runAction('Add task: Review notes', a).items.length, 3);
  assert.equal(runAction('Count words: one two three', a).text, '3 words · 13 characters');
});
test('only imports list labels and ignores duplicates', () => {
  assert.deepEqual(listEntries('My plan\n1. Read\n- [ ] Write, revise\n• Read\nSummary'), [
    'Read',
    'Write, revise',
  ]);
});
test('file facts are quoted and conflicting statements are not guessed', () => {
  assert.equal(
    fileAction('What is the deadline?', 'The deadline is Tuesday. Bring ID.').text,
    'From your file\n“Tuesday.”',
  );
  assert.equal(fileAction('Who is the lead?', 'The lead is Alex. The lead is Pat.'), null);
  assert.match(fileAction('Count words', 'one two three').text, /^3 words/);
  assert.equal(fileAction('Summarize this', 'Any source.'), null);
});
