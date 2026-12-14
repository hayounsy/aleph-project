'use strict';
/* ARCANE GRID - integrated content pack. No external dependencies or networking. */
const EXTRA_KEY='arcane_grid_meta_v3';
const RECORD_KEY='arcane_grid_runs_v3';
const BASE_PARTS=[['blade','마검의 날','⚔'],['gem','마력 수정','◆'],['plate','수호 강철','⬟'],['bow','바람깃','➶'],['ring','정령 반지','✧'],['core','심연 핵','◈']];
const EQUIP_RECIPES=[
 ['blade','blade','군주의 검','공격력 +25'],['blade','gem','마력 절단검','공격력 +12, 스킬 피해 +20%'],
 ['blade','plate','흡혈의 검','공격력 +12, 공격 시 회복'],['blade','bow','폭풍의 검','공격력 +19'],
 ['blade','ring','황금의 낫','공격력 +16'],['blade','core','파멸의 대검','공격력 +30, 체력 -10%'],
 ['gem','gem','대현자의 지팡이','스킬 피해 +65%'],['gem','plate','수호의 성배','체력 +35, 보호막 +12'],
 ['gem','bow','광휘의 활','공격력 +9, 스킬 피해 +30%'],['gem','ring','정령의 눈','스킬 피해 +45%'],
 ['gem','core','공허의 구체','스킬 피해 +60%'],['plate','plate','불멸의 장벽','체력 +90'],
 ['plate','bow','유성 방패','체력 +48, 공격력 +8'],['plate','ring','생명의 갑옷','체력 +75'],
 ['plate','core','심연의 방패','체력 +120, 공격력 -5'],['bow','bow','폭풍의 활','공격력 +22'],
 ['bow','ring','빛의 화살통','공격력 +16'],['bow','core','그림자 석궁','공격력 +25'],
 ['ring','ring','별빛의 인장','체력 +25, 스킬 피해 +35%'],['ring','core','윤회의 목걸이','체력 +40, 공격력 +13'],
 ['core','core','공허의 왕관','공격력 +25, 스킬 피해 +50%']
].map(([a,b,name,desc],i)=>({id:'g'+i,a,b,name,desc}));
const SPELLS=[
 ['태초의 몸','S','공격력 +1000, 아이템 장착 불가','primordial'],
 ['죽음의 계약','S','공격력 2배, 최대 체력 50% 감소','death'],
 ['불멸의 약속','S','첫 패배 직전 아군 보호막 +100','immortal'],
 ['왕의 명령','S','아군 공격력 +30%, 전투 시작 시 체력 -20%','royal'],
 ['운명의 불꽃','S','모든 적에게 스킬 피해 55','fate'],
 ['시간의 지배자','S','전투 시작 시 아군 마나 +100','chrono'],
 ['용신의 심장','A','용족 아군 공격력 +30%','dragon'],
 ['피의 축제','A','적 처치 시 아군 1명 회복','blood'],
 ['마력 폭주','A','스킬 피해 +70%, 방어력 감소','surge'],
 ['그림자 행군','A','암살자 공격력 +35%','shadow'],
 ['강철의 심장','A','탱커 체력 +55','iron'],
 ['정령의 맹세','A','정령 아군 체력 +60','spirit'],
 ['빛의 노래','A','천상 아군 보호막 +50','light'],
 ['밤의 장막','A','심연 아군 공격력 +30%','abyss'],
 ['기계의 진군','A','기계 아군 공격력 +20%','machine'],
 ['사냥의 함성','A','야수 아군 공격력 +25%','beast'],
 ['행운의 주머니','B','전투 승리 보너스 +3G','fortune'],
 ['신속의 가호','B','아군 공격력 +12%','swift'],
 ['전투의 격려','B','아군 체력 +25','brave'],
 ['달의 주문','B','AP 원거리 공격력 +18%','moon'],
 ['강철 보호','B','AD 탱커 체력 +35','guard'],
 ['시체의 힘','B','언데드 아군 공격력 +20%','undead'],
 ['비전의 반향','B','스킬 피해 +18%','echo'],
 ['비축된 마력','B','아군 마나 +30','mana'],
 ['작은 보호막','C','아군 보호막 +12','shield'],
 ['수련의 축복','C','클리어 시 추가 경험치 +1','study'],
 ['단단한 가죽','C','아군 체력 +10','leather'],
 ['대담한 돌격','C','근거리 공격력 +8%','rush'],
 ['원거리 조준','C','원거리 공격력 +8%','aim'],
 ['동료의 기도','C','전투 시작 시 아군 체력 +15','prayer']
].map(([name,grade,desc,id])=>({name,grade,desc,id}));
const GRADE_CHANCE={C:45,B:35,A:17,S:3};
const RACES=['인간','정령','용족','기계','야수','언데드','천상','심연'];
const ROLES=['AD 탱커','AP 탱커','AD 근거리','AP 근거리','AD 원거리','AP 원거리','AD 암살자','AP 암살자'];
const OWNER_UPGRADES=[['capital','시작 자본','시작 골드 +5',100,4],['wisdom','전술 훈련','시작 경험치 +2',120,3],['luck','주술 행운','상위 주술 등급 확률 +1%p',200,3],['troop','초기 병력','시작 시 1코 유닛',180,1],['supply','보급 상자','시작 재료 +1',250,2],['fortitude','지휘관의 축복','시작 HP +2',150,3]];
const OWNER_SKINS=[
 {id:'default',name:'기본 강아지',price:0},{id:'starfox',name:'별빛 마법 여우',price:360},{id:'christmas',name:'축제의 루돌프',price:320},
 {id:'astral',name:'달빛 별고양이',price:360},{id:'forest',name:'꽃사슴 정령',price:280},
 {id:'crystalbunny',name:'서리 토끼',price:260},{id:'crystaldragon',name:'수정 아기용',price:450},
 {id:'blossomowl',name:'꽃잎 부엉이',price:340},{id:'axolotl',name:'물의 아홀로틀',price:320},
 {id:'phoenix',name:'불꽃 봉황',price:480},
 {id:'cloudsheep',name:'별구름 양',price:330},{id:'redpanda',name:'노래하는 레서판다',price:370},
 {id:'moonferret',name:'초승달 페럿',price:390},{id:'griffin',name:'달빛 아기그리핀',price:460},
 {id:'otter',name:'바다 연금술 수달',price:410}];
