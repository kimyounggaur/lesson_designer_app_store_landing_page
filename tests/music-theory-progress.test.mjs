import test from 'node:test';
import assert from 'node:assert/strict';
import {freshProgress, normalizeProgress, stageComplete, stageUnlocked, completeMission, readProgress, saveProgress, clearProgress, PROGRESS_KEY} from '../src/music-theory/progress.js';
import {frequency} from '../src/music-theory/audio.js';
const stages=[{id:'a',missions:[{id:'a1'},{id:'extra',core:false}]},{id:'b',missions:[{id:'b1'}]}];
test('stage sequence uses core missions only',()=>{
  const p=freshProgress();assert.equal(stageUnlocked(p,stages,0),true);assert.equal(stageUnlocked(p,stages,1),false);
  completeMission(p,stages[0],stages[0].missions[0]);assert.equal(stageComplete(p,stages[0]),true);assert.equal(stageUnlocked(p,stages,1),true);
});
test('progress migration accepts only known mission IDs and unique values',()=>{
  const p=normalizeProgress({version:1,muted:false,completed:{a:['a1','a1','missing'],unknown:['x']},recentStage:'a',recentMission:'missing'},stages);
  assert.deepEqual(p.completed,{a:['a1']});assert.equal(p.recentMission,null);assert.equal(p.muted,false);
});
test('local storage recovery, isolated clear and mute',()=>{
  const map=new Map([['lesson-claw-machine:shelf','["app1"]']]);
  const storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k),removeItem:k=>map.delete(k)};
  const p=freshProgress();p.muted=false;assert.equal(saveProgress(storage,p),true);assert.equal(readProgress(storage,stages).muted,false);
  assert.equal(clearProgress(storage).muted,true);assert.equal(map.get('lesson-claw-machine:shelf'),'["app1"]');assert.equal(map.has(PROGRESS_KEY),false);
  map.set(PROGRESS_KEY,'broken');assert.deepEqual(readProgress(storage,stages),freshProgress());
  const blocked={getItem(){throw Error();},setItem(){throw Error();}};assert.deepEqual(readProgress(blocked,stages),freshProgress());assert.equal(saveProgress(blocked,p),false);
});
test('isolated tone frequency uses equal temperament',()=>{assert.equal(frequency(69),440);assert.equal(frequency(81),880);assert.equal(frequency(57),220);});
