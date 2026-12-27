// Curated, original harmony exercises. A pitch's spelling remains independent of MIDI.
const NATURAL = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SOLFEGE = { C: '도', D: '레', E: '미', F: '파', G: '솔', A: '라', B: '시' };
const ACCIDENTAL = { '': 0, '♯': 1, '♭': -1, '♯♯': 2, '♭♭': -2 };

export function pitch(value) {
  const match = /^([A-G])([♯♭]{0,2})(-?\d+)$/.exec(value.replaceAll('#', '♯').replaceAll('b', '♭'));
  if (!match || !(match[2] in ACCIDENTAL)) throw new Error('Invalid pitch: ' + value);
  const [, step, accidental, octaveText] = match;
  const octave = Number(octaveText);
  const midi = (octave + 1) * 12 + NATURAL[step] + ACCIDENTAL[accidental];
  if (midi < 0 || midi > 127) throw new Error('Out-of-range pitch: ' + value);
  return { id: step + accidental + octave, step, accidental, octave, midi,
    labelKo: SOLFEGE[step] + accidental, labelLatin: step + accidental,
    spelling: step + accidental + octave };
}
const pitches = (...values) => values.map(pitch);
const midi = (ps) => ps.map(p => p.midi);
export function note(value, role = '', showOctave = false) {
  const p = pitch(value);
  return { ...p, id: 'n:' + p.id, label: showOctave ? p.spelling : p.labelLatin,
    kind: 'note', notes: [p.midi], pitches: [p], role,
    description: p.labelKo + ' (' + p.spelling + ')' + (role ? ' · ' + role : '') };
}
function chord(id, label, values, roles, description, extra = {}) {
  const ps = pitches(...values);
  return { id: 'c:' + id, label, kind: 'chord', notes: midi(ps),
    spelling: ps.map(p => p.labelLatin).join('·'), pitches: ps.map((p, i) => ({ ...p, role: roles[i] })),
    role: extra.role || '', description, root: ps[0], symbol: label, quality: extra.quality || id,
    context: extra.context || '', allowedTensions: extra.allowedTensions || [], ...extra };
}
const TRIAD = ['근음', '3음', '5음'];
const MAJ7 = ['근음', '장3도', '완전5도', '장7도'];
const DOM7 = ['근음', '장3도', '완전5도', '단7도'];
const MIN7 = ['근음', '단3도', '완전5도', '단7도'];
const CHORDS = {
  C: chord('C', 'C', ['C4','E4','G4'], TRIAD, '도·미·솔로 이루어진 C 장3화음.', {quality:'major'}),
  C6: chord('C6', 'C6', ['C4','E4','G4','A4'], [...TRIAD,'장6도'], 'C 장3화음에 장6도 A를 더한 코드.', {quality:'major6'}),
  C7: chord('C7', 'C7', ['C4','E4','G4','B♭4'], DOM7, 'C 장3화음에 단7도 B♭을 더한 도미넌트 7화음.', {quality:'dominant7'}),
  Cmaj7: chord('Cmaj7','Cmaj7',['C4','E4','G4','B4'],MAJ7,'C 장3화음에 장7도 B를 더한 메이저 7화음.', {quality:'major7',allowedTensions:['9','♯11','13']}),
  Cadd9: chord('Cadd9','Cadd9',['C4','E4','G4','D5'],[...TRIAD,'9도'],'7음 없이 C 장3화음에 9도 D를 더한 코드.', {quality:'add9'}),
  Cmaj9: chord('Cmaj9','Cmaj9',['C4','E4','G4','B4','D5'],[...MAJ7,'9도'],'Cmaj7과 9도 D로 구성된다.', {quality:'major9'}),
  Cmaj7s11: chord('Cmaj7s11','Cmaj7(♯11)',['C4','E4','G4','B4','F♯5'],[...MAJ7,'♯11'],'C 리디안의 F♯을 ♯11로 사용한다.', {quality:'major7#11',context:'C 리디안'}),
  Cmaj7add13: chord('Cmaj7add13','Cmaj7(add13)',['C4','E4','G4','B4','A5'],[...MAJ7,'13도'],'Cmaj7에 13도 A를 더했다. 9음과 11음은 추가하지 않았다.', {quality:'major7add13'}),
  Cm: chord('Cm','Cm',['C4','E♭4','G4'],['근음','단3도','완전5도'],'단3도 E♭이 들어 있는 C 단3화음.', {quality:'minor'}),
  F: chord('F','F',['F3','A3','C4'],TRIAD,'F·A·C로 이루어진 장3화음.', {quality:'major'}),
  Fmaj7: chord('Fmaj7','Fmaj7',['F3','A3','C4','E4'],MAJ7,'F 장3화음에 장7도 E를 더한다.', {quality:'major7'}),
  F7: chord('F7','F7',['F3','A3','C4','E♭4'],DOM7,'F 장3화음에 단7도 E♭을 더한다.', {quality:'dominant7'}),
  G: chord('G','G',['G3','B3','D4'],TRIAD,'솔·시·레로 이루어진 G 장3화음.', {quality:'major'}),
  G7: chord('G7','G7',['G3','B3','D4','F4'],DOM7,'G의 3음 B와 단7음 F가 도미넌트 성격을 보여 준다.', {quality:'dominant7',allowedTensions:['♭9','♯9','♭13']}),
  Gmaj7: chord('Gmaj7','Gmaj7',['G3','B3','D4','F♯4'],MAJ7,'G 장3화음에 장7도 F♯을 더한다.', {quality:'major7'}),
  G7b9: chord('G7b9','G7(♭9)',['G3','B3','D4','F4','A♭4'],[...DOM7,'♭9'],'기본 9도 A4보다 반음 낮은 A♭4를 더한다.', {quality:'dominant7b9',context:'C단조로 향하는 도미넌트'}),
  G7s9: chord('G7s9','G7(♯9)',['G3','B3','D4','F4','A♯4'],[...DOM7,'♯9'],'기본 9도 A4보다 반음 높은 A♯4를 더한다.', {quality:'dominant7#9',context:'얼터드 텐션 연습'}),
  G7b13: chord('G7b13','G7(♭13)',['G3','B3','D4','F4','E♭5'],[...DOM7,'♭13'],'기본 13도 E5보다 반음 낮은 E♭5를 더한다.', {quality:'dominant7b13',context:'얼터드 텐션 연습'}),
  Dm: chord('Dm','Dm',['D4','F4','A4'],['근음','단3도','완전5도'],'레·파·라로 이루어진 D 단3화음.', {quality:'minor'}),
  Dm7: chord('Dm7','Dm7',['D4','F4','A4','C5'],MIN7,'D 단3화음에 단7도 C를 더한다.', {quality:'minor7'}),
  DmMaj7: chord('DmMaj7','Dm(maj7)',['D4','F4','A4','C♯5'],['근음','단3도','완전5도','장7도'],'D 단3화음에 장7도 C♯을 더한다.', {quality:'minorMajor7'}),
  Gm7: chord('Gm7','Gm7',['G3','B♭3','D4','F4'],MIN7,'F장조의 Ⅱm7.', {quality:'minor7'}),
  Cm7: chord('Cm7','Cm7',['C4','E♭4','G4','B♭4'],MIN7,'C 단3화음에 단7도 B♭을 더한다.', {quality:'minor7'}),
  'B♭maj7': chord('Bbmaj7','B♭maj7',['B♭3','D4','F4','A4'],MAJ7,'B♭장조의 Ⅰmaj7.', {quality:'major7'}),
  Dm7b5: chord('Dm7b5','Dm7♭5',['D4','F4','A♭4','C5'],['근음','단3도','감5도','단7도'],'C단조의 Ⅱø7 반감7화음.', {quality:'halfDiminished7'}),
};
export { CHORDS };
const frame = (label, notes, spelling) => ({ label, notes: [...notes], spelling });
const chordFrame = c => frame(c.label, c.notes, c.spelling);
function slot(id, label, expected, initial, extra={}) {
  return { id, label, expected: expected.id, ...(initial ? { initial: initial.id, fixed:true } : {}), ...extra };
}
const unique = tokens => [...new Map(tokens.map(t => [t.id,t])).values()];
const ids = tokens => tokens.map(t => t.id);
function mission(data) {
  return { core:true, ...data, target: Object.fromEntries(data.slots.map(s => [s.id,s.expected])),
    completionRule: '모든 빈 슬롯을 정답으로 채우고 결과 해설을 확인한다.' };
}