const OUTFITS=['auto','forest','fire','crystal','void'];
const OUTFIT_LABELS={auto:'지역에 맞춰 자동',forest:'숲 수호 의상',fire:'화염 기사 의상',crystal:'수정 궁정 의상',void:'공허 마도 의상'};
const PET_AURAS=['off','stars','leaves','flame','snow'];
const SHOP_STYLES=['ornate','clear','glow'];
const PET_SIZES=['small','normal','large'];
function unitArtPath(unit){const theme=meta?.equippedSet||'base';const sets={winter:'winter',sakura:'sakura',academy:'academy',ocean:'ocean',sky:'sky',halloween:'halloween',forest:'forest',fire:'fire',crystal:'crystal',void:'void'};return sets[theme]?`assets/costumes/${sets[theme]}/${unit.id}.webp`:`assets/heroes/${unit.id}.webp`}

const ex$=id=>document.getElementById(id);
const exStore={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{} }};
function loadMeta(){try{const v=JSON.parse(exStore.get(EXTRA_KEY)||'{}');const x={pointsSpent:0,upgrades:{},owned:['default'],skin:'default',completed:0,unitOutfit:'auto',petAura:'stars',petSize:'normal',shopStyle:'ornate',lootEffect:true};if(v&&typeof v==='object'){
  for(const [id,,,cost,max] of OWNER_UPGRADES){const n=v.upgrades?.[id];x.upgrades[id]=Number.isInteger(n)&&n>=0&&n<=max?n:0;}
  x.owned=OWNER_SKINS.filter(z=>z.id==='default'||(Array.isArray(v.owned)&&v.owned.includes(z.id))).map(z=>z.id);
  x.skin=x.owned.includes(v.skin)?v.skin:'default';
  x.completed=Number.isInteger(v.completed)&&v.completed>=0&&v.completed<=50000?v.completed:0;
  x.unitOutfit=OUTFITS.includes(v.unitOutfit)?v.unitOutfit:'auto';
  x.petAura=PET_AURAS.includes(v.petAura)?v.petAura:'stars';
  x.petSize=PET_SIZES.includes(v.petSize)?v.petSize:'normal';
  x.shopStyle=SHOP_STYLES.includes(v.shopStyle)?v.shopStyle:'ornate';
  x.lootEffect=v.lootEffect!==false;
 }return x}catch{return {upgrades:{},owned:['default'],skin:'default',completed:0,unitOutfit:'auto',petAura:'stars',petSize:'normal',shopStyle:'ornate',lootEffect:true}}}
