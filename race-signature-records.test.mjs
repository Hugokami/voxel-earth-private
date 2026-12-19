import {test} from 'node:test';
import assert from 'node:assert/strict';
import {career} from './js/career.js';
import {validGhost} from './js/race-events.js';
import {careerRaceDiscipline,ghostRecordKey,paceKey,supportsSignatureRacing,validSplits} from './js/race-pace.js';

test('Classic pace and ghost keys stay byte-for-byte, including implicit rules',()=>{
  for(const format of ['Grand Prix','Time Attack','Endurance','Championship','Hyperloop']){
    for(const lap of [0,1]){
      const expected='ve_pace_1:lantern_market:carA:'+format+':'+(lap||format==='Time Attack'?'flying':'grid');
      assert.equal(paceKey('lantern_market','carA',format,lap),expected);
      assert.equal(paceKey('lantern_market','carA',format,lap,'classic'),expected);
    }
    assert.equal(careerRaceDiscipline(format),format);
  }
  assert.equal(paceKey('lantern_market','carA','Drift King',0),null);
  assert.equal(ghostRecordKey('lantern_market','carA'),'ve_ghost_1_lantern_market_carA');
  assert.equal(ghostRecordKey('lantern_market','carA','classic'),'ve_ghost_1_lantern_market_carA');
});

test('Signature targets only opted-in formats and uses versioned, unambiguous local keys',()=>{
  const pace=(t,c,f,l)=>paceKey(t,c,f,l,'signature');
  const ghost=(t,c)=>ghostRecordKey(t,c,'signature');
  assert.equal(pace('lantern_market','carA','Grand Prix',0),'ve_race_signature_1:pace:["lantern_market","carA","Grand Prix","grid"]');
  assert.equal(ghost('lantern_market','carA'),'ve_race_signature_1:ghost:["lantern_market","carA","Time Attack","flying"]');
  assert.notEqual(pace('r:x','y','Grand Prix',0),pace('r','x:y','Grand Prix',0));
  assert.notEqual(ghost('a_b','c'),ghost('a','b_c'));
  assert.notEqual(pace('track','carA','Grand Prix',0),pace('track','carA','Grand Prix',1));
  assert.notEqual(pace('track','carA','Grand Prix',1),pace('track','carA','Time Attack',1));
  assert.notEqual(pace('track','carA','Grand Prix',1),pace('other','carA','Grand Prix',1));
  assert.notEqual(pace('track','carA','Grand Prix',1),pace('track','carB','Grand Prix',1));
  assert.ok(supportsSignatureRacing('Time Attack')&&supportsSignatureRacing('Grand Prix'));
  assert.equal(pace('track','car','Championship',0),null);
  assert.equal(careerRaceDiscipline('Championship','signature'),null);
  assert.equal(paceKey('track','car','Grand Prix',0,'bad-rules'),null);
  assert.equal(ghostRecordKey('track','car','bad-rules'),null);
  assert.equal(ghost('','carA'),null);
});

test('Signature can save its first clean replay without inheriting or overwriting Classic',()=>{
  const inputs=['lantern_market','carA'];
  const classicGhost=ghostRecordKey(...inputs),otherGhost=ghostRecordKey(...inputs,'signature');
  const classicPace=paceKey(...inputs,'Time Attack',0),otherPace=paceKey(...inputs,'Time Attack',0,'signature');
  const tape=[[0,0,0,0,0],[10,1,0,0,0]],splits=[5,10];
  const state=new Map([[classicGhost,JSON.stringify(tape)],[classicPace,JSON.stringify(splits)]]);
  assert.ok(validGhost(JSON.parse(state.get(classicGhost))));
  assert.equal(state.has(otherGhost),false);
  assert.equal(state.has(otherPace),false);
  const laterTape=[[0,0,0,0,0],[12,1,0,0,0]],laterSplits=[6,12];
  assert.ok(validGhost(laterTape)&&validSplits(laterSplits,2));
  state.set(otherGhost,JSON.stringify(laterTape));state.set(otherPace,JSON.stringify(laterSplits));
  assert.equal(state.get(classicGhost),JSON.stringify(tape));
  assert.equal(state.get(classicPace),JSON.stringify(splits));
  assert.equal(state.has(ghostRecordKey('lantern_market','carB','signature')),false);
});

test('an existing Career award and wallet use the same amount without replacing Classic best time',()=>{
  const key='ve_challenges_v1',classic='Lantern Market · Time Attack';
  const db=new Map([[key,JSON.stringify({credits:37,career:{migrated:true,records:{[classic]:12},walletOwned:['prism'],walletStyles:{trail:'prism'}}})]]);
  const service=career({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)},()=>0);
  const discipline=careerRaceDiscipline('Time Attack','signature');
  const award=service.award(100,{mode:'race',track:'Lantern Market',discipline,rank:1,car:'carA',complete:true,time:10});
  assert.equal(award.total,100);
  assert.equal(award.data.credits,137);
  assert.equal(award.data.career.races,1);
  assert.equal(award.data.career.records[classic],12);
  assert.equal(award.data.career.records['Lantern Market · '+discipline],10);
  assert.deepEqual(award.data.career.walletStyles,{trail:'prism'});
});
