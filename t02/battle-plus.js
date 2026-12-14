 'use strict';
/* Eight-way rock-paper-scissors. Exactly one advantage per race, fixed independently of difficulty. */
const RACE_COUNTER=Object.freeze({'인간':'언데드','정령':'기계','용족':'야수','기계':'인간','야수':'정령','언데드':'천상','천상':'심연','심연':'용족'});
const RACE_ICONS=Object.freeze({'인간':'⚔','정령':'❀','용족':'✹','기계':'⚙','야수':'♞','언데드':'☠','천상':'✧','심연':'☾'});
const raceMultiplier=(attacker,defender)=>!attacker||!defender?1:RACE_COUNTER[attacker]===defender?1.15:RACE_COUNTER[defender]===attacker?.92:1;
const raceHint=race=>`${race} → ${RACE_COUNTER[race]||'없음'} 우위 (+15%)`;
// Pet passive only at the start of combat, once per stage. The pet is LOCKED for the entire run.
const PET_PASSIVES=Object.freeze({
 default:{name:'든든한 동행',desc:'기본 효과 없음 · 편안한 첫 모험',kind:'none',amount:0,icon:'♥'},
 starfox:{name:'별빛의 손길',desc:'아군 전체 시작 마나 +8',kind:'mana',amount:8,icon:'✦'},
 christmas:{name:'겨울 축복',desc:'아군 전체 보호막 +7',kind:'shield',amount:7,icon:'❄'},
 astral:{name:'달빛 마법',desc:'마법사 공격력 +4%',kind:'mage',amount:.04,icon:'☾'},
 forest:{name:'숲의 휴식',desc:'아군 전체 최대 체력 +7',kind:'hp',amount:7,icon:'❀'},
 crystalbunny:{name:'얼음 수호',desc:'아군 전체 보호막 +9',kind:'shield',amount:9,icon:'❖'},
 crystaldragon:{name:'수정의 용기',desc:'아군 전체 공격력 +3%',kind:'atk',amount:.03,icon:'◆'},
 blossomowl:{name:'꽃의 지혜',desc:'아군 전체 시작 마나 +10',kind:'mana',amount:10,icon:'✿'},
 axolotl:{name:'물의 가호',desc:'아군 전체 최대 체력 +9',kind:'hp',amount:9,icon:'≈'},
 phoenix:{name:'불꽃의 심장',desc:'아군 전체 공격력 +4%',kind:'atk',amount:.04,icon:'♨'},
 cloudsheep:{name:'구름 방패',desc:'아군 전체 보호막 +10',kind:'shield',amount:10,icon:'☁'},
 redpanda:{name:'음유시인의 노래',desc:'아군 전체 시작 마나 +9',kind:'mana',amount:9,icon:'♫'},
 moonferret:{name:'밤의 속삭임',desc:'암살자 공격력 +5%',kind:'assassin',amount:.05,icon:'☾'},
 griffin:{name:'하늘의 결의',desc:'아군 전체 공격력 +3%',kind:'atk',amount:.03,icon:'✧'},
 otter:{name:'연금술 가호',desc:'아군 전체 최대 체력 +8',kind:'hp',amount:8,icon:'✧'}
});
const getRunPet=()=>{const id=s?.runPetId||meta?.skin||'default';return OWNER_SKINS.some(p=>p.id===id)?id:'default'};
const petPassive=id=>PET_PASSIVES[id]||PET_PASSIVES.default;
function applyPetPassive(){
 if(!s||s.phase!=='battle'||s.petPassiveStage===s.stage)return;
 s.petPassiveStage=s.stage;
 const passive=petPassive(getRunPet());for(const u of s.allies){
  if(u.hp<=0)continue;
  switch(passive.kind){
   case 'mana':u.mana=Math.min(100,(u.mana||0)+passive.amount);break;
   case 'shield':u.shield=(u.shield||0)+passive.amount;break;
   case 'hp':u.max+=passive.amount;u.hp+=passive.amount;break;
   case 'atk':u.atk=Math.max(1,Math.round(u.atk*(1+passive.amount)));break;
   case 'mage':if(u.role?.startsWith('AP'))u.atk=Math.max(1,Math.round(u.atk*(1+passive.amount)));break;
   case 'assassin':if(u.role?.includes('암살자'))u.atk=Math.max(1,Math.round(u.atk*(1+passive.amount)));break;
  }
 }
}
const _tacticSpawn=spawnEnemies;
spawnEnemies=function(){_tacticSpawn();if(!s)return;const region=['야수','용족','정령','심연'][Math.min(3,Math.floor((s.stage-1)/5))];
 s.enemies.forEach((e,i)=>{e.race=s.stage%5===0?region:(i%3===0?region: RACES[(RACES.indexOf(region)+i*2)%RACES.length]);e.range=i%3===0?2:1});
};
const _tacticSetup=setup;
setup=function(mode){_tacticSetup(mode);if(!s)return;s.runPetId=meta?.skin||'default';s.petPassiveStage=0;draw();};
const _tacticResume=resume;
resume=function(){_tacticResume();if(!s)return;s.runPetId=OWNER_SKINS.some(p=>p.id===s.runPetId)?s.runPetId:meta?.skin||'default';if(s.enemies?.some(e=>!e.race)){
 const region=['야수','용족','정령','심연'][Math.min(3,Math.floor((s.stage-1)/5))];s.enemies.forEach((e,i)=>e.race||=(i%2?RACES[(RACES.indexOf(region)+i)%8]:region));}
 draw();};