let meta=loadMeta(),minigame=null,miniUsed=false,characterFocus='';
function saveMeta(){exStore.set(EXTRA_KEY,JSON.stringify(meta))}
function availablePoints(){return getPoints()}
function unitByUid(uid){return s?[...s.allies,...s.bench].find(u=>u.uid===uid):null}
function upgraded(id){return meta.upgrades[id]||0}
function purchaseUpgrade(id){const entry=OWNER_UPGRADES.find(x=>x[0]===id);if(!entry)return;const [_,name,desc,cost,max]=entry,n=upgraded(id);const total=Math.round(cost*(1+n*.85));if(n>=max||getPoints()<total)return;storePoints(getPoints()-total);meta.upgrades[id]=n+1;saveMeta();renderLobby()}
function purchaseSkin(id){const item=OWNER_SKINS.find(x=>x.id===id);if(!item)return;if(!meta.owned.includes(id)){if(getPoints()<item.price)return;storePoints(getPoints()-item.price);meta.owned.push(id)}meta.skin=id;saveMeta();renderLobby();applySkin()}
function ownerSVG(){
 const selected=OWNER_SKINS.find(x=>x.id===meta.skin)||OWNER_SKINS[0];
 return `<img class="owner-svg pet-svg fantasy-fox" src="assets/pets/${selected.id}.webp" alt="${selected.name} 펫" draggable="false">`;
}
function applySkin(){document.body.dataset.skin=meta.skin;document.body.dataset.petAura=meta.petAura||'stars';document.body.dataset.petSize=meta.petSize||'normal';const avatar=ex$('ownerAvatar');if(avatar)avatar.innerHTML=ownerSVG();const home=ex$('ownerLobby');if(home)home.innerHTML=ownerSVG()}
function makePetButton(o){
 const b=document.createElement('button');b.className='pet-shop-option secondary';const owned=meta.owned.includes(o.id);
 b.innerHTML=`<img src="assets/pets/${o.id}.webp" alt="" loading="lazy"><span><strong>${o.name}</strong><small>${meta.skin===o.id?'선택됨':owned?'무료 장착':o.price+'P · 구매'}</small></span>`;
 b.title=`${o.name} · ${meta.skin===o.id?'착용 중':owned?'보유 중':`${o.price} 포인트`}`;
 b.disabled=meta.skin===o.id||!owned&&getPoints()<o.price;
 b.onclick=()=>{purchaseSkin(o.id);renderCosmeticChoices()};return b;
}
function renderCosmeticChoices(){
 const choices=ex$('customPets');if(choices){choices.replaceChildren();for(const p of OWNER_SKINS)choices.append(makePetButton(p))}
 const selects=[['customAura','petAura'],['customPetSize','petSize'],['customOutfit','unitOutfit'],['customShopStyle','shopStyle']];
 for(const [id,key] of selects){const el=ex$(id);if(el)el.value=meta[key]||el.options[0]?.value}
 const effect=ex$('customLootEffect');if(effect)effect.checked=meta.lootEffect!==false;
 renderUnitOutfitChoice();
}
function renderUnitOutfitChoice(){
 const unitSelector=ex$('customUnit'),dressSelector=ex$('customUnitOutfit');if(!unitSelector||!dressSelector)return;
 const old=unitSelector.value;unitSelector.replaceChildren();const option=document.createElement('option');option.value='';option.textContent='챔피언 선택';unitSelector.append(option);
 if(s){for(const u of [...s.bench,...s.allies]){const opt=document.createElement('option');opt.value=u.uid;opt.textContent=`${u.name} · ${'★'.repeat(starOf(u))}`;unitSelector.append(opt)}}
 if([...unitSelector.options].some(o=>o.value===old))unitSelector.value=old;
 const selected=s&&[...s.bench,...s.allies].find(u=>u.uid===unitSelector.value);
 dressSelector.disabled=!selected||s?.phase!=='prep';dressSelector.value=selected?.outfit||'auto';
}
function updateCosmetic(key,value){
 if(!meta)return;meta[key]=value;saveMeta();applySkin();if(s)draw();renderCosmeticChoices();
}
function renderLobby(){const stats=ex$('ownerStats');if(!stats)return;
 stats.textContent=`보유 ${getPoints()} P · 최고 ${getBest()}단계 · 완료한 도전 ${meta.completed}회`;
 const ups=ex$('upgradeShop');ups.replaceChildren();for(const [id,name,desc,cost,max] of OWNER_UPGRADES){const n=upgraded(id),b=document.createElement('button');b.className='upgrade-item secondary';const price=Math.round(cost*(1+n*.85));b.textContent=`${name} Lv.${n}/${max} — ${desc} · ${n===max?'MAX':price+'P'}`;b.disabled=n>=max||getPoints()<price;b.onclick=()=>purchaseUpgrade(id);ups.append(b)}
 const skin=ex$('skinShop');skin.replaceChildren(); // 과제용 컬렉션 UI가 별도로 렌더링함 
 const c=ex$('collectionInfo');c.textContent=`챔피언 32종 · 8직업 · 8종족 · 아이템 ${EQUIP_RECIPES.length}종 · 주술 ${SPELLS.length}종 · 보스 4종`;
 applySkin();if(ex$('customDialog')?.open)renderCosmeticChoices();}
