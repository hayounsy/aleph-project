'use strict';
/* ARCANE GRID combat rules, 2026-12-14. Combat position (bpos) never changes deployment pos.
   This preserves save-game format, manual placement and the next-stage layout. */
const TACTIC_RANGES=Object.freeze({cols:6,rows:5});
const effectivePos=u=>Number.isInteger(u?.bpos)&&u.bpos>=0&&u.bpos<30?u.bpos:u.pos;
function tacticalHexDistance(a,b){
 const ar=Math.floor(a/6), br=Math.floor(b/6),ac=a%6,bc=b%6;
 const aq=ac-Math.floor((ar-(ar&1))/2),bq=bc-Math.floor((br-(br&1))/2);
 return Math.max(Math.abs(aq-bq),Math.abs(ar-br),Math.abs(aq+ar-bq-br));
}
function tacticalFrontRank(target,attackerIsAlly){
 return attackerIsAlly? -Math.floor(effectivePos(target)/6):Math.floor(effectivePos(target)/6);
}
function tacticalTarget(actor,candidates,isAlly){
 const live=candidates.filter(x=>x.hp>0);
 if(!live.length)return null;
 const dist=t=>tacticalHexDistance(effectivePos(actor),effectivePos(t));
 const front=(a,b)=>tacticalFrontRank(a,isAlly)-tacticalFrontRank(b,isAlly);
 const sorted=live.sort((a,b)=>front(a,b)||dist(a)-dist(b)||a.hp-b.hp);
 const inRange=sorted.filter(t=>dist(t)<=Math.max(1,actor.range||1));
 return {target:inRange[0]||sorted[0],canHit:inRange.length>0};
}
function tacticalApproach(actor,target){
 const occupied=new Set([...s.allies,...s.enemies].filter(u=>u.hp>0&&u!==actor).map(effectivePos));
 const start=effectivePos(actor),before=tacticalHexDistance(start,effectivePos(target));
 const options=[];
 for(let p=0;p<30;p++){
  if(occupied.has(p)||tacticalHexDistance(start,p)!==1)continue;
  const dst=tacticalHexDistance(p,effectivePos(target));
  if(dst<before)options.push({p,dist:dst});
 }
 options.sort((a,b)=>a.dist-b.dist||a.p-b.p);
 if(options.length){actor.bpos=options[0].p;return true}
 return false;
}
function tacticalEnemyAppearance(e){
 if(!e?.race)return 'assets/units/enemy-0.png';
 const names={'인간':'human','정령':'spirit','용족':'dragon','기계':'machine','야수':'beast','언데드':'undead','천상':'celestial','심연':'abyss'};
 return `assets/enemies/${names[e.race]||'beast'}.webp`;
}
// Front row and race attributes come from the original enemy spawner. Enrich safely.
const _arcaneOriginalSpawn=spawnEnemies;
spawnEnemies=function(){
 _arcaneOriginalSpawn();
 if(!s)return;
 const enemyNames={'인간':'왕국 근위병','정령':'숲의 정령술사','용족':'홍염의 비룡','기계':'황동 파수꾼','야수':'야수 사냥꾼','언데드':'망령 검객','천상':'빛의 심판관','심연':'공허의 암살자'};
 for(let i=0;i<s.enemies.length;i++){
  const e=s.enemies[i];const boss=s.stage%5===0;
  e.name=boss?`보스 · ${enemyNames[e.race]||'심연의 수호자'}`:(enemyNames[e.race]||'수호자');
  e.role=(e.range||1)>1?'원거리 공격':'전열 전사';
  e.skillId='enemy';e.manaMax=100;
  const st=s.stage;
  const newHp=Math.round((77+11*st+.42*st*st)*CONFIG[s.mode].enemyHP*(boss?1.48:1));
  const newAtk=Math.round((9+2.25*st+.052*st*st)*CONFIG[s.mode].enemyAtk*(boss?1.27:1));
  e.max=newHp;e.hp=newHp;e.atk=newAtk;
  e.shield=boss?Math.round(12+st*2):Math.round(Math.max(0,st-4)*1.2);
 }
};
const _arcaneOriginalFight=fight;
fight=function(){
 if(s&&s.phase==='prep')for(const u of [...s.allies,...s.enemies])u.bpos=u.pos;
 _arcaneOriginalFight();
};
// Use strict hex-distance targeting (including enemy attacks) and physical movement.
attackTick=function(){
 if(!s||s.phase!=='battle'||s.paused)return;
 s.seconds++;s.battleTick++;
 const events=[],logs=[],living=units=>units.filter(u=>u.hp>0);
 for(const u of [...s.allies,...s.enemies])if(!Number.isInteger(u.bpos))u.bpos=u.pos;
 const races={};living(s.allies).forEach(a=>races[a.race]=(races[a.race]||0)+1);
 let cur=null;
 const damage=(target,raw,skill=false)=>{
  if(!target||target.hp<=0)return;
  const mult=typeof raceMultiplier==='function'?raceMultiplier(cur?.race,target.race):1;
  let incoming=Math.max(1,Math.round(raw*mult*(skill?(cur?._skillMod||1):1)));
  const absorbed=Math.min(Math.max(0,target.shield||0),incoming);
  target.shield=Math.max(0,(target.shield||0)-absorbed);
  incoming-=absorbed;
  const before=target.hp;target.hp=Math.max(0,target.hp-incoming);
  const dealt=before-target.hp;
  events.push({pos:effectivePos(target),damage:dealt,skill,source:effectivePos(cur),kind:cur.skillId||cur.id||'enemy',range:cur.range||1,advantage:mult>1.01,deflected:mult<.99,enemy:s.enemies.includes(cur)});
  if(dealt>0&&cur._gearHeal&&s.allies.includes(cur))cur.hp=Math.min(cur.max,cur.hp+Math.round(dealt*cur._gearHeal));
  if(target.hp===0&&s.enemies.includes(target)){
   const amount=Math.min(3,1+Math.floor(s.stage/8));s.gold+=amount;
   if(typeof arcaneGoldBurst==='function')arcaneGoldBurst(effectivePos(target),amount);
  }
 };
 const healing=(target,n)=>{if(!target||target.hp<=0)return;const prior=target.hp;target.hp=Math.min(target.max,target.hp+Math.round(n));if(prior!==target.hp)events.push({pos:effectivePos(target),damage:target.hp-prior,heal:true,skill:true,source:effectivePos(cur)})};
 const attackSide=(friendly)=>{
  const actors=friendly?s.allies:s.enemies;
  const enemySide=friendly?s.enemies:s.allies;
  for(const u of living(actors)){
   const others=living(enemySide);if(!others.length)break;
   cur=u;
   const picked=tacticalTarget(u,others,friendly);
   if(!picked)break;
   if(!picked.canHit){
    const moved=tacticalApproach(u,picked.target);
    if(moved&&logs.length<1)logs.push(`${u.name}: 전진하여 사거리 안으로 접근`);
    continue; // Never attack outside actual range.
   }
   const target=picked.target,atk=Math.round(u.atk*(friendly&&(races[u.race]||0)>=2?1.1:1));
   if(u.mana>=100){
    u.mana=0;
    if(friendly){
     const skill=u.skillId||u.id;logs.push(`${u.name}: ${SKILLS[skill]?.[0]||'고유 스킬'}!`);
     if(skill==='oak')for(const a of living(s.allies)){a.shield=(a.shield||0)+Math.round(26*STAR_SKILL[starOf(u)]);events.push({pos:effectivePos(a),skill:true,source:effectivePos(u)})}
     else if(skill==='mist'){const allies=living(s.allies);const a=allies.reduce((a,b)=>a.hp/a.max<b.hp/b.max?a:b);healing(a,42*STAR_SKILL[starOf(u)])}
     else if(skill==='ember'||skill==='sage'){
      // An area spell extends only one hex beyond normal range; no map-wide damage.
      const reach=Math.max(1,u.range||1)+1;
      for(const e of living(enemySide).filter(e=>tacticalHexDistance(effectivePos(u),effectivePos(e))<=reach))damage(e,atk*(skill==='sage'?1.55:1.25),true);
     }
     else if(skill==='shade'){damage(target,atk*(target.hp/target.max<.5?3:2),true)}
     else if(skill==='wisp'){damage(target,atk*1.8,true);healing(u,24*STAR_SKILL[starOf(u)])}
     else damage(target,atk*(skill==='hunter'?2.1:2),true);
    }else{
     logs.push(`${u.name}: 전투 스킬 발동`);damage(target,atk*1.55,true);
    }
   }else{
    damage(target,atk,false);
    u.mana=Math.min(100,(u.mana||0)+35);
   }
  }
 };
 attackSide(true);attackSide(false);
 const win=s.enemies.every(e=>e.hp<=0),lose=s.allies.every(a=>a.hp<=0)||s.seconds>=90;
 if(logs.length)say(logs.slice(-2).join(' · '));
 if(win||lose){finishBattle(win);return}
 draw();combatFX(events);
};
// A stable diagnostic the user doesn't need to run separately.
window.arcaneCombatRules=Object.freeze({distance:tacticalHexDistance,closest:tacticalTarget,approach:tacticalApproach,enemyAppearance:tacticalEnemyAppearance,
 selfTest(){const fakeA={pos:25,range:1,hp:60},near={pos:7,hp:50},front={pos:11,hp:50},back={pos:2,hp:50};return {front:tacticalTarget({pos:13,range:5,hp:60},[back,front],true).target===front,range:tacticalTarget(fakeA,[near],true).canHit===false,close:tacticalHexDistance(13,7)<=2}}});
