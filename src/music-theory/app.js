import {STAGES} from './content.js';
import {evaluateSelection,describeCombination,isMissionComplete,guideMotion} from './rules.js';
import {createLearningMachine} from './engine-adapter.js';
import {createAudio} from './audio.js';
import {readProgress,saveProgress,clearProgress,completeMission,stageComplete,stageUnlocked,coreMissions} from './progress.js';

const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag); if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const button=(cls,text,action)=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b;};
let storage;try{storage=globalThis.localStorage;}catch{}
let progress=readProgress(storage,STAGES), stageIndex=0, missionIndex=0, mission=null;
let selected={},activeSlot=null,hintCount=0,attempts=0,physicalMisses=0,solved=false,busy=false,dialogWasOpen=false,activeBeforeDialog=null,lastCombination=null,lastFeedback='';
const announce=msg=>{$('announcer').textContent=msg;};
const emit=(name,detail)=>document.dispatchEvent(new CustomEvent('music-theory:'+name,{detail,bubbles:true}));
const audio=createAudio({getMuted:()=>progress.muted,onError:msg=>{announce(msg);$('feedback').textContent=msg;}});
const machine=createLearningMachine({
  canvas:$('machine-canvas'),root:$('play-screen'),controls:$('controls'),
  onCaught:(token,via)=>receive(token,via),
  onMiss:()=>{physicalMisses++;$('feedback').textContent='집게가 놓쳤어요. 음악 답안에는 반영되지 않습니다. 다시 잡아 보세요.';announce('집게가 놓쳤어요. 다시 시도할 수 있어요.');},
  onStatus:msg=>{$('machine-status').textContent=msg;},
  onTarget:token=>{if(token && !busy)$('machine-status').textContent='집게 아래: '+token.label;},
  onBusy:value=>{busy=value;syncControls();}
});
function persist(){saveProgress(storage,progress);}
function currentStage(){return STAGES[stageIndex];}
function activeToken(id){return mission?.choices.find(t=>t.id===id);}
function remainingSlot(){return mission.slots.find(s=>!s.initial&&selected[s.id]!==s.expected)?.id||null;}
function seedFor(m){let hash=2166136261;for(const c of m.id)hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;}
function syncSound(){
  $('sound-toggle').textContent=progress.muted?'소리 켜기':'소리 끄기';
  $('sound-toggle').setAttribute('aria-pressed',String(!progress.muted));
}
function syncControls(){
  const locked=busy||solved||!mission||$('result-dialog').open;
  $('grab-button').disabled=locked;
  for(const b of $('controls').querySelectorAll('[data-dir]'))b.disabled=locked;
  for(const b of $('token-list').querySelectorAll('button'))b.disabled=locked;
  $('reset-mission').disabled=busy||!mission;
  $('next-button').disabled=!solved||busy;
  $('next-button').hidden=!solved;
  if(solved)$('next-button').textContent=missionIndex===currentStage().missions.length-1?'단계 선택':'다음 문제';
  $('hint-button').disabled=solved||!mission;
}
function renderMap(){
  $('stage-list').replaceChildren(...STAGES.map((s,i)=>{
    const unlocked=stageUnlocked(progress,STAGES,i),complete=stageComplete(progress,s);
    const done=coreMissions(s).filter(m=>(progress.completed[s.id]||[]).includes(m.id)).length;
    const b=button('stage-card'+(complete?' complete':'')+(!unlocked?' locked':''),'',()=>openStage(i));
    b.disabled=!unlocked;b.dataset.stage=s.id;b.setAttribute('aria-label',s.title+', '+(complete?'완료':unlocked?'연습 가능':'이전 단계 완료 후 열림'));
    const mark=el('span','stage-number',complete?'✓':String(i+1).padStart(2,'0'));
    const content=el('span','stage-card-copy');content.append(el('strong','',s.title),el('span','stage-description',s.description));
    const meta=el('span','stage-meta',complete?'복습':unlocked?done+' / '+coreMissions(s).length:'잠김');
    b.append(mark,content,meta);return b;
  }));
  $('resume-button').hidden=!progress.recentStage;
  syncSound();
}
function resume(){
  const i=STAGES.findIndex(s=>s.id===progress.recentStage);
  if(i<0||!stageUnlocked(progress,STAGES,i)){openStage(0);return;}
  const j=STAGES[i].missions.findIndex(m=>m.id===progress.recentMission);
  openStage(i,Math.max(0,j));
}
function openStage(index,at){
  if(!stageUnlocked(progress,STAGES,index))return;
  stageIndex=index;
  const stage=STAGES[index];
  if(at==null){const completed=progress.completed[stage.id]||[];at=stage.missions.findIndex(m=>!completed.includes(m.id));if(at<0)at=0;}
  $('stage-map').hidden=true;$('play-screen').hidden=false;
  emit('stage-open',{stageId:stage.id});openMission(at);
  $('stage-title').focus?.();
}
function showMap(){
  audio.stop();machine.pause();if($('result-dialog').open)$('result-dialog').close();
  mission=null;solved=false;$('play-screen').hidden=true;$('stage-map').hidden=false;renderMap();$('start-button').focus();
}
function openMission(index){
  audio.stop();if($('result-dialog').open)$('result-dialog').close();
  missionIndex=index;mission=currentStage().missions[index];
  selected=Object.fromEntries(mission.slots.filter(s=>s.initial).map(s=>[s.id,s.initial]));
  activeSlot=remainingSlot();hintCount=0;attempts=0;physicalMisses=0;solved=false;lastCombination=null;lastFeedback='';busy=false;
  progress.recentStage=currentStage().id;progress.recentMission=mission.id;persist();
  $('stage-title').textContent=currentStage().title;
  $('progress-label').textContent=(index+1)+' / '+currentStage().missions.length;
  $('prompt').textContent=mission.prompt;$('context').textContent=mission.context||'';
  $('hint-text').textContent='';$('hint-text').hidden=true;$('feedback').textContent='원하는 토큰을 뽑아 조합판을 완성해 보세요.';
  $('listen-target').hidden=!mission.comparison?.target?.length;
  $('listen-target').textContent=mission.mode==='listen'?'문제 듣기':'목표 소리 듣기';
  $('listen-base').hidden=!mission.comparison?.base?.length;
  $('token-list').hidden=true;$('list-toggle').setAttribute('aria-expanded','false');
  renderSlots();renderChoices();syncControls();machine.setChoices(mission.choices,seedFor(mission));machine.resume();
  emit('mission-open',{missionId:mission.id,stageId:mission.stageId,mode:mission.mode});
  announce(mission.prompt);
}
function renderChoices(){
  $('token-list').replaceChildren(...mission.choices.map(token=>{
    const b=button('token-option',token.label,()=>machine.select(token.id));b.dataset.tokenId=token.id;b.setAttribute('aria-label',token.label+' 선택');return b;
  }));
}
function renderSlots(){
  if(!mission)return;
  const wrap=$('slots');wrap.dataset.mode=mission.mode;
  wrap.replaceChildren(...mission.slots.map(s=>{
    const token=activeToken(selected[s.id]);
    const b=button('slot'+(token?' filled':'')+(token&&!s.initial?(selected[s.id]===s.expected?' correct':' wrong'):'')+(s.id===activeSlot?' selected':''), '',()=>{
      if(s.initial||busy||solved)return;activeSlot=s.id;renderSlots();announce(s.label+' 선택');
    });
    b.dataset.slotId=s.id;
    if(s.column!=null){b.dataset.column=String(s.column); b.style.gridColumn=String(s.column+1);}
    if(s.voice){b.dataset.voice=s.voice; b.style.gridRow=s.voice==='upper'?'1':'2';}
    b.append(el('span','slot-label',s.label),el('strong','slot-value',token?.label||'＋'));
    if(mission.mode==='guide'&&s.column>0){
      const prev=mission.slots.find(other=>other.voice===s.voice&&other.column===s.column-1);
      const movement=guideMotion(activeToken(selected[prev?.id]),token);
      if(movement)b.append(el('small','slot-motion',movement.label));
    }
    b.disabled=Boolean(s.initial)||solved;
    b.setAttribute('aria-pressed',String(s.id===activeSlot));
    b.setAttribute('aria-label',s.label+', '+(token?.label||'빈칸')+(s.initial?', 고정 음':token?(selected[s.id]===s.expected?', 정답':', 다시 확인할 음'):''));
    return b;
  }));
}
function combination(){return describeCombination(mission,selected);}
function receive(token,via){
  if(!mission||solved||!activeSlot||!token||!activeToken(token.id)||$('result-dialog').open)return;
  const slot=activeSlot,check=evaluateSelection(mission,slot,token.id);
  if(check.valid===false)return;
  selected[slot]=token.id;attempts++;
  lastCombination=combination();lastFeedback=check.explanation||'';
  if(via==='claw')emit('token-caught',{stageId:mission.stageId,tokenId:token.id});
  emit('answer-checked',{stageId:mission.stageId,missionId:mission.id,correct:check.correct,inputMode:via,hintCount});
  if(check.correct){activeSlot=remainingSlot();solved=isMissionComplete(mission,selected);}
  if(solved){const was=stageComplete(progress,currentStage());completeMission(progress,currentStage(),mission);persist();if(!was&&stageComplete(progress,currentStage()))emit('stage-complete',{stageId:currentStage().id,completedMissionIds:progress.completed[currentStage().id]});}
  $('feedback').textContent=solved?'완성했습니다! 소리와 구성음을 비교해 보세요.':check.correct?'맞았어요! 다음 빈칸을 채워 보세요.':lastFeedback||'다른 토큰을 선택해 보세요.';
  renderSlots();announce($('feedback').textContent);
  if(solved||!check.correct)openResult(check.correct);
  else syncControls();
}
function asFrames(combo){
  if(combo?.frames?.length)return combo.frames;
  return combo?.notes?.length?[{notes:combo.notes,label:combo.label||'현재 조합'}]:[];
}
async function play(frames,id){
  if(!frames?.length)return;
  if(progress.muted){
    const message='소리가 꺼져 있어요. 상단에서 소리를 켜면 들을 수 있습니다.';
    $('feedback').textContent=message;
    if($('result-dialog').open)$('result-explanation').textContent=[lastFeedback,solved?mission.explanation:'',message].filter(Boolean).join(' ');
    announce(message);return;
  }
  const ok=await audio.play(frames,{onFrame:frame=>{
    if($('result-dialog').open)renderPiano(frame.notes);
  },onEnd:()=>{if($('result-dialog').open)renderPiano(lastCombination?.notes||[]);}});
  if(ok)emit('audio-played',{comparisonId:id});
}
function renderPiano(notes){
  const p=$('result-keyboard');p.replaceChildren();
  if(!notes?.length)return;
  const min=Math.floor(Math.min(...notes)/12)*12;
  const max=Math.max(min+23,Math.floor(Math.max(...notes)/12)*12+11);
  const black=new Set([1,3,6,8,10]), pc=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const count=Array.from({length:max-min+1},(_,i)=>i+min).filter(n=>!black.has(n%12)).length;
  let whiteIndex=0;
  for(let n=min;n<=max;n++){
    const isBlack=black.has(n%12),active=notes.includes(n),key=el('span','piano-key'+(isBlack?' black':'')+(active?' active':''));
    const label=pc[n%12]+(Math.floor(n/12)-1);
    key.style.setProperty('--key-left',((isBlack?whiteIndex-.32:whiteIndex)*100/count)+'%');
    key.style.setProperty('--key-width',((isBlack?.64:1)*100/count)+'%');
    key.title=label;key.setAttribute('aria-hidden','true');if(!isBlack){whiteIndex++;if(n%12===0)key.textContent=label;}
    p.append(key);
  }
  p.setAttribute('aria-label','건반 표시: '+notes.map(n=>pc[n%12]+(Math.floor(n/12)-1)).join(', '));
}
function openResult(correct){
  activeBeforeDialog=document.activeElement;
  machine.pause();
  const combo=lastCombination||combination();
  $('result-title').textContent=combo?.label||(correct?'정답이에요':'선택한 음을 살펴보세요');
  $('result-notes').textContent=combo?.spelling||combo?.frames?.map(f=>f.label+(f.spelling?' ('+f.spelling+')':'')).join(' → ')||'';
  if(combo?.description)$('result-notes').append(document.createTextNode(' · '+combo.description));
  $('result-explanation').textContent=[lastFeedback,solved?mission.explanation:''].filter(Boolean).join(' ');
  $('result-next').hidden=!solved;
  $('result-next').textContent=missionIndex===currentStage().missions.length-1?'단계 선택':'다음 문제';
  $('result-retry').textContent=solved?'다시 연습':'다시 선택';
  $('result-base').hidden=!mission.comparison?.base?.length;
  $('result-listen').hidden=!asFrames(combo).length;
  renderPiano(combo?.notes||asFrames(combo)[0]?.notes||[]);
  $('result-dialog').showModal();dialogWasOpen=true;syncControls();$('result-close').focus();
}
function closeResult(){
  if($('result-dialog').open)$('result-dialog').close();
}
function retryResult(){
  if(solved){closeResult();openMission(missionIndex);return;}
  if(activeSlot&&!mission.slots.find(s=>s.id===activeSlot)?.initial)delete selected[activeSlot];
  closeResult();renderSlots();syncControls();
}
function next(){
  if(!solved)return;
  closeResult();
  if(missionIndex+1<currentStage().missions.length){openMission(missionIndex+1);}
  else{showMap();}
}
$('result-dialog').addEventListener('close',()=>{
  if(!dialogWasOpen)return;
  dialogWasOpen=false;audio.stop();if(mission&&!$('play-screen').hidden){machine.resume();syncControls();}
  if(activeBeforeDialog?.isConnected&&!activeBeforeDialog.disabled)activeBeforeDialog.focus();else if(mission)$('list-toggle').focus();
});
$('start-button').addEventListener('click',()=>openStage(0));
$('resume-button').addEventListener('click',resume);
$('stage-back').addEventListener('click',showMap);
$('sound-toggle').addEventListener('click',()=>{progress.muted=!progress.muted;persist();syncSound();if(progress.muted)audio.stop();else void audio.unlock();});
$('reset-progress').addEventListener('click',()=>{if(confirm('이 음악 게임의 학습 기록을 초기화할까요?')){progress=clearProgress(storage);showMap();}});
$('list-toggle').addEventListener('click',()=>{const list=$('token-list');list.hidden=!list.hidden;$('list-toggle').setAttribute('aria-expanded',String(!list.hidden));if(!list.hidden)list.querySelector('button:not(:disabled)')?.focus();});
$('grab-button').addEventListener('click',()=>machine.grab());
$('hint-button').addEventListener('click',()=>{if(!mission)return;const h=mission.hints||[];hintCount++;$('hint-text').hidden=false;$('hint-text').textContent=h[Math.min(hintCount-1,h.length-1)]||'현재 화음과 목표 음을 다시 살펴보세요.';announce($('hint-text').textContent);});
$('listen-target').addEventListener('click',()=>play(mission?.comparison?.target,mission.id+':target'));
$('listen-base').addEventListener('click',()=>play(mission?.comparison?.base,mission.id+':base'));
$('listen-combo').addEventListener('click',()=>{if(mission)play(asFrames(combination()),mission.id+':current');});
$('reset-mission').addEventListener('click',()=>openMission(missionIndex));
$('next-button').addEventListener('click',next);
$('result-listen').addEventListener('click',()=>play(asFrames(lastCombination),mission.id+':result'));
$('result-base').addEventListener('click',()=>play(mission?.comparison?.base,mission.id+':base'));
$('result-retry').addEventListener('click',retryResult);
$('result-next').addEventListener('click',next);
$('result-close').addEventListener('click',closeResult);
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.stop();});
renderMap();machine.pause();