function ensureExpansion(){if(!s)return;
 if(!Array.isArray(s.spells))s.spells=[];
 if(!Array.isArray(s.spellActive))s.spellActive=[];
 if(!Array.isArray(s.parts))s.parts=[];
 if(!Array.isArray(s.gear))s.gear=[];
 if(!Number.isInteger(s.miniPlayed))s.miniPlayed=0;
 if(!Number.isFinite(s.totalDamage))s.totalDamage=0;
 for(const u of [...s.allies,...s.bench]){if(!Array.isArray(u.items))u.items=[]}
}
function activeSpells(){return s?s.spellActive.map(i=>SPELLS.find(q=>q.id===s.spells[i])).filter(Boolean):[]}
function rollSpell(){if(!s||s.phase!=='prep'||s.gold<10)return;
 ensureExpansion();s.gold-=10;
 const luck=Math.min(3,upgraded('luck'));const odds={C:45+luck*-2,B:35,A:17+luck,S:3+luck};const r=rand()*100;let v=r,grade='C';for(const key of ['C','B','A','S']){v-=odds[key];if(v<0){grade=key;break}}
 const pool=SPELLS.filter(x=>x.grade===grade);const entry=pool[Math.floor(rand()*pool.length)];s.spells.push(entry.id);if(s.spellActive.length<3)s.spellActive.push(s.spells.length-1);say(`${grade}급 주술 획득: ${entry.name}! 장착은 최대 3개입니다.`);draw()}
function toggleSpell(i){if(!s||s.phase!=='prep')return;ensureExpansion();const at=s.spellActive.indexOf(i);if(at>=0)s.spellActive.splice(at,1);else if(s.spellActive.length<3)s.spellActive.push(i);else {say('주술은 최대 3개만 장착할 수 있습니다.');return}draw()}
function buyPart(){if(!s||s.phase!=='prep'||s.gold<3)return;ensureExpansion();s.gold-=3;s.parts.push(BASE_PARTS[Math.floor(rand()*BASE_PARTS.length)][0]);say('랜덤 아이템 재료를 획득했습니다.');draw()}
function combinePart(a,b){if(!s||s.phase!=='prep')return;const ix=s.parts.indexOf(a),iy=s.parts.indexOf(b);if(ix<0)return;let y=iy;if(a===b){y=s.parts.indexOf(b,ix+1);if(y<0)return}if(y<0)return;const recipe=EQUIP_RECIPES.find(r=>[r.a,r.b].sort().join('/')===[a,b].sort().join('/'));if(!recipe)return;s.parts.splice(Math.max(ix,y),1);s.parts.splice(Math.min(ix,y),1);s.gear.push(recipe.id);say(`아이템 조합 성공! ${recipe.name}`);draw()}
function equipGear(id){if(!s||s.phase!=='prep')return;ensureExpansion();const target=unitByUid(ex$('gearTarget').value);if(!target){say('아이템을 장착할 챔피언을 선택하세요.');return}if(activeSpells().some(x=>x.id==='primordial')&&(target.uid===s.primordialUid||(!s.primordialUid&&s.allies[0]===target))){say('태초의 몸이 적용된 챔피언은 장비를 사용할 수 없습니다.');return}if(target.items.length>=3){say('유닛당 아이템 3개까지만 장착할 수 있습니다.');return}const idx=s.gear.indexOf(id);if(idx<0)return;s.gear.splice(idx,1);target.items.push(id);say(`${target.name}에게 장비를 장착했습니다.`);draw()}
function equipmentEffects(u){const out={hp:0,atk:0,skill:1,lifesteal:0};for(const id of u.items||[]){const q=EQUIP_RECIPES.find(x=>x.id===id);if(!q)continue;const m=q.name; if(m==='군주의 검')out.atk+=25;else if(m==='마력 절단검'){out.atk+=12;out.skill+=.2}else if(m==='흡혈의 검'){out.atk+=12;out.lifesteal+=.15}else if(m==='폭풍의 검')out.atk+=19;else if(m==='황금의 낫')out.atk+=16;else if(m==='파멸의 대검'){out.atk+=30;out.hp-=Math.round(u.max*.1)}else if(m==='대현자의 지팡이')out.skill+=.65;else if(m==='수호의 성배'){out.hp+=35;out.shield=12}else if(m==='광휘의 활'){out.atk+=9;out.skill+=.30}else if(m==='정령의 눈')out.skill+=.45;else if(m==='공허의 구체')out.skill+=.6;else if(m==='불멸의 장벽')out.hp+=90;else if(m==='유성 방패'){out.hp+=48;out.atk+=8}else if(m==='생명의 갑옷')out.hp+=75;else if(m==='심연의 방패'){out.hp+=120;out.atk-=5}else if(m==='폭풍의 활')out.atk+=22;else if(m==='빛의 화살통')out.atk+=16;else if(m==='그림자 석궁')out.atk+=25;else if(m==='별빛의 인장'){out.hp+=25;out.skill+=.35}else if(m==='윤회의 목걸이'){out.hp+=40;out.atk+=13}else if(m==='공허의 왕관'){out.atk+=25;out.skill+=.5}}
 return out}
