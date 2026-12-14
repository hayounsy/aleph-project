'use strict';
// ARCANE GRID v0.1. All state transitions remain local and deterministic.
const CONFIG={easy:{gold:30,hp:10,enemyHP:.8,enemyAtk:.85},hard:{gold:12,hp:6,enemyHP:1.5,enemyAtk:1.35}};
const UNITS=[
{id:'oak',name:'아우렐리아',glyph:'♜',role:'AD 탱커',race:'인간',cost:1,hp:105,atk:12,range:1},
{id:'mist',name:'스즈',glyph:'✦',role:'AP 탱커',race:'정령',cost:2,hp:95,atk:15,range:2},
{id:'blade',name:'레온',glyph:'⚔',role:'AD 근거리',race:'인간',cost:1,hp:75,atk:21,range:1},
{id:'ember',name:'바이렌',glyph:'◆',role:'AP 근거리',race:'용족',cost:2,hp:78,atk:27,range:1},
{id:'hunter',name:'렉스',glyph:'➹',role:'AD 원거리',race:'야수',cost:2,hp:58,atk:25,range:3},
{id:'sage',name:'엘로웬',glyph:'✧',role:'AP 원거리',race:'천상',cost:3,hp:51,atk:35,range:3},
{id:'shade',name:'벨자라',glyph:'◈',role:'AD 암살자',race:'심연',cost:2,hp:60,atk:32,range:1},
{id:'wisp',name:'이리스',glyph:'✶',role:'AP 암살자',race:'언데드',cost:3,hp:55,atk:38,range:1},
{id:'bastion',name:'루시안',glyph:'♜',role:'AD 탱커',race:'인간',cost:2,hp:124,atk:13,range:1,skillId:'oak'},
{id:'iron',name:'아스터',glyph:'♜',role:'AD 탱커',race:'기계',cost:3,hp:143,atk:15,range:1,skillId:'oak'},
{id:'golem',name:'마리나',glyph:'♜',role:'AD 탱커',race:'정령',cost:4,hp:189,atk:17,range:1,skillId:'oak'},
{id:'oracle',name:'세레니아',glyph:'✦',role:'AP 탱커',race:'천상',cost:3,hp:119,atk:19,range:2,skillId:'mist'},
{id:'saint',name:'루미엘',glyph:'✦',role:'AP 탱커',race:'인간',cost:4,hp:133,atk:23,range:2,skillId:'mist'},
{id:'seraph',name:'노아',glyph:'✦',role:'AP 탱커',race:'천상',cost:5,hp:157,atk:28,range:2,skillId:'mist'},
{id:'duelist',name:'미라',glyph:'⚔',role:'AD 근거리',race:'야수',cost:2,hp:84,atk:26,range:1,skillId:'blade'},
{id:'berserker',name:'카이른',glyph:'⚔',role:'AD 근거리',race:'야수',cost:3,hp:105,atk:28,range:1,skillId:'blade'},
{id:'king',name:'엘리오',glyph:'⚔',role:'AD 근거리',race:'인간',cost:5,hp:139,atk:41,range:1,skillId:'blade'},
{id:'pyro',name:'카엘리스',glyph:'◆',role:'AP 근거리',race:'용족',cost:3,hp:92,atk:33,range:1,skillId:'ember'},
{id:'spellblade',name:'포피',glyph:'◆',role:'AP 근거리',race:'정령',cost:4,hp:109,atk:41,range:1,skillId:'ember'},
{id:'inferno',name:'이그니아',glyph:'◆',role:'AP 근거리',race:'용족',cost:5,hp:133,atk:51,range:1,skillId:'ember'},
{id:'ranger',name:'리리아',glyph:'➹',role:'AD 원거리',race:'인간',cost:1,hp:55,atk:22,range:3,skillId:'hunter'},
{id:'falcon',name:'카이아',glyph:'➹',role:'AD 원거리',race:'야수',cost:3,hp:74,atk:33,range:3,skillId:'hunter'},
{id:'sniper',name:'미모',glyph:'➹',role:'AD 원거리',race:'기계',cost:4,hp:84,atk:39,range:3,skillId:'hunter'},
{id:'witch',name:'아엘린',glyph:'✧',role:'AP 원거리',race:'정령',cost:2,hp:55,atk:31,range:3,skillId:'sage'},
{id:'astral',name:'에스텔',glyph:'✧',role:'AP 원거리',race:'천상',cost:4,hp:66,atk:54,range:3,skillId:'sage'},
{id:'archmage',name:'아르칸',glyph:'✧',role:'AP 원거리',race:'인간',cost:5,hp:82,atk:70,range:3,skillId:'sage'},
{id:'rogue',name:'도리안',glyph:'◈',role:'AD 암살자',race:'언데드',cost:1,hp:51,atk:26,range:1,skillId:'shade'},
{id:'executioner',name:'말파스',glyph:'◈',role:'AD 암살자',race:'심연',cost:4,hp:83,atk:51,range:1,skillId:'shade'},
{id:'reaper',name:'네리아',glyph:'◈',role:'AD 암살자',race:'언데드',cost:5,hp:99,atk:61,range:1,skillId:'shade'},
{id:'trickster',name:'에일린',glyph:'✶',role:'AP 암살자',race:'정령',cost:2,hp:59,atk:35,range:1,skillId:'wisp'},
{id:'specter',name:'세라핀',glyph:'✶',role:'AP 암살자',race:'심연',cost:4,hp:70,atk:57,range:1,skillId:'wisp'},
{id:'phantom',name:'리벤',glyph:'✶',role:'AP 암살자',race:'심연',cost:5,hp:90,atk:70,range:1,skillId:'wisp'}];
const $=id=>document.getElementById(id);let s=null,tick=null,chosen=null,slots=[],offer=[],reduced=false,dragged=null;
const STORAGE={points:'arcane_grid_points_v1',run:'arcane_grid_run_v2',settings:'arcane_grid_settings_v2',best:'arcane_grid_best_v2'};
const STAGE_THEMES=['초록빛 숲','잿불 요새','수정 궁전','공허의 왕좌'];
const readStore=(key)=>{try{return localStorage.getItem(key)}catch{return null}};
const writeStore=(key,value)=>{try{localStorage.setItem(key,value);return true}catch{return false}};
const removeStore=(key)=>{try{localStorage.removeItem(key)}catch{}};
const getBest=()=>{const n=Number(readStore(STORAGE.best));return Number.isInteger(n)&&n>=0&&n<=20?n:0};
function rememberBest(n){if(n>getBest())writeStore(STORAGE.best,String(n));}
function saveSettings(){writeStore(STORAGE.settings,JSON.stringify({reduce:reduced}));}
function saveRun(){
 if(!s)return;
 const serial={version:2,state:s,offerIds:offer.map(x=>x?.id||null),chosen};
 writeStore(STORAGE.run,JSON.stringify(serial));
}
function validateUnit(u){
 return u&&typeof u==='object'&&UNITS.some(x=>x.id===u.id)&&typeof u.uid==='string'&&u.uid.length<150
 &&Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=100000&&Number.isFinite(u.max)&&u.max>0&&u.max<=100000
 &&Number.isFinite(u.mana)&&u.mana>=0&&u.mana<=100&&Number.isFinite(u.atk)&&u.atk>=0&&u.atk<=10000&&(!('star' in u)||(Number.isInteger(u.star)&&u.star>=1&&u.star<=5))
 &&(u.pos===undefined||(Number.isInteger(u.pos)&&u.pos>=12&&u.pos<30));
}
function validSavedRun(raw){
 try{
  const d=JSON.parse(raw);
  if(d.version!==2||!d.state||!Array.isArray(d.offerIds)||d.offerIds.length!==5) return null;
  const v=d.state;
  if(!['easy','hard'].includes(v.mode)||!['prep','battle','won'].includes(v.phase))return null;
  if(!Number.isInteger(v.stage)||v.stage<1||v.stage>20||!Number.isInteger(v.completed)||v.completed<0||v.completed>v.stage)return null;
  if(!Number.isInteger(v.gold)||v.gold<0||v.gold>1000000||!Number.isInteger(v.hp)||v.hp<0||v.hp>100000)return null;
  if(!Number.isInteger(v.level)||v.level<1||v.level>5||!Number.isInteger(v.xp)||v.xp<0||v.xp>10000)return null;
  if(!Number.isInteger(v.seconds)||v.seconds<0||v.seconds>100000||!Number.isFinite(v.seed))return null;
  if(!Array.isArray(v.allies)||!Array.isArray(v.bench)||!Array.isArray(v.enemies)||v.allies.length>5||v.bench.length>12||v.enemies.length>5)return null;
  if(![...v.allies,...v.bench].every(validateUnit))return null;
  if(new Set(v.allies.map(x=>x.pos)).size!==v.allies.length)return null;
  if(!v.enemies.every(e=>e&&Number.isFinite(e.hp)&&e.hp>=0&&e.hp<100000&&Number.isFinite(e.max)&&e.max>0&&e.max<100000&&Number.isInteger(e.pos)&&e.pos>=0&&e.pos<12))return null;
  if(!d.offerIds.every(id=>id===null||UNITS.some(u=>u.id===id)))return null;
  // 이전 저장 게임의 직업형 표시명만 새 영웅 고유 이름으로 동기화한다.
  for(const hero of [...v.allies,...v.bench]){const base=UNITS.find(u=>u.id===hero.id);if(base)hero.name=base.name;}
  return {state:v,offer:d.offerIds.map(id=>UNITS.find(u=>u.id===id)||null),chosen:typeof d.chosen==='string'?d.chosen:null};
 }catch{return null}
}
function refreshContinue(){
 const raw=readStore(STORAGE.run);
 if(!raw){$('continueBtn').classList.add('hidden');return}
 const data=validSavedRun(raw);
 if(!data){removeStore(STORAGE.run);$('continueBtn').classList.add('hidden');$('menuNote').textContent='손상된 저장값을 감지해 안전하게 초기화했습니다. 새 도전을 시작할 수 있습니다.';return}
 $('continueBtn').classList.remove('hidden');
 $('continueBtn').textContent=`이어하기 · ${data.state.stage}단계 (${data.state.mode==='easy'?'이지':'하드'})`;
}
function resume(){
 const d=validSavedRun(readStore(STORAGE.run));
 if(!d){refreshContinue();return}
 clearInterval(tick);tick=null;
 s=d.state;if(!Number.isInteger(s.nextUid))s.nextUid=0;offer=d.offer;chosen=d.chosen;dragged=null;slots=[];
 // 다시 접속한 뒤 자동 전투는 중단된 상태로 복원해 사용자가 직접 재개한다.
 if(s.phase==='battle')s.paused=true;
 $('setup').classList.add('hidden');$('game').classList.remove('hidden');
 say(s.phase==='battle'?'진행 중이던 전투가 일시정지 상태로 복원되었습니다. 재개 버튼 또는 P·Space를 누르세요.':'저장된 도전을 이어합니다.');
 draw();
 if(s.phase==='battle')tick=setInterval(attackTick,1000);
}

