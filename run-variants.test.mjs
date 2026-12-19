import test from 'node:test';
import assert from 'node:assert/strict';
import {variant,personalBest,nextLayout,stream} from './js/run-variants.js';
import {missions} from './js/challenge-rules.js';

test('daily seed is stable through UTC day and changes with mode or day',()=>{
  const seeds=new Set();
  for(const id of Object.keys(missions)){
    const a=variant(id,'daily',0,new Date('2026-12-12T00:00:00Z'));
    const b=variant(id,'daily',0,new Date('2026-12-12T23:59:59Z'));
    const c=variant(id,'daily',0,new Date('2026-12-13T00:00:00Z'));
    assert.deepEqual(a,b);
    assert.notEqual(b.seed,c.seed);
    assert.ok(a.levels.every(n=>n===0));
    const x=stream(a.seed),y=stream(b.seed);
    for(let i=0;i<100;i++)assert.equal(x(),y());
    seeds.add(a.seed);
  }
  assert.equal(seeds.size,4);
});
test('personal scores cannot overwrite campaign data and endless rotations avoid adjacent repeats',()=>{
  const data=new Map([['ve_challenges_v1','original']]);
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  for(const [id,m] of Object.entries(missions)){
    const endless=variant(id,'endless'),daily=variant(id,'daily');
    assert.equal(personalBest(storage,endless,400),400);
    assert.equal(personalBest(storage,endless,100),400);
    assert.equal(personalBest(storage,daily),0);
    assert.equal(personalBest(storage,variant(id,'practice',1)),0);
    let stage=0;
    for(let i=0;i<1000;i++){
      const next=nextLayout(id,stage,endless.seed,i);
      assert.ok(m.stages[next]);assert.notEqual(stage,next);stage=next;
    }
  }
  assert.equal(data.get('ve_challenges_v1'),'original');
  assert.throws(()=>variant('plane','practice',99));
});