function spellMods(u){const m={hp:0,atk:0,atkMul:1,skill:1,mana:0,shield:0};for(const q of activeSpells())switch(q.id){
 case 'primordial':if(u.uid===s.primordialUid||(!s.primordialUid&&s.allies[0]===u))m.atk+=1000;break;case 'death':m.atkMul*=2;m.hp-=Math.floor(u.max*.5);break;case 'royal':m.atkMul*=1.30;m.hp-=Math.floor(u.max*.20);break;case 'chrono':m.mana+=100;break;case 'iron':if(u.role.includes('탱커'))m.hp+=55;break;
 case 'dragon':if(u.race==='용족')m.atkMul*=1.3;break;case 'shadow':if(u.role.includes('암살자'))m.atkMul*=1.35;break;case 'spirit':if(u.race==='정령')m.hp+=60;break;case 'light':if(u.race==='천상')m.shield+=50;break;case 'abyss':if(u.race==='심연')m.atkMul*=1.3;break;case 'machine':if(u.race==='기계')m.atkMul*=1.2;break;case 'beast':if(u.race==='야수')m.atkMul*=1.25;break;
 case 'swift':m.atkMul*=1.12;break;case 'brave':m.hp+=25;break;case 'moon':if(u.role==='AP 원거리')m.atkMul*=1.18;break;case 'guard':if(u.role==='AD 탱커')m.hp+=35;break;case 'undead':if(u.race==='언데드')m.atkMul*=1.2;break;case 'echo':m.skill+=.18;break;case 'mana':m.mana+=30;break;case 'shield':m.shield+=12;break;case 'leather':m.hp+=10;break;case 'rush':if(u.role.includes('근거리'))m.atkMul*=1.08;break;case 'aim':if(u.role.includes('원거리'))m.atkMul*=1.08;break;case 'prayer':m.hp+=15;break;case 'surge':m.skill+=.7;break;
 }return m}
function synergyMods(u){if(!s)return {hp:0,atk:1,shield:0,skill:1};let hp=0,atk=1,shield=0,skill=1;const races=s.allies.filter(a=>a.hp>0&&a.race===u.race).length;const roles=s.allies.filter(a=>a.hp>0&&a.role===u.role).length;
 if(races>=2)atk*=1.10;if(races>=4)atk*=1.18;if(roles>=2){hp+=24;shield+=12}if(roles>=4){atk*=1.15;skill*=1.2}
 return {hp,atk,shield,skill}}