const SKILLS={oak:['철벽 결의','아군 전체에 방어막을 부여합니다.'],mist:['생명의 안개','가장 부상당한 아군의 체력을 회복합니다.'],blade:['섬광 베기','적 한 명에게 강력한 물리 피해를 줍니다.'],ember:['화염 폭발','모든 적에게 마법 범위 피해를 줍니다.'],hunter:['관통 화살','적 한 명에게 강한 원거리 피해를 줍니다.'],sage:['유성 낙하','모든 적에게 강력한 마법 피해를 줍니다.'],shade:['그림자 급습','체력이 낮은 적을 처형하듯 공격합니다.'],wisp:['영혼 흡수','적에게 피해를 주고 자신의 체력을 회복합니다.']};
const getPoints=()=>{try{const n=Number(readStore(STORAGE.points));return Number.isFinite(n)&&n>=0?Math.floor(n):0}catch{return 0}};
const storePoints=n=>{writeStore(STORAGE.points,String(n))};
function say(t){$('log').textContent=t}
function setup(mode){clearInterval(tick);tick=null;removeStore(STORAGE.run);reduced=false;document.body.classList.remove('reduce-effects');saveSettings();s={mode,stage:1,completed:0,gold:CONFIG[mode].gold,hp:CONFIG[mode].hp,level:1,xp:0,phase:'prep',seconds:0,battleTick:0,paused:false,seed:initialSeed(),nextUid:0,bench:[],allies:[],enemies:[]};chosen=null;dragged=null;slots=[];offer=[];$('setup').classList.add('hidden');$('game').classList.remove('hidden');roll(true);spawnEnemies();say('1단계 시작. 유닛을 구매한 뒤 벤치에서 파란 칸으로 드래그해 배치하세요.');draw();}
function initialSeed(){
 try{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]||1}catch{return (Date.now() ^ Math.floor(Math.random()*0xffffffff))>>>0||1}
}
// 코스트 등장 확률: 레벨 1~5별로 1~5코스트 합계 100%.
const SHOP_ODDS={
 1:[100,0,0,0,0],
 2:[85,15,0,0,0],
 3:[65,28,7,0,0],
 4:[48,35,15,2,0],
 5:[35,33,23,8,1]
};
function weightedCost(){const weights=SHOP_ODDS[s.level]||SHOP_ODDS[5];let r=rand()*100;for(let c=1;c<=5;c++){r-=weights[c-1];if(r<0)return c}return 5}
function randomShopUnit(){const cost=weightedCost(),pool=UNITS.filter(u=>u.cost===cost);return pool[Math.floor(rand()*pool.length)]}
function awardStageXP(n=2){if(!s)return;s.xp+=n;while(s.level<5&&s.xp>=nextXp()){s.xp-=nextXp();s.level++}if(s.level>=5)s.xp=0;}
function rand(){s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296}
function capacity(){return Math.min(s.level,5)}
function nextXp(){return 4*s.level}
function roll(free=false){if(!free){if(s.phase!=='prep'||s.gold<2)return;s.gold-=2}offer=Array.from({length:5},()=>randomShopUnit());draw()}
function buy(i){
 if(!s||!['prep','battle'].includes(s.phase))return;
 const u=offer[i];if(!u||s.gold<u.cost){say('골드가 부족합니다.');return}
 // 수동 합성 방식에서는 구매만으로 빈 공간을 만들 수 없으므로 보유 상한을 엄격히 적용합니다.
 if(s.bench.length+s.allies.length>=12){say('보유 한도는 12명입니다. 먼저 직접 합성해 자리를 비워주세요.');return}
 s.gold-=u.cost;
 s.nextUid=(Number.isInteger(s.nextUid)?s.nextUid:0)+1;
 s.bench.push({...u,max:u.hp,mana:0,manaMax:100,shield:0,uid:`v11-${u.id}-${s.stage}-${s.nextUid}`});
 offer[i]=null;
 say(`${u.name} 구매 완료. 같은 캐릭터·같은 성급 2개를 모아 [합성] 버튼으로 직접 강화하세요.`);
 draw();
}
// 성급 합성: 같은 id 및 같은 성급 유닛 2개를 1개 상위 성급으로 (최대 5성).
// 전장에 있던 유닛을 우선 보존하여 배치 좌표가 유지되도록 합니다.
const STAR_HP=[0,1,1.65,2.65,4.2,6.5],STAR_ATK=[0,1,1.5,2.25,3.35,5],STAR_SKILL=[0,1,1.2,1.48,1.83,2.25];
const starOf=u=>Number.isInteger(u.star)&&u.star>=1&&u.star<=5?u.star:1;
function setStarStats(unit,star){
 const base=UNITS.find(u=>u.id===unit.id);
 if(!base)throw Error('존재하지 않는 챔피언');
 unit.star=star;
 unit.max=Math.round(base.hp*STAR_HP[star]);
 unit.hp=unit.max;
 unit.atk=Math.round(base.atk*STAR_ATK[star]);
 unit.mana=0;unit.shield=0;
 return unit;
}
// 사용자가 버튼을 누른 경우에만 단 한 쌍을 합성합니다. 연쇄 합성은 실행하지 않습니다.
// state 외의 게임 상태, DOM, 저장소에는 직접 접근하지 않는 순수한 상태 변경 로직.
function combineDuplicates(state,id,star){
 if(!state||state.phase!=='prep'||!UNITS.some(u=>u.id===id)||!Number.isInteger(star)||star<1||star>=5)return [];
 const matches=[...state.allies,...state.bench].filter(u=>u.id===id&&starOf(u)===star);
 if(matches.length<2)return [];
 const [survivor,victim]=matches;
 // 전장 유닛을 먼저 고르므로 기존 포지션/uid를 유지하고 벤치 유닛을 우선 소모합니다.
 state.allies=state.allies.filter(x=>x!==victim);
 state.bench=state.bench.filter(x=>x!==victim);
 const items=[survivor,victim].flatMap(u=>Array.isArray(u.items)?u.items:[]);
 if(items.length)survivor.items=items;
 setStarStats(survivor,star+1);
 return [{id,name:survivor.name,star:star+1,uid:survivor.uid,board:state.allies.includes(survivor)}];
}
function manualCombine(id,star){
 if(!s||s.phase!=='prep')return;
 const merged=combineDuplicates(s,id,star);
 if(!merged.length){say('합성할 동일 캐릭터·동일 성급 2개가 필요합니다.');draw();return}
 if(chosen&&!s.bench.some(u=>u.uid===chosen))chosen=null;
 say(mergeMessage(merged));
 draw();
}
function availableMerges(state){
 if(!state)return [];
 const counts=new Map();
 for(const unit of [...state.allies,...state.bench]){
  const star=starOf(unit);if(star>=5)continue;
  const key=unit.id+':'+star;
  const item=counts.get(key)||{id:unit.id,name:unit.name,star,count:0};
  item.count++;counts.set(key,item);
 }
 return [...counts.values()].filter(item=>item.count>=2);
}
function mergeMessage(merges){
 if(!merges.length)return '';
 return merges.map(m=>`${m.name} ${'★'.repeat(m.star)} (${m.star}성) 합성!`).join(' / ');
}
function unitTooltip(u){
 const stars='★'.repeat(starOf(u)),max=u.max||u.hp,mpMax=u.manaMax||100;
 const skill=typeof SKILLS!=='undefined'?(SKILLS[u.skillId||u.id]?.[0]||'기본 공격'):'기본 공격';
 return `${u.name} · ${stars} (${starOf(u)}성)\n직업 ${u.role||'적 유닛'} / 종족 ${u.race||'-'}\nHP ${Math.ceil(u.hp)}/${Math.ceil(max)} · MP ${Math.ceil(u.mana||0)}/${mpMax}\n공격력 ${u.atk||0} · 사거리 ${u.range||1}칸 · 보호막 ${Math.ceil(u.shield||0)}\n스킬: ${u.skillId==='enemy'?'비전 충격':skill}${typeof raceHint==='function'&&u.race?'\n종족 상성: '+raceHint(u.race):''}${u.items?.length?'\n장착 아이템: '+u.items.join(', '):''}`;
}
function spawnEnemies(){s.enemies=[];const n=Math.min(1+Math.floor((s.stage-1)/2),5);for(let i=0;i<n;i++){const hp=Math.round((40+s.stage*7)*CONFIG[s.mode].enemyHP);s.enemies.push({name:s.stage%5===0?'시험의 수호자':'침입자',glyph:s.stage%5===0?'♛':'♟',hp,max:hp,atk:Math.round((7+s.stage*1.8)*CONFIG[s.mode].enemyAtk),pos:Math.floor(i/6)*6+(i%6),alive:true,mana:0,manaMax:100,shield:0})}}
// A character has ONE visual identity. Shop, bench, board, and drag preview
// resolve the SAME image path from the current equipped full-roster skin set.
// Old assets/units and battle-skins were unrelated illustrations and could even
// switch a character's apparent gender. Never use them for playable heroes.
function unitBattleArtPath(u){
 return typeof unitArtPath==='function' ? unitArtPath(u) : `assets/heroes/${u.id}.webp`;
}
function enemyBattleArtPath(u){
 const labels={'인간':'human','정령':'spirit','용족':'dragon','기계':'machine','야수':'beast','언데드':'undead','천상':'celestial','심연':'abyss'};
 return `assets/battle-enemies/${labels[u.race]||'beast'}.webp`;
}
function draw(){if(!s)return;$('status').textContent=({prep:'배치 준비',battle:'자동 전투',won:'스테이지 승리',over:'도전 종료'})[s.phase];$('stageLabel').textContent=`STAGE ${s.stage} / 20 · ${s.mode==='easy'?'EASY':'HARD'}`;$('gold').textContent=s.gold;$('hp').textContent=s.hp;$('level').textContent=s.level;$('shopOdds').textContent=`Lv.${s.level} 코스트 확률 · ${SHOP_ODDS[s.level].map((v,i)=>`${i+1}코 ${v}%`).join(' / ')}`;$('deployed').textContent=`${s.allies.length}/${capacity()}`;$('xp').textContent=`${s.xp}/${nextXp()}`;$('points').textContent=getPoints();$('best').textContent=`최고 기록 ${getBest()}단계`;const themeIdx=Math.min(3,Math.floor((s.stage-1)/5));$('terrain').textContent='· '+STAGE_THEMES[themeIdx];$('arena').dataset.terrain=String(themeIdx);$('arena').dataset.stage=String(s.stage);$('arena').style.setProperty('--current-stage-bg',`url("assets/backgrounds/stage-${String(s.stage).padStart(2,'0')}.webp")`);$('arena').dataset.paused=String(!!s.paused);$('shop').dataset.biome=String(themeIdx);$('shop').dataset.shopStyle=meta?.shopStyle||'ornate';$('shop').style.setProperty('--shop-stage-bg',`url("assets/backgrounds/stage-${String(s.stage).padStart(2,'0')}.webp")`);$('completed').textContent=`성공 ${s.completed}단계`;$('timer').textContent=`${String(Math.floor(s.seconds/60)).padStart(2,'0')}:${String(s.seconds%60).padStart(2,'0')}`;$('battleState').textContent=s.paused?'일시정지':s.phase==='battle'?'전투 진행 중':'준비 또는 종료';$('levelBtn').disabled=s.phase!=='prep'||s.gold<4||s.level>=5;$('fightBtn').disabled=s.phase!=='prep'||!s.allies.length;$('fightBtn').classList.toggle('hidden',s.phase==='won'||s.phase==='over');$('nextBtn').classList.toggle('hidden',s.phase!=='won');$('pauseBtn').disabled=s.phase!=='battle';$('pauseBtn').textContent=s.paused?'재개':'일시정지';$('reduceBtn').textContent=`움직임 줄이기: ${reduced?'켜짐':'꺼짐'}`;$('effectDescription').textContent=reduced?'효과 OFF: 움직이는 피해 숫자·타격 불꽃·마법 발광을 끕니다. HP·MP와 전투 판정은 그대로 유지됩니다.':'효과 ON: 공격 불꽃·마법 발광·떠오르는 피해 숫자가 표시됩니다.';$('reduceBtn').setAttribute('aria-pressed',String(reduced));$('rerollBtn').disabled=s.phase!=='prep'||s.gold<2;
const races={};for(const a of s.allies)races[a.race]=(races[a.race]||0)+1;$('synergy').textContent=Object.entries(races).filter(([_,n])=>n>=2).map(([r,n])=>`${r} ${n}명: 공격력 +10%`).join(' / ')||'같은 종족 2명 이상 배치 시 공격력 +10%';
$('board').replaceChildren();for(let pos=0;pos<30;pos++){const ally=s.allies.find(x=>(s.phase==='battle'?effectivePos(x):x.pos)===pos&&x.hp>0),enemy=s.enemies.find(x=>(s.phase==='battle'?effectivePos(x):x.pos)===pos&&x.hp>0);const b=document.createElement('button');b.className=`cell ${pos<12?'enemy-row':'ally-row'} ${ally?'unit':''} ${enemy?'enemy':''}`;b.type='button';b.disabled=!ally&&!enemy&&(s.phase!=='prep'||pos<12);b.setAttribute('aria-label',ally?`${ally.name} ${starOf(ally)}성, 배치 해제`:enemy?`${enemy.name}, 체력 ${enemy.hp}`:`${Math.floor(pos/6)+1}행 ${pos%6+1}열, 빈 칸`);if(ally||enemy){const x=ally||enemy;b.dataset.cost=String(x.cost||0);b.dataset.faction=ally?'ally':'enemy';if(ally)b.dataset.heroId=x.id;const hpMax=Math.max(1,x.max||x.hp);const hpPct=Math.max(0,Math.min(100,Math.round(x.hp/hpMax*100)));const mpPct=Math.max(0,Math.min(100,Math.round((x.mana||0)/(x.manaMax||100)*100)));const skill=ally?SKILLS[x.skillId||x.id]?.[0]:'적의 비전 충격';b.dataset.race=x.race||'미상';b.dataset.raceColor=typeof raceColor==='function'?raceColor(x.race):'';b.title=unitTooltip(x);b.dataset.tooltip=unitTooltip(x);b.innerHTML=`<span class="portrait portrait-art ${ally?'ally-portrait':'enemy-portrait'}">${ally?`<img src="${unitBattleArtPath(x)}" alt="" draggable="false">`:`<img src="${enemyBattleArtPath(x)}" alt="" draggable="false">`}</span><span class="unit-name">${x.name}${ally?` <span class="stars" aria-label="${starOf(x)}성">${'★'.repeat(starOf(x))}</span>`:''}</span><span class="resource-bars"><span class="resource-track hp-track" role="meter" aria-label="체력" aria-valuenow="${x.hp}" aria-valuemin="0" aria-valuemax="${hpMax}"><i style="width:${hpPct}%"></i></span><span class="resource-track mp-track" role="meter" aria-label="마나" aria-valuenow="${x.mana||0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${mpPct}%"></i></span></span><small class="hp-text">${x.hp}/${hpMax} · MP ${x.mana||0}</small>`}b.addEventListener('click',()=>{if(!suppressPlacementClick)place(pos)});
if(ally&&s.phase==='prep')makeDraggable(b,'board',ally.uid);
b.dataset.pos=String(pos);b.classList.toggle('battle-active',s.phase==='battle'&&!s.paused&&!!(ally||enemy));
$('board').appendChild(b)}
$('bench').replaceChildren();s.bench.forEach((u,i)=>{const b=document.createElement('button');b.type='button';b.innerHTML=`<img src="${unitBattleArtPath(u)}" alt="" draggable="false"><span>${u.name} <span class="stars" aria-label="${starOf(u)}성">${'★'.repeat(starOf(u))}</span></span>`;b.className=chosen===u.uid?'selected':'';b.dataset.heroId=u.id;b.title=unitTooltip(u);b.dataset.tooltip=unitTooltip(u);b.addEventListener('click',()=>{if(!suppressPlacementClick){chosen=u.uid;draw()}});
if(s.phase==='prep')makeDraggable(b,'bench',u.uid);
$('bench').appendChild(b)});
 const mergeBox=$('mergeChoices');mergeBox.replaceChildren();
 const combinations=availableMerges(s);
 if(!combinations.length){const hint=document.createElement('span');hint.className='merge-empty';hint.textContent='합성 가능한 조합 없음';mergeBox.appendChild(hint)}
 for(const pair of combinations){
  const btn=document.createElement('button');btn.type='button';btn.className='secondary manual-merge-btn';
  btn.textContent=`${pair.name} ${'★'.repeat(pair.star)} → ${'★'.repeat(pair.star+1)} · 합성`;
  btn.title=`${pair.name} ${pair.star}성 2개를 소모해 ${pair.star+1}성 1개로 합성 (직접 선택)`;
  btn.disabled=s.phase!=='prep';
  btn.addEventListener('click',()=>manualCombine(pair.id,pair.star));mergeBox.appendChild(btn);
 }
 $('shop').replaceChildren();offer.forEach((u,i)=>{const b=document.createElement('button');b.type='button';b.classList.add('stage-shop-card');if(u){b.dataset.cost=String(u.cost);b.dataset.race=u.race;b.dataset.heroId=u.id;}b.disabled=!u||s.gold<u.cost||!['prep','battle'].includes(s.phase)||s.bench.length+s.allies.length>=12;if(u)b.innerHTML=`<img class="shop-portrait" src="${unitArtPath(u)}" alt="" draggable="false"><strong>${u.name}</strong><small>${u.role}</small><span class="cost">${u.cost}G</span>`;else b.textContent='구매 완료';if(u){b.title=unitTooltip(u);b.dataset.tooltip=unitTooltip(u)}b.addEventListener('click',()=>buy(i));$('shop').appendChild(b)});if(s.phase!=='over')saveRun();if(typeof renderFieldLoot==='function')renderFieldLoot();if(typeof renderOwner==='function')renderOwner()}
