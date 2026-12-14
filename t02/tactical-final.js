'use strict';
/* Overlay visual system: race hue always identifies race; stronger cost means more saturated.
   These visual changes do not affect game combat, probability or state transitions. */
const TACTIC_RACE_HUES=Object.freeze({'인간':43,'정령':162,'용족':12,'기계':208,'야수':90,'언데드':272,'천상':195,'심연':314});
const TACTIC_RACE_LABELS=Object.freeze({'인간':'인간 · 왕국','정령':'정령 · 자연','용족':'용족 · 화염','기계':'기계 · 강철','야수':'야수 · 야생','언데드':'언데드 · 망령','천상':'천상 · 신성','심연':'심연 · 공허'});
function raceColor(race){return Object.hasOwn(TACTIC_RACE_HUES,race)?`hsl(${TACTIC_RACE_HUES[race]} 82% 58%)`:'hsl(225 42% 68%)'}
function applyRaceCost(el,race,cost){
 const hue=TACTIC_RACE_HUES[race]??225;
 const c=Math.max(1,Math.min(5,Number(cost)||3));
 el.dataset.race=race||'미상';el.dataset.cost=String(c);
 el.style.setProperty('--race-h',String(hue));
 el.style.setProperty('--cost-sat',`${[0,39,51,65,81,96][c]}%`);
 el.style.setProperty('--cost-bright',`${[0,62,57,52,51,48][c]}%`);
 el.title=(el.dataset.tooltip||'')+`\n종족 색상: ${race||'미상'} · 희귀도: ${c}코스트`;
}
const _arcaneVisualDraw=draw;
draw=function(){
 _arcaneVisualDraw();if(!s)return;
 $('shop').querySelectorAll('.stage-shop-card').forEach((card,i)=>{
  const u=offer[i];if(u){applyRaceCost(card,u.race,u.cost);card.classList.add('tactical-card');
   const badge=document.createElement('span');badge.className='tactical-race-badge';badge.textContent=u.race;
   card.append(badge);
   const cost=document.createElement('span');cost.className='tactical-cost-pip';cost.textContent=`${u.cost}코`;card.append(cost);
  }
 });
 [...$('bench').querySelectorAll('button')].forEach((el,i)=>{const u=s.bench[i];if(u)applyRaceCost(el,u.race,UNITS.find(x=>x.id===u.id)?.cost||1)});
 $('board').querySelectorAll('.cell').forEach(el=>{
  const pos=Number(el.dataset.pos);
  const unit=s.allies.find(x=>(s.phase==='battle'?effectivePos(x):x.pos)===pos&&x.hp>0)||s.enemies.find(x=>(s.phase==='battle'?effectivePos(x):x.pos)===pos&&x.hp>0);
  if(!unit)return;
  const base=UNITS.find(x=>x.id===unit.id),cost=base?.cost||Math.min(5,Math.max(1,Math.floor(s.stage/5)+1));
  applyRaceCost(el,unit.race,cost);
  if(s.enemies.includes(unit))el.setAttribute('aria-label',unitTooltip(unit));
 });
 const guide=$('raceGuideContent');
 if(guide&&!guide.dataset.finished){
  guide.dataset.finished='1';guide.classList.add('tactical-race-chart');
  guide.replaceChildren();
  for(const [a,b] of Object.entries(RACE_COUNTER)){
   const row=document.createElement('div');row.className='race-chart-row';row.innerHTML=`<span class="race-dot" style="--race-h:${TACTIC_RACE_HUES[a]}"></span><strong>${a}</strong><span class="match-arrow">→ 우위 +15% →</span><span class="race-dot" style="--race-h:${TACTIC_RACE_HUES[b]}"></span><strong>${b}</strong>`;
   guide.append(row);
  }
 }
 if(!$('raceCostLegend')){
  const el=document.createElement('div');el.id='raceCostLegend';el.className='race-cost-legend';
  const line=document.createElement('div');line.className='race-cost-swatches';
  for(const race of Object.keys(TACTIC_RACE_HUES)){
   const part=document.createElement('span');part.innerHTML=`<i style="--race-h:${TACTIC_RACE_HUES[race]}"></i>${race}`;line.append(part);
  }
  const cost=document.createElement('div');cost.className='cost-scale';cost.innerHTML='<strong>코스트 밝기/채도</strong> '+[1,2,3,4,5].map(n=>`<span class="cost-level cost-${n}">${n}코</span>`).join('');
  el.append(line,cost);($('raceGuide')||$('shopOdds'))?.insertAdjacentElement('afterend',el);
 }
};
window.arcaneFinalUI=Object.freeze({raceHues:TACTIC_RACE_HUES,costRule:'same race hue, stronger color saturation for higher cost',
 check(){return {allRaces:Object.keys(TACTIC_RACE_HUES).length===8,heroes:UNITS.length===32,cardCount:$('shop')?.querySelectorAll('.tactical-card').length||0,tooltips:$('board')?.querySelectorAll('.cell[data-tooltip]').length||0}}});
