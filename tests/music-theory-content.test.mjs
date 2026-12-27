import test from 'node:test';
import assert from 'node:assert/strict';
import {CHORDS, MISSIONS, STAGES, getMission, pitch} from '../src/music-theory/content.js';
import {evaluateSelection, initialSelection, isMissionComplete, describeCombination, guideMotion, getChoice} from '../src/music-theory/rules.js';

test('four stages in requested order with unique missions and complete metadata',()=>{
  assert.deepEqual(STAGES.map(s=>s.id),['jazz-chord','tension','guide-tone','ii-v-i']);
  assert.deepEqual(STAGES.map(s=>s.missions.length),[9,6,4,6]);
  assert.equal(new Set(MISSIONS.map(m=>m.id)).size,MISSIONS.length);
  for (const stage of STAGES) {
    assert.ok(stage.missions.some(m=>m.core));
    for (const m of stage.missions) {
      assert.equal(m.stageId,stage.id);
      assert.ok(m.context && m.prompt && m.hints.length && m.explanation && m.completionRule);
      assert.ok(m.choices.length>1 && m.slots.length>0);
      assert.ok(new Set(m.choices.map(t=>t.id)).size===m.choices.length);
      assert.equal(new Set(m.slots.map(s=>s.id)).size,m.slots.length);
      for (const s of m.slots) {
        assert.equal(m.target[s.id],s.expected);
        assert.ok(getChoice(m,s.expected),m.id);
        if (s.initial) assert.equal(s.initial,s.expected);
      }
      for (const f of [...m.comparison.base,...m.comparison.target]) {
        assert.ok(f.label && f.notes.length);
        assert.ok(f.notes.every(n=>Number.isInteger(n)&&n>=0&&n<=127));
      }
      for (const t of m.choices) {
        assert.deepEqual(t.notes,t.pitches.map(p=>p.midi));
        for (const p of t.pitches) assert.equal(pitch(p.spelling).midi,p.midi);
      }
      if (m.mode==='listen') assert.equal(m.core,false);
    }
  }
});

test('every open slot has a unique valid correct answer and incorrect options return feedback',()=>{
  for (const m of MISSIONS) {
    const selected = initialSelection(m);
    assert.equal(isMissionComplete(m,selected),false,m.id);
    for (const s of m.slots) {
      if (s.initial) {
        assert.equal(evaluateSelection(m,s.id,s.expected).valid,false);
      } else {
        const correct = m.choices.filter(t=>evaluateSelection(m,s.id,t.id).correct);
        assert.deepEqual(correct.map(t=>t.id),[s.expected],m.id);
        const bad = m.choices.find(t=>t.id!==s.expected);
        const result = evaluateSelection(m,s.id,bad.id);
        assert.equal(result.correct,false);
        assert.equal(result.valid,true);
        assert.ok(result.explanation.length>0);
        selected[s.id]=s.expected;
      }
    }
    assert.ok(isMissionComplete(m,selected),m.id);
    const combination = describeCombination(m,selected);
    assert.ok(combination.label && combination.description && combination.frames.length,m.id);
    assert.deepEqual(combination.frames.map(f=>f.notes),m.comparison.target.map(f=>f.notes),m.id);
  }
});

test('C6, C7, Cmaj7 and Cadd9 get real labels for wrong or correct picks',()=>{
  const m=getMission('jc-cmaj7');
  const cases=[['A4','C6',[60,64,67,69]],['B♭4','C7',[60,64,67,70]],
    ['B4','Cmaj7',[60,64,67,71]],['D5','Cadd9',[60,64,67,74]]];
  for (const [spelling,label,notes] of cases) {
    const t=m.choices.find(t=>t.spelling===spelling);
    const result=describeCombination(m,{added:t.id});
    assert.equal(result.label,label);
    assert.deepEqual(result.notes,notes);
  }
  const n=getMission('t-9');
  assert.deepEqual(n.comparison.target[0].notes,[60,64,67,71,74]);
  assert.equal(n.comparison.target[0].label,'Cmaj9');
});

test('altered tension spelling and actual semitones preserve the theoretical names',()=>{
  assert.equal(pitch('A♯4').midi,pitch('B♭4').midi);
  assert.notEqual(pitch('A♯4').spelling,pitch('B♭4').spelling);
  for (const [missionId,spelling,interval] of [['t-b9','A♭4',13],['t-s9','A♯4',15],['t-b13','E♭5',20]]) {
    const m=getMission(missionId);
    const expected=getChoice(m,m.slots[0].expected);
    assert.equal(expected.spelling,spelling);
    assert.equal(expected.notes[0]-CHORDS.G7.notes[0],interval);
  }
  assert.equal(getMission('t-s11').comparison.target[0].notes.at(-1)-60,18);
  assert.equal(getMission('t-add13').comparison.target[0].notes.at(-1)-60,21);
});

test('guide path retains common tones and descends a half step in each voice',()=>{
  const m=getMission('g-line');
  const get=(id)=>getChoice(m,m.slots.find(s=>s.id===id).expected);
  assert.deepEqual(guideMotion(get('dm-upper'),get('g-upper')),{interval:0,label:'유지'});
  assert.deepEqual(guideMotion(get('dm-lower'),get('g-lower')),{interval:-1,label:'반음 하행'});
  assert.deepEqual(guideMotion(get('g-upper'),get('c-upper')),{interval:-1,label:'반음 하행'});
  assert.deepEqual(guideMotion(get('g-lower'),get('c-lower')),{interval:0,label:'유지'});
  assert.deepEqual(m.comparison.target.map(f=>f.notes),[[50,60,65],[43,59,65],[48,59,64]]);
});

test('major and minor ii–V–I stages include exact chord spellings',()=>{
  for (const [missionId,labels] of [['p-c',['Dm7','G7','Cmaj7']],['p-f',['Gm7','C7','Fmaj7']],
    ['p-bb',['Cm7','F7','B♭maj7']],['p-minor',['Dm7♭5','G7(♭9)','Cm7']]]) {
    assert.deepEqual(getMission(missionId).comparison.target.map(f=>f.label),labels);
  }
  assert.equal(CHORDS.Dm7b5.spelling,'D·F·A♭·C');
  assert.equal(CHORDS.G7b9.spelling,'G·B·D·F·A♭');
  assert.equal(CHORDS.Cm7.spelling,'C·E♭·G·B♭');
});

test('unknown token or locked slot never scores and unknown chord stays unnamed',()=>{
  const m=getMission('jc-build');
  assert.equal(evaluateSelection(m,'root','does-not-exist').valid,false);
  assert.equal(evaluateSelection(m,'unknown',m.choices[0].id).valid,false);
  const g=getMission('g-line');
  assert.equal(evaluateSelection(g,'dm-upper',g.slots[0].expected).valid,false);
  const list=m.choices;
  const selected={root:list.find(t=>t.spelling==='C4').id,third:list.find(t=>t.spelling==='F4').id};
  assert.match(describeCombination(m,selected).label,/현재 구성음/);
  assert.equal(isMissionComplete(m,selected),false);
});