// Unified pointer drag: works with a mouse and touch; native drag is disabled.
// Click-to-select placement remains available for keyboard accessibility.
let pointerDrag=null;
let suppressPlacementClick=false;
function dragCleanup(){
  document.querySelectorAll('.drag-over,.drag-source').forEach(e=>e.classList.remove('drag-over','drag-source'));
  document.querySelector('.drag-preview')?.remove();
  pointerDrag=null;dragged=null;
}
function makeDraggable(element,source,uid){
  element.draggable=false;
  element.classList.add('draggable');
  element.setAttribute('aria-label',(element.getAttribute('aria-label')||element.textContent||'유닛')+' — 드래그하여 이동');
  element.addEventListener('pointerdown',event=>{
    if(!s||s.phase!=='prep'||event.button!==0)return;
    pointerDrag={source,uid,startX:event.clientX,startY:event.clientY,active:false,origin:element, pointerId:event.pointerId};
  });
}
document.addEventListener('pointermove',event=>{
  if(!pointerDrag||pointerDrag.pointerId!==event.pointerId)return;
  const d=pointerDrag;
  if(!d.active){
    if(Math.hypot(event.clientX-d.startX,event.clientY-d.startY)<8)return;
    d.active=true;dragged={source:d.source,uid:d.uid};d.origin.classList.add('drag-source');
    d.ghost=document.createElement('div');d.ghost.className='drag-preview';
    const unit=(d.source==='bench'?s.bench:s.allies).find(u=>u.uid===d.uid);
    d.ghost.innerHTML=unit?`<img src="${unitBattleArtPath(unit)}" alt=""><span>${unit.name}</span>`:'';
    document.body.appendChild(d.ghost);
    document.body.classList.add('is-dragging');
  }
  event.preventDefault();
  d.ghost.style.left=`${event.clientX}px`;d.ghost.style.top=`${event.clientY}px`;
  document.querySelectorAll('.drag-over').forEach(e=>e.classList.remove('drag-over'));
  const target=document.elementFromPoint(event.clientX,event.clientY);
  const cell=target?.closest('.cell[data-pos]');
  const bench=target?.closest('#bench');
  if(cell&&Number(cell.dataset.pos)>=12)cell.classList.add('drag-over');
  else if(bench&&d.source==='board')bench.classList.add('drag-over');
},{passive:false});
document.addEventListener('pointerup',event=>{
 if(!pointerDrag||pointerDrag.pointerId!==event.pointerId)return;
 const d=pointerDrag;
 if(!d.active){dragCleanup();return}
 const target=document.elementFromPoint(event.clientX,event.clientY);
 const cell=target?.closest('.cell[data-pos]');
 const bench=target?.closest('#bench');
 // Clean visual ghost first; drop handlers rebuild the board on success.
 suppressPlacementClick=true;
 if(cell&&Number(cell.dataset.pos)>=12)dropOnBoard(Number(cell.dataset.pos));
 else if(bench)dropOnBench();
 document.body.classList.remove('is-dragging');dragCleanup();
 // Ignore the synthetic click after drag but not the next actual user click.
 setTimeout(()=>{suppressPlacementClick=false},0);
});
document.addEventListener('pointercancel',()=>{document.body.classList.remove('is-dragging');dragCleanup()});
function dropOnBoard(pos){
  if(!dragged||s.phase!=='prep'||pos<12)return;
  const {source,uid}=dragged;
  const current=s.allies.find(x=>x.pos===pos);
  if(source==='bench'){
    const idx=s.bench.findIndex(x=>x.uid===uid);
    if(idx<0)return;
    if(current){say('이미 유닛이 있는 칸입니다. 빈 칸으로 드래그하세요.');return}
    if(s.allies.length>=capacity()){say('배치 한도입니다. 레벨을 올리세요.');return}
    const u=s.bench.splice(idx,1)[0];u.pos=pos;s.allies.push(u);
    chosen=null;say(`${u.name}을(를) 전장에 배치했습니다.`);draw();return;
  }
  if(source==='board'){
    const u=s.allies.find(x=>x.uid===uid);
    if(!u||u.pos===pos)return;
    const oldPos=u.pos;
    if(current)current.pos=oldPos;
    u.pos=pos;chosen=null;
    say(current?`${u.name}과(와) ${current.name}의 위치를 교환했습니다.`:`${u.name}의 위치를 옮겼습니다.`);draw();
  }
}
function dropOnBench(){
  if(!dragged||dragged.source!=='board'||s.phase!=='prep')return;
  const idx=s.allies.findIndex(x=>x.uid===dragged.uid);
  if(idx<0)return;
  const [u]=s.allies.splice(idx,1);delete u.pos;s.bench.push(u);
  chosen=null;say(`${u.name}을(를) 벤치로 돌려보냈습니다.`);draw();
}
function place(pos){if(s.phase!=='prep'||pos<12)return;const existing=s.allies.find(x=>x.pos===pos);if(existing){s.allies=s.allies.filter(x=>x!==existing);s.bench.push(existing);chosen=null;say('유닛을 벤치로 돌려보냈습니다.');draw();return}if(s.allies.length>=capacity()){say('배치 한도입니다. 레벨을 올리세요.');return}const idx=s.bench.findIndex(x=>x.uid===chosen);if(idx<0){say('벤치에서 유닛을 먼저 선택하세요.');return}const u=s.bench.splice(idx,1)[0];u.pos=pos;s.allies.push(u);chosen=null;say(`${u.name} 배치 완료.`);draw()}
function level(){if(!s||s.phase!=='prep'||s.gold<4||s.level>=5)return;s.gold-=4;s.xp+=4;while(s.level<5&&s.xp>=nextXp()){s.xp-=nextXp();s.level++}draw()}
// 전투 시각 효과는 실제 전투 상태와 별도로 표시하며, 동작 감소 설정을 존중한다.
function combatFX(events){
 if(reduced)return;
 const board=$('board');let emotes=0;
 for(const ev of events){
  const cell=board.children[ev.pos];if(!cell)continue;
  cell.classList.add(ev.skill?'skill-flash':'basic-flash',ev.heal?'combat-heal':'combat-hurt');
  if(ev.damage!==undefined){const float=document.createElement('span');float.className='combat-number '+(ev.heal?'heal-number':'');float.textContent=(ev.heal?'+':'−')+Math.round(ev.damage);cell.appendChild(float)}
  if(ev.skill){const effect=document.createElement('span');effect.className='skill-spark';effect.textContent=ev.heal?'✚':'✦';cell.appendChild(effect)}
  if(ev.source!==null&&ev.source!==undefined&&board.children[ev.source]){
   const attacker=board.children[ev.source];attacker.classList.add(ev.skill?'combat-skill':'combat-strike');
   if(ev.skill&&emotes++<2){const bubble=document.createElement('span');bubble.className='combat-emote';bubble.textContent=['✨','마법!','필살기!'][emotes%3];attacker.append(bubble)}
  }
 }
}