// An extension exercise names the actual result of each available one-note choice.
function extension(id, stageId, context, base, choiceSpecs, expectedIndex, prompt, hints) {
  const choices = choiceSpecs.map(spec => note(spec[0],spec[1]));
  const combinations = Object.fromEntries(choiceSpecs.map((spec,i) => {
    const c = spec[2] && CHORDS[spec[2]];
    return [choices[i].id, c
      ? {label:c.label, notes:c.notes, spelling:c.spelling, description:c.description}
      : {label:base.label + ' + ' + choices[i].label, notes:[...base.notes,...choices[i].notes],
         spelling:base.spelling + '·' + choices[i].labelLatin,
         description:choices[i].description + '을 더한 실제 음 구성입니다. 이 문맥의 목표 코드와 비교해 보세요.'}];
  }));
  const target = combinations[choices[expectedIndex].id];
  return mission({id,stageId,mode:'build',prompt,context,choices,slots:[slot('added','추가 음',choices[expectedIndex])],
    baseNotes: base.notes, baseSpelling:base.spelling, baseLabel:base.label,
    hints, explanation:target.description, combinations,
    comparison:{base:[chordFrame(base)],target:[frame(target.label,target.notes,target.spelling)]}});
}

const C_CHOICES = [
  ['A4','장6도','C6'], ['B♭4','단7도','C7'], ['B4','장7도','Cmaj7'], ['D5','9도','Cadd9']
];
const jazz = [
  extension('jc-cmaj7','jazz-chord','C장조 · C 장3화음(C·E·G)',CHORDS.C,C_CHOICES,2,
    'Cmaj7을 완성하는 음을 뽑아 보세요.', ['장3화음에 장7도를 더해요.','도에서 반음 아래 음인 시(B)를 찾아요.']),
  extension('jc-c7','jazz-chord','C를 근음으로 하는 도미넌트 7화음 연습 · C·E·G',CHORDS.C,C_CHOICES,1,
    'C7을 이루는 음을 뽑으세요.', ['근음에서 단7도 위 음이에요.','Cmaj7의 B를 반음 내린 음을 찾아요.']),
  extension('jc-c6','jazz-chord','C장조 · C 장3화음(C·E·G)',CHORDS.C,C_CHOICES,0,
    'C6에 더해야 할 음을 찾으세요.', ['7음 대신 6음이에요.','도·레·미·파·솔·라의 여섯 번째 음입니다.']),
  extension('jc-add9','jazz-chord','C장조 · C 장3화음(C·E·G)',CHORDS.C,C_CHOICES,3,
    '7음 없이 9도를 더한 Cadd9을 만드세요.', ['9도는 한 옥타브 위의 2도예요.','높은 레(D5)를 골라요.']),
  (() => {
    const cs = [CHORDS.C6,CHORDS.C7,CHORDS.Cmaj7];
    return mission({id:'jc-listen',stageId:'jazz-chord',mode:'listen',core:false,
      prompt:'예시 화음을 듣고 코드 토큰을 골라요.',context:'C를 근음으로 하는 6화음·도미넌트7·메이저7 비교',
      choices:cs,slots:[slot('heard','들린 코드',CHORDS.Cmaj7)],
      baseNotes:[],hints:['세 화음의 바탕 C·E·G는 같아요.','텍스트 대체: 예시 화음은 C·E·G·B입니다.'],
      explanation:CHORDS.Cmaj7.description,comparison:{base:[chordFrame(CHORDS.C)],target:[chordFrame(CHORDS.Cmaj7)]}});
  })(),
  (() => {
    const cs = [note('C4','근음'),note('E♭4','단3도'),note('E4','장3도'),note('F4'),note('G4','완전5도'),
      note('A4','장6도'),note('B♭4','단7도'),note('B4','장7도')];
    const find = value => cs.find(t=>t.spelling===value);
    return mission({id:'jc-build',stageId:'jazz-chord',mode:'build',
      prompt:'Cmaj7의 구성음 4개를 낮은 음부터 차례로 모으세요.',context:'C장조 · 옥타브 4의 근음·3음·5음·7음',
      choices:cs,slots:[slot('root','근음',find('C4')),slot('third','3음',find('E4')),
        slot('fifth','5음',find('G4')),slot('seventh','7음',find('B4'))],
      baseNotes:[], baseLabel:'C', hints:['Cmaj7은 장3화음과 장7음으로 구성돼요.','C, E, G, B의 순서입니다.'],
      explanation:CHORDS.Cmaj7.description,comparison:{base:[chordFrame(CHORDS.C)],target:[chordFrame(CHORDS.Cmaj7)]}});
  })(),
  extension('jc-fmaj7','jazz-chord','F장조 · F 장3화음(F·A·C)',CHORDS.F,
    [['D4','장6도'],['E♭4','단7도','F7'],['E4','장7도','Fmaj7']],2,'Fmaj7에 필요한 7음을 찾으세요.',
    ['F에서 장7도 위는 어느 음일까요?','E♭과 E를 비교해요.']),
  extension('jc-g7','jazz-chord','C장조에서 V7 · G 장3화음(G·B·D)',CHORDS.G,
    [['E4','장6도'],['F4','단7도','G7'],['F♯4','장7도','Gmaj7']],1,'G7에 필요한 7음을 뽑으세요.',
    ['도미넌트7에는 단7도가 들어가요.','F와 F♯을 비교해요.']),
  extension('jc-dm7','jazz-chord','C장조의 Ⅱm7 · D 단3화음(D·F·A)',CHORDS.Dm,
    [['B4','장6도'],['C5','단7도','Dm7'],['C♯5','장7도','DmMaj7']],1,'Dm7의 마지막 음을 뽑으세요.',
    ['D 단3화음에 단7도를 더해요.','높은 C가 단7음입니다.'])
];
const C_TENSION = [
  ['D5','9도','Cmaj9'],['F♯5','♯11','Cmaj7s11'],['A5','13도','Cmaj7add13']
];
const G_TENSION = [
  ['A♭4','♭9','G7b9'],['A♯4','♯9','G7s9'],['E♭5','♭13','G7b13']
];
const tension = [
  extension('t-9','tension','C장조 · Cmaj7(C·E·G·B)',CHORDS.Cmaj7,C_TENSION,0,
    'Cmaj7에 9도를 더해 Cmaj9을 완성하세요.',
    ['9도는 2도의 한 옥타브 위예요.','D5를 찾아요.']),
  extension('t-s11','tension','C 리디안 화음 색채 · Cmaj7(C·E·G·B)',CHORDS.Cmaj7,C_TENSION,1,
    'Cmaj7(♯11)의 ♯11을 뽑으세요.',
    ['11도는 4도의 한 옥타브 위예요.','4도 F에서 반음 올린 F♯입니다.']),
  extension('t-add13','tension','C장조 · Cmaj7(C·E·G·B), 13도 한 음만 추가',CHORDS.Cmaj7,C_TENSION,2,
    'Cmaj7에 13도만 더해 Cmaj7(add13)을 만드세요.',
    ['13도는 6도의 한 옥타브 위예요.','높은 A5를 찾으세요.']),
  extension('t-b9','tension','C단조로 향하는 V7 · G7(G·B·D·F)',CHORDS.G7,G_TENSION,0,
    'G7(♭9)을 완성하는 음을 뽑으세요.',
    ['G의 9도는 A예요.','A를 반음 내린 A♭입니다.']),
  extension('t-s9','tension','C로 향하는 V7의 얼터드 텐션 연습 · G7(G·B·D·F)',CHORDS.G7,G_TENSION,1,
    'G7(♯9)의 텐션을 정확한 철자로 찾으세요.',
    ['9도는 A예요.','A를 반음 올린 A♯입니다. B♭와 건반은 같아도 ♯9의 철자는 A♯입니다.']),
  extension('t-b13','tension','C단조로 향하는 V7의 색채 연습 · G7(G·B·D·F)',CHORDS.G7,G_TENSION,2,
    'G7(♭13)의 음을 뽑으세요.',
    ['G의 13도는 E예요.','E를 반음 내린 E♭입니다.'])
];