const _tacticFight=fight;
fight=function(){_tacticFight();if(s?.phase==='battle'){applyPetPassive();draw();}};
function drawTacticalHUD(){
 if(!s)return;
 const enemy=s.enemies.find(e=>e.hp>0)||s.enemies[0];const enemyRace=enemy?.race||'미상';
 const upper=s.allies.filter(u=>u.hp>0&&RACE_COUNTER[u.race]===enemyRace).map(u=>u.race);
 const low=s.allies.filter(u=>u.hp>0&&RACE_COUNTER[enemyRace]===u.race).map(u=>u.race);
 const advice=document.getElementById('raceAdvice');
 if(advice){const adv=[...new Set(upper)].map(x=>`${RACE_ICONS[x]||''}${x}`).join(' · ');
  advice.innerHTML=`<div class="matchup-head">${RACE_ICONS[enemyRace]||'◈'} 적 종족 <strong>${enemyRace}</strong></div><div class="matchup-good">${adv?`유리: ${adv} · 피해 +15%`:'현재 유리한 종족 없음'}</div>${low.length?`<small>주의: ${[...new Set(low)].join(', ')} · 받는 피해 주의</small>`:''}`;}
 const petId=getRunPet(),p=petPassive(petId),pet=OWNER_SKINS.find(x=>x.id===petId);
 const petBox=document.getElementById('petPassive');if(petBox){petBox.innerHTML=`<span aria-hidden="true">${p.icon}</span><span><strong>${pet?.name||'기본 강아지'}</strong><small>${p.desc}</small></span>`;petBox.title=`펫 고유 효과: ${p.name}. ${p.desc}`;}
 const badge=document.getElementById('petBadge');if(badge){badge.textContent=`${p.icon} ${p.name}`;badge.title=p.desc;}
 const guide=document.getElementById('raceGuideContent');if(guide&&!guide.childElementCount){for(const [a,b] of Object.entries(RACE_COUNTER)){
  const row=document.createElement('div');row.className='race-pair';row.textContent=`${RACE_ICONS[a]} ${a}  ›  ${RACE_ICONS[b]} ${b}`;row.title=`${a} → ${b} 공격 시 피해 15% 증가`;guide.appendChild(row);
 }}
 const board=document.getElementById('board');board?.querySelectorAll('.cell[data-race]')?.forEach(c=>{
  if(c.querySelector('.race-medal'))return;const mark=document.createElement('span');mark.className='race-medal';mark.textContent=RACE_ICONS[c.dataset.race]||'◇';mark.title=c.dataset.race;mark.setAttribute('aria-hidden','true');c.appendChild(mark);
 });
}
document.getElementById('continueBtn').onclick=resume;
const _tacticDraw=draw;
draw=function(){_tacticDraw();drawTacticalHUD();};
// A moving projectile for a basic attack, and a circular burst + glowing rays for skill casts.
// Visual feedback NEVER affects the battle state or uses a separate timer for mechanics.
combatFX=function(events){
 if(reduced||!s||s.paused||s.phase!=='battle'||document.body.classList.contains('reduce-effects'))return;
 const world=document.getElementById('boardWorld'),board=document.getElementById('board');if(!world||!board)return;
 const bounds=world.getBoundingClientRect();
 const layer=document.createElement('div');layer.className='battle-fx-layer';layer.setAttribute('aria-hidden','true');world.append(layer);
 const cleanup=()=>{layer.remove()};setTimeout(cleanup,960);
 const cellCenter=cell=>{const r=cell.getBoundingClientRect();return [r.left+r.width/2-bounds.left,r.top+r.height/2-bounds.top]};
 for(const ev of events){const target=board.children[ev.pos];if(!target)continue;
  const cell=target;cell.classList.add(ev.heal?'spell-heal':ev.skill?'tactic-skill':'tactic-basic');
  if(ev.source!==null&&ev.source!==undefined)board.children[ev.source]?.classList.add(ev.skill?'combat-skill':'combat-strike');
  const [tx,ty]=cellCenter(cell);const source=board.children[ev.source];const [sx,sy]=source?cellCenter(source):[tx-35,ty-35];
  const kind=ev.kind||'';const isMagic=ev.skill||['sage','mist','ember','wisp'].includes(kind);
  const elemental=kind==='ember'?'fire':kind==='sage'||kind==='mist'?'ice':kind==='wisp'||kind==='shade'?'shadow':kind==='oak'?'guard':'arcane';
  const burst=document.createElement('span');burst.className=`fx-hit ${ev.heal?'fx-heal':ev.skill?'fx-ultimate':'fx-normal'} fx-${elemental}`;
  burst.style.cssText=`left:${tx}px;top:${ty}px`;burst.textContent=ev.heal?'✚':ev.skill?'✦':'✧';layer.append(burst);
  if(source&&ev.source!==ev.pos&&!ev.heal){const projectile=document.createElement('span');projectile.className=`fx-trail ${ev.skill?'fx-spell-shot':'fx-basic-shot'} ${isMagic?'fx-magic-shot':''} fx-${elemental}`;
   projectile.style.cssText=`--x1:${sx}px;--y1:${sy}px;--x2:${tx}px;--y2:${ty}px;`;projectile.textContent=ev.skill?'✦':ev.range>1?'➤':'⌁';layer.append(projectile);}
  if(ev.damage!==undefined&&ev.damage>0){const num=document.createElement('span');num.className=`fx-damage ${ev.heal?'fx-positive':ev.skill?'fx-magical':'fx-physical'}`;
   num.style.cssText=`left:${tx}px;top:${ty}px`;num.textContent=`${ev.heal?'+':'−'}${Math.round(ev.damage)}`;layer.append(num);}
  if(ev.advantage){const tag=document.createElement('span');tag.className='fx-counter';tag.style.cssText=`left:${tx}px;top:${ty-31}px`;tag.textContent='상성 우위!';layer.append(tag);}
 }
};
window.arcaneTactics=Object.freeze({counters:RACE_COUNTER,passives:PET_PASSIVES,multiplier:raceMultiplier,
 get active(){return s?{stage:s.stage,enemyRaces:s.enemies.map(x=>x.race),pet:s.runPetId||meta.skin,passive:petPassive(getRunPet())}:null},
 check(){const a=[['상성 8종',Object.keys(RACE_COUNTER).length===8],['상성 고유 연결',new Set(Object.values(RACE_COUNTER)).size===8],['유리 +15%',raceMultiplier('인간','언데드')===1.15],['불리 -8%',raceMultiplier('언데드','인간')===.92],['펫 효과 전체',OWNER_SKINS.every(p=>!!PET_PASSIVES[p.id])],['기본 강아지 무료',OWNER_SKINS[0]?.id==='default'&&OWNER_SKINS[0]?.price===0],['UI 패널 존재',!!document.getElementById('petPassive')],['기존 5성 합성',typeof manualCombine==='function']];console.table(a.map(([name,ok])=>({검사:name,결과:ok?'PASS':'FAIL'})));return a.every(x=>x[1]);}}
);
if(!s) {const b=document.getElementById('raceGuideContent');if(b)for(const [a,def] of Object.entries(RACE_COUNTER)){const r=document.createElement('div');r.className='race-pair';r.textContent=`${RACE_ICONS[a]} ${a} › ${RACE_ICONS[def]} ${def}`;b.append(r);}}

// Show pet passive in the separate growth menu without changing its saved mechanics.
document.getElementById('growthOpen')?.addEventListener('click',()=>{const box=document.getElementById('growthPetBonus');if(box)box.textContent='고유 능력 · '+petPassive(meta.skin).desc});