function attackTick(){
 if(!s||s.paused||s.phase!=='battle')return;
 s.battleTick++;s.seconds++;
 const events=[];let log=[];let activeAttackerPos=null;let activeAttacker=null;
 const allies=s.allies.filter(x=>x.hp>0),enemies=s.enemies.filter(x=>x.hp>0);
 if(!allies.length||!enemies.length){finishBattle(!!allies.length);return}
 const races={};allies.forEach(a=>races[a.race]=(races[a.race]||0)+1);
 const hit=(target,dmg,skill=false)=>{
   if(!target||target.hp<=0)return;
   const before=target.hp;const raceFactor=typeof raceMultiplier==='function'?raceMultiplier(activeAttacker?.race,target.race):1;let actual=Math.max(1,Math.round(dmg*raceFactor));
   if(target.shield>0){const absorbed=Math.min(actual,target.shield);target.shield-=absorbed;actual-=absorbed}
   target.hp=Math.max(0,target.hp-actual);
   events.push({pos:target.pos,damage:before-target.hp,skill,source:activeAttackerPos,kind:activeAttacker?.skillId||activeAttacker?.id||'enemy',range:activeAttacker?.range||1,advantage:raceFactor>1.01,deflected:raceFactor<.99,enemy:!!activeAttacker&&s.enemies.includes(activeAttacker)});
   if(target.hp===0&&s.enemies.includes(target)){
     // 적을 처치한 순간 자동 획득한다. 펫 이동은 보상과 무관한 꾸미기 기능이다.
     const amount=Math.min(3,1+Math.floor(s.stage/8));
     s.gold+=amount;
     if(typeof arcaneGoldBurst==='function')arcaneGoldBurst(target.pos,amount);
   }
 };
 const heal=(target,amount)=>{if(!target||target.hp<=0)return;const before=target.hp;target.hp=Math.min(target.max,target.hp+Math.round(amount));if(target.hp>before)events.push({pos:target.pos,damage:target.hp-before,heal:true,skill:true,source:activeAttackerPos})};
 // 각 아군은 턴마다 평타 1회, 마나가 100에 도달하면 고유 스킬 1회 사용.
 for(const u of allies){
   if(u.hp<=0)continue;activeAttackerPos=u.pos;activeAttacker=u;
   const live=s.enemies.filter(e=>e.hp>0);if(!live.length)break;
   let t=live[0],base=Math.round(u.atk*(races[u.race]>=2?1.1:1));
   if((u.skillId||u.id)==='shade')t=live.reduce((a,b)=>a.hp<b.hp?a:b);
   if(u.mana>=100){
     u.mana=0;log.push(`${u.name}: ${SKILLS[u.skillId||u.id][0]} 발동!`);
     if((u.skillId||u.id)==='oak'){for(const a of s.allies.filter(x=>x.hp>0)){a.shield=(a.shield||0)+Math.round(26*STAR_SKILL[starOf(u)]);events.push({pos:a.pos,skill:true,source:activeAttackerPos})}}
     else if((u.skillId||u.id)==='mist'){const a=s.allies.filter(x=>x.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];heal(a,42*STAR_SKILL[starOf(u)])}
     else if(['ember','sage'].includes(u.skillId||u.id)){for(const e of live)hit(e,base*((u.skillId||u.id)==='sage'?1.55:1.25),true)}
     else if((u.skillId||u.id)==='shade'){hit(t,base*(t.hp/t.max<.5?3:2),true)}
     else if((u.skillId||u.id)==='wisp'){hit(t,base*1.8,true);heal(u,24*STAR_SKILL[starOf(u)])}
     else hit(t,base*((u.skillId||u.id)==='hunter'?2.1:2),true);
   }else{hit(t,base,false);u.mana=Math.min(100,u.mana+35)}
 }
 // 적도 HP / MP가 표시되며 마나가 찼을 때 강한 공격을 사용한다.
 for(const e of [...s.enemies]){
   if(e.hp<=0)continue;activeAttackerPos=e.pos;activeAttacker=e;
   const live=s.allies.filter(a=>a.hp>0);if(!live.length)break;
   let target=live[0];
   if(e.mana>=100){e.mana=0;hit(target,e.atk*1.65,true);log.push(`${e.name}: 비전 충격 발동!`)}
   else{hit(target,e.atk,false);e.mana=Math.min(100,e.mana+35)}
 }
 if(log.length)say(log.slice(-2).join('  '));
 const win=s.enemies.every(e=>e.hp<=0),lose=s.allies.every(a=>a.hp<=0)||s.seconds>=90;
 if(win||lose){finishBattle(win);return}
 draw();combatFX(events);
}
function fight(){if(!s||s.phase!=='prep'||!s.allies.length)return;s.phase='battle';s.paused=false;s.allies.forEach(a=>{a.max=a.max||a.hp;a.hp=a.max;a.mana=0;a.shield=0});clearInterval(tick);tick=setInterval(attackTick,1000);say('자동 전투 중입니다. 전투는 1초마다 진행됩니다.');draw()}
function finishBattle(win){clearInterval(tick);tick=null;if(win){s.completed=s.stage;awardStageXP(2);s.gold+=5+(s.stage%5===0?15:0);if(s.stage===20){const pts=reward();rememberBest(20);s.phase='over';s.gold=0;s.bench=[];s.allies=[];say(`20단계 클리어! ${pts}P 획득. 도전 골드는 소멸했습니다.`)}else{s.phase='won';rememberBest(s.completed);say(`${s.stage}단계 승리! 경험치 +2. 골드 ${s.gold}G가 다음 단계로 이월됩니다.`)}}else{const pts=reward();rememberBest(s.completed);s.gold=0;s.bench=[];s.allies=[];s.phase='over';say(`${s.stage}단계 실패. 성공 ${s.completed}단계, ${pts}P 획득. 도전 골드는 소멸했습니다.`)}if(s.phase==='over')removeStore(STORAGE.run);draw();if(!reduced){for(const cell of $('board').querySelectorAll(win?'.cell.unit':'.cell.enemy'))cell.classList.add(win?'combat-cheer':'combat-sad');if(typeof ownerAvatar!=='undefined'){/* owner remains independently controlled */}}}
// 현재 도전 포기: 이미 성공한 단계만 포인트로 정산하고 메인으로 이동한다.
// 종료된 도전은 reward()를 다시 호출하지 않아 중복 포인트 지급을 방지한다.
function quitToMenu(){
  if(!s)return;
  const active=s.phase!=='over';
  if(active && !window.confirm(`현재 도전을 포기하고 메인으로 돌아갈까요?\n완료한 ${s.completed}단계의 포인트만 받고 골드·유닛은 모두 사라집니다.`)) return;
  clearInterval(tick);tick=null;
  const completed=s.completed;
  const gained=active?reward():0;rememberBest(completed);removeStore(STORAGE.run);
  s=null;chosen=null;dragged=null;slots=[];offer=[];
  $('game').classList.add('hidden');
  $('setup').classList.remove('hidden');
  $('status').textContent='도전을 시작하세요';
  $('stageLabel').textContent='STAGE —';
  $('menuNote').textContent=active
    ?`도전을 종료했습니다. 성공 ${completed}단계, ${gained}P 지급. 보유 골드와 유닛은 초기화됐습니다. 누적 포인트: ${getPoints()}P`
    :`메인으로 돌아왔습니다. 누적 포인트: ${getPoints()}P`;
  refreshContinue();
}
function reward(){const done=s.completed,base=done*10+Math.floor(done/5)*20+(done===20?100:0),points=base*(s.mode==='hard'?2:1);storePoints(getPoints()+points);return points}
function advance(){if(!s||s.phase!=='won')return;s.loot=[];s.stage++;s.phase='prep';s.seconds=0;s.battleTick=0;s.allies.forEach(a=>{a.hp=a.max||a.hp;a.max=a.max||a.hp;a.mana=0;a.shield=0});spawnEnemies();roll(true);say(`${s.stage}단계. 골드와 유닛은 유지되며 합성은 직접 선택해야 합니다.`);draw()}
$('demoBtn').onclick=()=>{
 const cell=[...$('board').children].find(e=>e.classList.contains('unit'))||$('board').children[18];
 if(!cell)return;
 if(reduced){$('effectDescription').textContent='움직임 줄이기 ON: 같은 이벤트에서도 애니메이션이 표시되지 않습니다.';return}
 cell.classList.remove('skill-flash');void cell.offsetWidth;cell.classList.add('skill-flash');
 const el=document.createElement('span');el.className='combat-number';el.textContent='−88';cell.appendChild(el);
 const spark=document.createElement('span');spark.className='skill-spark';spark.textContent='✦';cell.appendChild(spark);
 setTimeout(()=>{el.remove();spark.remove();cell.classList.remove('skill-flash')},850);
};
$('continueBtn').onclick=resume;$('easyBtn').onclick=()=>setup('easy');$('hardBtn').onclick=()=>setup('hard');$('levelBtn').onclick=level;$('fightBtn').onclick=fight;$('nextBtn').onclick=advance;$('rerollBtn').onclick=()=>roll(false);$('clearBenchBtn').onclick=()=>{chosen=null;draw()};$('pauseBtn').onclick=()=>{if(s?.phase==='battle'){s.paused=!s.paused;draw()}};$('reduceBtn').onclick=()=>{reduced=!reduced;document.body.classList.toggle('reduce-effects',reduced);saveSettings();draw()};$('quitBtn').onclick=quitToMenu;$('restartBtn').onclick=()=>{if(!s)return;clearInterval(tick);if(s.phase!=='over'){say('새 도전을 시작하면 진행 중 자원이 초기화됩니다.');}setup(s.mode)};window.addEventListener('blur',()=>{if(s?.phase==='battle'){s.paused=true;draw()}});document.addEventListener('keydown',e=>{
  if (!s || s.phase !== 'battle' || e.repeat || e.isComposing) return;
  if (e.code !== 'KeyP' && e.code !== 'Space') return;
  const target = e.target;
  if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName)) return;
  e.preventDefault();
  s.paused = !s.paused;
  draw();
});

// 기본값·손상 저장값 처리: 설정이 잘못되면 효과 끄기 기본값 적용.
try{const opts=JSON.parse(readStore(STORAGE.settings)||'null');reduced=opts?.reduce===true}catch{reduced=false}
document.body.classList.toggle('reduce-effects',reduced);
refreshContinue();