const GUIDE_CHOICES = [note('F4','윗 성부',true),note('E4','윗 성부',true),note('C4','아랫 성부',true),
  note('B3','아랫 성부',true),note('D4','비교 음',true),note('A3','비교 음',true)];
const guideToken = value => GUIDE_CHOICES.find(t=>t.spelling===value);
const GUIDE_ROWS = [
  {id:'dm-upper',label:'Dm7 · 윗 성부(3음)',column:0,voice:'upper',value:'F4'},
  {id:'dm-lower',label:'Dm7 · 아랫 성부(7음)',column:0,voice:'lower',value:'C4'},
  {id:'g-upper',label:'G7 · 윗 성부(7음)',column:1,voice:'upper',value:'F4',move:'유지'},
  {id:'g-lower',label:'G7 · 아랫 성부(3음)',column:1,voice:'lower',value:'B3',move:'반음 하행'},
  {id:'c-upper',label:'Cmaj7 · 윗 성부(3음)',column:2,voice:'upper',value:'E4',move:'반음 하행'},
  {id:'c-lower',label:'Cmaj7 · 아랫 성부(7음)',column:2,voice:'lower',value:'B3',move:'유지'}
];
const GUIDE_FRAME = [['Dm7',[50,60,65]],['G7',[43,59,65]],['Cmaj7',[48,59,64]]];
const GUIDE_COMPARISON = {
  base:[frame('Dm7',[50,57,60,65]),frame('G7',[43,50,59,65]),frame('Cmaj7',[48,55,59,64])],
  target: GUIDE_FRAME.map(([label,notes])=>frame(label,notes))
};
function guideMission(id,prompt,missing,hints,explanation,columns=3) {
  const rows = GUIDE_ROWS.filter(r=>r.column<columns);
  return mission({id,stageId:'guide-tone',mode:'guide',prompt,
    context:'C장조 · Dm7 → G7 → Cmaj7 · 3음과 7음',
    choices:GUIDE_CHOICES,slots:rows.map(r=>slot(r.id,r.label,guideToken(r.value),
      missing.includes(r.id)?null:guideToken(r.value),{column:r.column,voice:r.voice,move:r.move})),
    hints,explanation,columns:GUIDE_FRAME.slice(0,columns).map(([label,notes])=>({label,bass:notes[0]})),
    voicePaths:{upper:'F4 → F4 → E4',lower:'C4 → B3 → B3'},
    comparison:{base:GUIDE_COMPARISON.base.slice(0,columns),target:GUIDE_COMPARISON.target.slice(0,columns)}});
}
const guide = [
  guideMission('g-dm','Dm7의 윗 성부 3음과 아랫 성부 7음을 모으세요.',['dm-upper','dm-lower'],
    ['D 단3화음의 3음은 F예요.','7음은 C입니다. F4와 C4를 각각 알맞은 자리에 넣어요.'],
    'Dm7의 가이드톤은 F4(3음), C4(7음)입니다.',1),
  guideMission('g-g7','G7로 이동할 때 유지할 음과 반음 내릴 음을 골라요.',['g-upper','g-lower'],
    ['윗 성부 F4는 공통음이라 유지돼요.','아랫 성부 C4를 B3으로 반음 내려요.'],
    'Dm7에서 G7으로 갈 때 F4는 유지하고 C4는 B3으로 반음 내려요.',2),
  guideMission('g-c','Cmaj7으로 해결할 두 성부의 음을 완성하세요.',['c-upper','c-lower'],
    ['아랫 성부 B3은 공통음이에요.','윗 성부 F4를 E4로 반음 내려요.'],
    'G7에서 Cmaj7으로 갈 때 B3은 유지하고 F4는 E4로 반음 내려요.'),
  guideMission('g-line','윗 성부와 아랫 성부의 마지막 음을 완성하고 전체 진행을 들어요.',['g-lower','c-upper'],
    ['윗 성부: F4 → F4 → ?','아랫 성부: C4 → ? → B3'],
    '두 성부의 경로는 F4–F4–E4와 C4–B3–B3입니다. 공통음과 반음 하행이 부드러운 연결을 만듭니다.')
];

