// Pure educational rules. Physical catch success is intentionally a different system.
import { CHORDS } from './content.js';

export const getChoice = (mission, tokenId) => mission.choices.find(token => token.id === tokenId);
export const getSlot = (mission, slotId) => mission.slots.find(slot => slot.id === slotId);
const noteList = values => values.flatMap(token => token ? token.notes : []);
const spelledNotes = values => values.flatMap(token => token?.pitches || []);
const sortedUnique = values=>[...new Set(values)].sort();
const hasSameValues = (a,b) => {
  const x=sortedUnique(a),y=sortedUnique(b);
  return x.length===y.length && x.every((v,i)=>v===y[i]);
};
const pitchClass = midi=>((midi%12)+12)%12;

// Match both spelling and pitch class. Exact MIDI is additionally checked for a slot
// whose target specifies register (guide-tone and other note exercises).
function sameToken(expected, actual) {
  if (!expected || !actual || expected.kind!==actual.kind || expected.id!==actual.id) return false;
  return expected.notes.length===actual.notes.length && expected.notes.every((n,i)=>n===actual.notes[i])
    && expected.pitches.length===actual.pitches.length
    && expected.pitches.every((p,i)=>p.spelling===actual.pitches[i].spelling);
}
export function initialSelection(mission) {
  return Object.fromEntries(mission.slots.filter(s=>s.initial).map(s=>[s.id,s.initial]));
}
function pickedTokens(mission, selected) {
  return mission.slots.map(s=>getChoice(mission, selected[s.id] || s.initial));
}
export function isMissionComplete(mission, selected={}) {
  return mission.slots.every(s => sameToken(getChoice(mission,s.expected),getChoice(mission,selected[s.id]||s.initial)));
}

export function evaluateSelection(mission,slotId,tokenId) {
  const slot = getSlot(mission,slotId), token = getChoice(mission,tokenId);
  if (!slot || !token || slot.fixed || slot.initial) {
    return {correct:false,valid:false,explanation:'현재 선택할 수 있는 빈 자리에 토큰을 놓아 주세요.'};
  }
  const expected = getChoice(mission,slot.expected);
  const correct = sameToken(expected,token);
  const completeText = mission.slots.filter(s=>!s.initial).length===1 ? mission.explanation
    : slot.label + '에 ' + token.label + '을(를) 놓았어요.';
  if (correct) return {correct,valid:true,explanation:completeText};
  let detail = token.description || token.label;
  if (mission.combinations?.[tokenId]) {
    const result = mission.combinations[tokenId];
    detail = result.label + ' · ' + result.description;
  } else if (mission.mode === 'guide') {
    detail = token.label + '을 놓으면 이 성부의 목표 음과 다릅니다. 기준 코드의 3음·7음과 옥타브를 비교하세요.';
  } else if (mission.board==='progression') {
    detail = token.label + '은(는) 이 자리의 목표 기능 ' + slot.label + '과 다릅니다. 조성과 근음을 다시 살펴보세요.';
  } else {
    detail += ' · 이 자리의 목표 구성이나 들은 화음과 비교해 보세요.';
  }
  return {correct:false,valid:true,explanation:detail};
}

export function describeCombination(mission, selected={}) {
  const tokens = pickedTokens(mission,selected);
  const actual = tokens.filter(Boolean);
  const complete = isMissionComplete(mission,selected);
  if (mission.combinations) {
    const obtained = actual[0];
    const combination = obtained && mission.combinations[obtained.id];
    if (combination) return {...combination, frames:[{label:combination.label,notes:combination.notes,spelling:combination.spelling}]};
    return {label:mission.baseLabel,notes:[...mission.baseNotes],spelling:mission.baseSpelling,
      description:'현재 바탕 화음입니다. 추가 음을 골라 보세요.', frames:[{label:mission.baseLabel,notes:[...mission.baseNotes],spelling:mission.baseSpelling}]};
  }
  if (mission.mode==='guide') {
    const frames = mission.columns.map(({label,bass},index) => {
      const inColumn = mission.slots.flatMap((s,i)=>s.column===index&&tokens[i]?[tokens[i]]:[]);
      return {label,notes:[bass,...noteList(inColumn).sort((a,b)=>a-b)],spelling:spelledNotes(inColumn).map(p=>p.spelling).join('·')};
    });
    return {label:complete?'가이드톤 진행 완성':'현재 가이드톤',notes:frames.at(-1)?.notes||[],
      description:complete?mission.explanation:'코드의 두 성부를 듣고 각 자리의 실제 음과 목표를 비교하세요.',frames};
  }
  if (mission.board==='progression' || mission.mode==='progression') {
    const frames = tokens.filter(Boolean).map(t=>({label:t.label,notes:t.notes,spelling:t.spelling}));
    return {label:frames.map(f=>f.label).join(' → ')||'진행을 만들어요',
      notes:frames.at(-1)?.notes||[],description:complete?mission.explanation:
      '모은 코드의 실제 순서를 듣고 비어 있는 자리의 기능을 확인하세요.',frames};
  }
  if (actual.length===1 && actual[0].kind==='chord') {
    const c=actual[0];
    return {label:c.label,notes:c.notes,spelling:c.spelling,description:c.description,
      frames:[{label:c.label,notes:c.notes,spelling:c.spelling}]};
  }

  const notes = noteList(actual).sort((a,b)=>a-b);
  const ps = spelledNotes(actual);
  const spelling = ps.map(p=>p.labelLatin).join('·');
  // Only name a recognizable chord when notes and spellings both agree and the
  // expected root is present as the lowest pitch in the current exercise.
  const chord = Object.values(CHORDS).find(c =>
    notes.length>0 && c.notes.length===notes.length
    && pitchClass(c.notes[0])===pitchClass(notes[0])
    && hasSameValues(c.notes.map(pitchClass),notes.map(pitchClass))
    && hasSameValues(c.pitches.map(p=>p.labelLatin),ps.map(p=>p.labelLatin))
  );
  const label = chord?.label || (spelling ? '현재 구성음 ' + spelling : '구성음을 모아요');
  return {label,notes,spelling,description:chord?.description||'아직 알려진 목표 코드와 일치하지 않는 음 구성입니다.',
    frames:notes.length?[{label,notes,spelling}]:[]};
}

// Small helpers for the visual answer panel. Derive labels from actual selected
// pitches; never guess an enharmonic spelling from MIDI.
export function selectionPitches(mission, selected={}) {
  return pickedTokens(mission,selected).filter(Boolean).flatMap(token=>token.pitches);
}
export function guideMotion(previous, next) {
  if (!previous || !next || previous.kind!=='note' || next.kind!=='note') return null;
  const interval=next.notes[0]-previous.notes[0];
  return {interval,label:interval===0?'유지':interval===-1?'반음 하행':interval===1?'반음 상행':
    Math.abs(interval)+'반음 '+(interval<0?'하행':'상행')};
}