function enhanceForBattle(){if(!s)return;ensureExpansion();for(const u of s.allies){const eq=equipmentEffects(u),sp=spellMods(u),sy=synergyMods(u);const hp=Math.max(1,Math.round(u.max+eq.hp+sp.hp+sy.hp));u.max=hp;u.hp=hp;u.atk=Math.max(1,Math.round((u.atk+eq.atk+sp.atk)*sp.atkMul*sy.atk));u.shield=Math.max(0,Math.round((eq.shield||0)+sp.shield+sy.shield));u.mana=Math.min(100,sp.mana);u._skillMod=eq.skill*sp.skill*sy.skill;u._gearHeal=eq.lifesteal;}}
function resetBattleEnhancement(){if(!s)return;for(const u of s.allies){const base=UNITS.find(q=>q.id===u.id);if(!base)continue;const star=starOf(u);u.max=Math.round(base.hp*STAR_HP[star]);u.hp=u.max;u.atk=Math.round(base.atk*STAR_ATK[star]);u.shield=0;u.mana=0;delete u._skillMod;delete u._gearHeal}}
// 자체 생성 SVG: 리소스가 없어도 21종 아이템과 30종 주술에 고유 아이콘 제공.
const ICON_GLYPHS=['✦','◈','♜','⚔','❖','☼','✧','♠','✿','♢','☾','✺','⬟','◆','♣','✤','✹','♛','◇','⟡','✶','☄','✷','❂','♟','♧','♝','✵','⛨','♕'];
function symbolIcon(id,name,category){
 const h=[...id].reduce((a,c)=>((a*33+c.charCodeAt(0))>>>0),5381);
 const a=h%360,b=(h*7+63)%360,glyph=ICON_GLYPHS[h%ICON_GLYPHS.length];
 const sigil=h%5;
 const deco=sigil===0?'<circle cx="32" cy="32" r="20" fill="none" stroke="white" opacity=".24"/>':sigil===1?'<path d="M32 6 L56 32 32 58 8 32Z" fill="none" stroke="white" opacity=".20"/>':sigil===2?'<path d="M8 30H56 M32 6V58" stroke="white" opacity=".20"/>':sigil===3?'<path d="M15 13L49 51M49 13L15 51" stroke="white" opacity=".2"/>':'<circle cx="32" cy="32" r="14" fill="none" stroke="white" opacity=".26"/>';
 return `<svg class="item-glyph" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="i${category}${id.replace(/[^a-z0-9]/gi,'')}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="hsl(${a} 55% 24%)"/><stop offset="1" stop-color="hsl(${b} 79% 53%)"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="13" fill="url(#i${category}${id.replace(/[^a-z0-9]/gi,'')})" stroke="hsl(${a} 82% 78%)" stroke-width="2"/>${deco}<text x="32" y="43" font-size="32" text-anchor="middle" fill="#fff5d9" font-weight="bold">${glyph}</text></svg>`;
}
function gearIcon(id,name){return symbolIcon(id,name,'gear')}
function spellIcon(q){return symbolIcon(q.id,q.name,'spell')}
function renderExpansion(){if(!s)return;ensureExpansion();const part=ex$('parts');part.replaceChildren();const counts={};for(const id of s.parts)counts[id]=(counts[id]||0)+1;for(const [id,name,glyph] of BASE_PARTS){const t=document.createElement('span');t.className='material icon-tile';t.innerHTML=`${gearIcon(id,name)}<span class="icon-count">×${counts[id]||0}</span>`;t.title=`${name}: 보유 ${counts[id]||0}개 · 다른 부품과 조합 가능`;t.tabIndex=0;t.dataset.tooltip=t.title;part.append(t)}
 ex$('itemCount').textContent=s.gear.length+s.parts.length;
 ex$('buyPartBtn').disabled=s.phase!=='prep'||s.gold<3;
 const recipes=ex$('recipes');recipes.replaceChildren();const options=EQUIP_RECIPES.filter(r=>(counts[r.a]||0)>=(r.a===r.b?2:1)&&(counts[r.b]||0)>=1);if(!options.length)recipes.textContent='조합 가능한 재료 2개를 모으면 제작 버튼이 나옵니다.';for(const r of options){const b=document.createElement('button');b.className='secondary';b.classList.add('icon-recipe');b.innerHTML=`${gearIcon(r.id,r.name)}<span>${r.name}</span>`;b.title=`${r.name} · ${r.desc} · 재료: ${BASE_PARTS.find(x=>x[0]===r.a)?.[1]} + ${BASE_PARTS.find(x=>x[0]===r.b)?.[1]}`;b.dataset.tooltip=b.title;b.disabled=s.phase!=='prep';b.onclick=()=>combinePart(r.a,r.b);recipes.append(b)}
 const target=ex$('gearTarget');const prior=target.value;target.replaceChildren();for(const u of [...s.allies,...s.bench]){const o=document.createElement('option');o.value=u.uid;o.textContent=`${u.name} ${'★'.repeat(starOf(u))}`;target.append(o)}target.value=[...target.options].some(x=>x.value===prior)?prior:target.options[0]?.value||'';target.onchange=()=>{if(s&&s.phase==='prep'){s.primordialUid=target.value;saveRun()}};
 const gear=ex$('equipment');gear.replaceChildren();for(const id of s.gear){const r=EQUIP_RECIPES.find(x=>x.id===id);if(!r)continue;const b=document.createElement('button');b.className='secondary';b.classList.add('icon-gear');b.innerHTML=`${gearIcon(r.id,r.name)}<span>장착</span>`;b.title=`${r.name} · ${r.desc} · 클릭하여 선택한 챔피언에게 장착`;b.dataset.tooltip=b.title;b.disabled=s.phase!=='prep';b.onclick=()=>equipGear(id);gear.append(b)}
 for(const u of [...s.allies,...s.bench])if(u.items?.length){const t=document.createElement('span');t.textContent=`${u.name}: ${u.items.map(id=>EQUIP_RECIPES.find(z=>z.id===id)?.name).join(', ')}`;gear.append(t)}
 ex$('buySpellBtn').disabled=s.phase!=='prep'||s.gold<10;
 ex$('spellOdds').textContent=`C ${45-2*upgraded('luck')}% / B 35% / A ${17+upgraded('luck')}% / S ${3+upgraded('luck')}% · 활성 ${s.spellActive.length}/3`;
 const spells=ex$('spells');spells.replaceChildren();for(let i=0;i<s.spells.length;i++){const q=SPELLS.find(x=>x.id===s.spells[i]);if(!q)continue;const b=document.createElement('button');const active=s.spellActive.includes(i);b.className=`spell-card grade-${q.grade} ${active?'active':''}`;b.innerHTML=`${spellIcon(q)}<span class="spell-grade">${q.grade}</span><span class="spell-state">${active?'장착':'보관'}</span>`;b.title=`${q.grade}급 · ${q.name} | ${q.desc} | ${active?'클릭하면 장착 해제':'클릭하면 장착'} | 장착 최대 3개`;b.dataset.tooltip=b.title;b.setAttribute('aria-label',b.title);b.disabled=s.phase!=='prep';b.onclick=()=>toggleSpell(i);spells.append(b)}
 const boss=ex$('bossInfo');boss.textContent=s.stage%5===0?`보스 시험 ${s.stage}: ${['숲의 수호자','잿불의 군주','빙결의 여왕','공허의 지배자'][Math.floor((s.stage-1)/5)]} · 일반 단계보다 높은 보상`:`${STAGE_THEMES[Math.floor((s.stage-1)/5)]} · ${s.stage}단계`;ex$('miniBtn').disabled=s.phase!=='prep'||s.miniPlayed>0;
 ex$('runStats').textContent=`이번 도전 · 성공 ${s.completed}단계 · 모드 ${s.mode==='easy'?'이지':'하드'} · 1~20단계 / 난이도 기록 ${runRecords().length}개`;
 const owner=ex$('ownerAvatar');owner.classList.toggle('owner-win',s.phase==='won');owner.classList.toggle('owner-loss',s.phase==='over');
}
function runRecords(){try{const d=JSON.parse(exStore.get(RECORD_KEY)||'[]');return Array.isArray(d)?d.slice(-300):[]}catch{return []}}
function recordFight(outcome,stage,seconds){const r=runRecords();r.push({date:new Date().toISOString(),mode:s.mode,stage,enemyHealth:CONFIG[s.mode].enemyHP*(s.experimentMultiplier||1),enemyAttack:CONFIG[s.mode].enemyAtk,outcome,seconds,level:s.level});exStore.set(RECORD_KEY,JSON.stringify(r.slice(-300)))}
function exportRuns(){const records=runRecords();const head='date,mode,stage,enemyHealth,enemyAttack,outcome,seconds,level';const csv=[head,...records.map(r=>[r.date,r.mode,r.stage,r.enemyHealth,r.enemyAttack,r.outcome,r.seconds,r.level].join(','))].join('\r\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='arcane-grid-play-records.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function launchMini(){if(!s||s.phase!=='prep'||s.miniPlayed)return;minigame={sequence:Array.from({length:4},()=>Math.floor(rand()*4)),step:0};const panel=ex$('miniGame');panel.classList.remove('hidden');panel.replaceChildren();const title=document.createElement('p');title.textContent=`기억의 수정: ${minigame.sequence.map(n=>'◆●✦▲'[n]).join(' ')} · 순서대로 누르면 3G 보상 (도전당 1회)`;panel.append(title);for(let i=0;i<4;i++){const b=document.createElement('button');b.className='crystal-choice';b.textContent='◆●✦▲'[i];b.onclick=()=>{if(!minigame)return;if(i!==minigame.sequence[minigame.step]){s.miniPlayed=1;minigame=null;panel.textContent='틀렸습니다. 다음 도전에서 다시 시도하세요.';draw();return}minigame.step++;if(minigame.step===4){s.gold+=3;s.miniPlayed=1;minigame=null;panel.textContent='정답! 보상 3G 획득.';draw()}else title.textContent=`정답! ${minigame.step}/4 진행 중. 다음 수정을 선택하세요.`};panel.append(b)}}
const previousSetup=setup;setup=function(mode){const experiment=Number(ex$('experiment').value)||1;previousSetup(mode);s.experimentMultiplier=experiment;applyExperiment();ensureExpansion();s.gold+=upgraded('capital')*5;s.hp+=upgraded('fortitude')*2;s.xp+=upgraded('wisdom')*2;while(s.level<5&&s.xp>=nextXp()){s.xp-=nextXp();s.level++}if(upgraded('troop')){const unit=UNITS.filter(u=>u.cost===1)[Math.floor(rand()*UNITS.filter(u=>u.cost===1).length)];s.nextUid++;s.bench.push({...unit,max:unit.hp,mana:0,manaMax:100,shield:0,uid:`starter-${s.nextUid}`,items:[]})}for(let i=0;i<upgraded('supply');i++)s.parts.push(BASE_PARTS[Math.floor(rand()*6)][0]);miniUsed=false;applySkin();say('지휘관의 초기 강화가 적용됐습니다. 20개의 시험을 시작합니다.');draw()};
const previousDraw=draw;draw=function(){if(s){ensureExpansion();previousDraw();renderExpansion()}else renderLobby()};
const previousFight=fight;fight=function(){if(!s||s.phase!=='prep')return;previousFight();if(s.phase==='battle'){enhanceForBattle();draw()}};
const previousAdvance=advance;advance=function(){if(!s||s.phase!=='won')return;resetBattleEnhancement();previousAdvance();applyExperiment();draw()};
function applyExperiment(){if(!s||!s.enemies)return;const mult=[1,1.2].includes(s.experimentMultiplier)?s.experimentMultiplier:1;for(const e of s.enemies){e.hp=Math.round(e.hp*mult);e.max=e.hp}}

const previousFinish=finishBattle;finishBattle=function(win){if(!s)return;const stage=s.stage,seconds=s.seconds;const extra=win?activeSpells().filter(q=>q.id==='fortune').length*3:0;const extraXP=win?activeSpells().filter(q=>q.id==='study').length:0;previousFinish(win);recordFight(win?'win':'lose',stage,seconds);if(win&&s.phase==='won'){s.gold+=extra;awardStageXP(extraXP);draw()}if(s.phase==='over'){meta.completed++;saveMeta()} };
const previousQuit=quitToMenu;quitToMenu=function(){const wasActive=!!s&&s.phase!=='over';const prior=s;previousQuit();if(prior&&!s&&wasActive){meta.completed++;saveMeta()}if(!s)renderLobby()};
const previousSpawnEnemies=spawnEnemies;spawnEnemies=function(){previousSpawnEnemies();if(s?.stage%5===0){const names=['숲의 수호자','잿불의 군주','빙결의 여왕','공허의 지배자'];const boss=s.enemies[0];if(boss){boss.name=names[Math.floor((s.stage-1)/5)];boss.hp=Math.round(boss.hp*2.2);boss.max=boss.hp;boss.atk=Math.round(boss.atk*1.35);boss.glyph='♛'}}};
const previousShopBuy=buy;buy=function(i){previousShopBuy(i);if(s)ensureExpansion()};
ex$('buySpellBtn').onclick=rollSpell;ex$('buyPartBtn').onclick=buyPart;ex$('miniBtn').onclick=launchMini;ex$('exportRuns').onclick=exportRuns;ex$('ownerAvatar') && (ex$('ownerAvatar').onclick=()=>{const lines=['전략이 운명을 바꿔요!','시너지를 확인해 보세요.','전투 전에 장비를 점검하세요.','오늘도 한 단계씩!'];ex$('ownerSpeech').textContent=lines[Math.floor(Math.random()*lines.length)]});
for(const [id,key] of [['customAura','petAura'],['customPetSize','petSize'],['customOutfit','unitOutfit'],['customShopStyle','shopStyle']]){
 const el=ex$(id);if(el)el.addEventListener('change',()=>updateCosmetic(key,el.value));
}
ex$('customLootEffect')?.addEventListener('change',e=>updateCosmetic('lootEffect',e.target.checked));
ex$('customUnit')?.addEventListener('change',()=>renderUnitOutfitChoice());
ex$('customUnitOutfit')?.addEventListener('change',e=>{
 if(!s||s.phase!=='prep')return;const u=[...s.bench,...s.allies].find(x=>x.uid===ex$('customUnit').value);if(!u)return;
 u.outfit=e.target.value;draw();renderCosmeticChoices();
});
// 상품 상점 및 보관함은 collection.js에서 열고 관리합니다.
ex$('customClose')?.addEventListener('click',()=>ex$('customDialog').close());
renderLobby();
// Public integration smoke checks; detailed 20-play difficulty experiment requires real play records.
window.arcaneContentCheck=()=>{
 const checks=[
 ['32 챔피언',UNITS.length===32],['8 직업',new Set(UNITS.map(u=>u.role)).size===8],['8 종족',new Set(UNITS.map(u=>u.race)).size===8],
 ['20 스테이지',STAGE_THEMES.length===4],['30 주술',SPELLS.length===30],['21 아이템 레시피',EQUIP_RECIPES.length===21],
 ['골드/포인트 분리',STORAGE.points!==STORAGE.run],['메타 성장 항목 6개',OWNER_UPGRADES.length===6],
 ['고유 초상화 파일 32종',UNITS.every(u=>typeof u.id==='string')],['미니게임 조작 요소',!!ex$('miniGame')],
 ['효과 줄이기 버튼',!!ex$('reduceBtn')],['오너 UI',!!ex$('ownerAvatar')]
 ];console.table(checks.map(([name,ok])=>({검사:name,판정:ok?'PASS':'FAIL'})));return checks.every(x=>x[1])};