function progression(id,key,cs,prompt,missing,hints,explanation,alternatives,minor=false,listen=false) {
  let roles = minor ? ['Ⅱø7','Ⅴ7(♭9)','Ⅰm7'] : ['Ⅱm7','Ⅴ7','Ⅰmaj7'];
  const choices = unique([...cs,...alternatives]);
  const slots = cs.map((c,i)=>slot('p'+i,roles[i],c,missing.includes(i)?null:c,{column:i}));
  return mission({id,stageId:'ii-v-i',mode:listen?'listen':'progression',core:!listen,board:'progression',prompt,
    context:key+' · '+roles.join(' → '),choices,slots,hints,explanation,columns:roles.map(label=>({label})),
    comparison:{base:cs.slice(0,1).map(chordFrame),target:cs.map(chordFrame)}});
}
const progressionMissions = [
  progression('p-c','C장조',[CHORDS.Dm7,CHORDS.G7,CHORDS.Cmaj7],
    'C장조의 투파이브원을 세 자리 순서대로 완성하세요.',[0,1,2],
    ['근음은 D, G, C 순서예요.','Ⅱm7 → Ⅴ7 → Ⅰmaj7입니다.'],
    'C장조에서는 Dm7–G7–Cmaj7이 2도에서 5도, 1도로 이어집니다.',[CHORDS.C7,CHORDS.Gm7,CHORDS.Fmaj7]),
  progression('p-c-gap','C장조',[CHORDS.Dm7,CHORDS.G7,CHORDS.Cmaj7],
    '두 코드 사이의 도미넌트 7화음을 뽑으세요.',[1],
    ['C로 향하는 5도의 근음은 G예요.','G7의 B와 F가 Cmaj7의 성부로 연결돼요.'],
    'G7은 C장조의 Ⅴ7이며 Dm7과 Cmaj7을 연결합니다.',[CHORDS.Gm7,CHORDS.Fmaj7,CHORDS.C7]),
  progression('p-f','F장조',[CHORDS.Gm7,CHORDS.C7,CHORDS.Fmaj7],
    'F장조에서도 같은 기능의 세 코드를 순서대로 모으세요.',[0,1,2],
    ['F장조의 2도 근음은 G, 5도 근음은 C예요.','Gm7–C7–Fmaj7을 만들어요.'],
    '조가 달라져도 Ⅱm7–Ⅴ7–Ⅰmaj7 기능은 같습니다.',[CHORDS.G7,CHORDS.Cmaj7,CHORDS.F7]),
  progression('p-bb','B♭장조',[CHORDS.Cm7,CHORDS.F7,CHORDS['B♭maj7']],
    'B♭장조의 투파이브원을 완성하세요.',[0,1,2],
    ['2도 근음 C, 5도 근음 F, 1도 근음 B♭이에요.','Cm7–F7–B♭maj7의 순서입니다.'],
    'B♭장조에서도 2도 단7화음, 5도 도미넌트7, 1도 메이저7이 연결돼요.',[CHORDS.C7,CHORDS.Fmaj7,CHORDS.Cmaj7]),
  progression('p-minor','C단조',[CHORDS.Dm7b5,CHORDS.G7b9,CHORDS.Cm7],
    'C단조의 Ⅱø7–Ⅴ7(♭9)–Ⅰm7을 모으세요.',[0,1,2],
    ['C단조의 2도에는 감5도 A♭이 들어 있어요.','G7(♭9)은 A♭을 포함하고, 마지막에는 Cm7으로 갑니다.'],
    'Dm7♭5–G7(♭9)–Cm7은 C단조의 마이너 투파이브원 예시입니다.',[CHORDS.Dm7,CHORDS.G7,CHORDS.Cmaj7],true),
  progression('p-listen','C장조',[CHORDS.Dm7,CHORDS.G7,CHORDS.Cmaj7],
    '세 코드 진행을 듣고 마지막 코드 토큰을 뽑으세요.',[2],
    ['마지막 코드는 으뜸화음으로 돌아와요.','C장조의 Ⅰmaj7은 Cmaj7이에요.'],
    'C장조 투파이브원은 Cmaj7에 도착합니다.',[CHORDS.C7,CHORDS.C6,CHORDS.Cm7],false,true)
];

export const STAGES = [
  {id:'jazz-chord',title:'재즈 코드 인형뽑기',description:'한 음만 바꾸며 3화음과 7화음의 색채를 비교해요.',missions:jazz},
  {id:'tension',title:'텐션 인형뽑기',description:'9·♯11·13과 도미넌트의 얼터드 텐션을 찾아요.',missions:tension},
  {id:'guide-tone',title:'가이드톤 인형뽑기',description:'3음과 7음의 공통음, 반음 진행을 두 성부로 연결해요.',missions:guide},
  {id:'ii-v-i',title:'투파이브원 인형뽑기',description:'조성과 코드 기능을 따라 메이저·마이너 진행을 조립해요.',missions:progressionMissions}
];
export const MISSIONS = STAGES.flatMap(stage=>stage.missions);
export const getMission = id => MISSIONS.find(m=>m.id===id);
