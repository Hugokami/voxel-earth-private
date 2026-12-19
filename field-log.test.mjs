import test from 'node:test';
import assert from 'node:assert/strict';
import {readLog,progress,remember} from './js/field-log.js';
import {readSurvival} from './js/survival-rules.js';

test('field log bounds imported data and records discoveries only once',()=>{
  const log=readLog({creatures:['bee','bee',null,1],notes:'a'.repeat(5000)});
  assert.equal(log.notes.length,4000);
  assert.deepEqual(log.creatures,['bee']);
  assert.equal(remember(log,'creatures','bee'),false);
  assert.equal(remember(log,'resources','diamond'),true);
  assert.deepEqual(readLog(JSON.parse(JSON.stringify(log))),log);
});
test('story credits achievements earned out of order without granting unearned chapters',()=>{
  const p=readSurvival({completed:['ruins','relay','watch','cache'],towns:{'0,0':{level:1}}});
  assert.equal(progress(p),0);
  p.log.shelter=true;assert.equal(progress(p),2);
  remember(p.log,'resources','diamond');
  assert.equal(progress(readSurvival(p)),5);
});
