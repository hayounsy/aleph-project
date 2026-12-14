 'use strict';
/* T02 offline-only cosmetics. No auth, no server, no external dependencies. */
(function(){
 const $=id=>document.getElementById(id);
 const PET_ACCESSORIES=[
  {id:'none',name:'장식 없음',price:0,icon:'',detail:'기본 모습 유지'},
  {id:'ribbon',name:'리본',price:65,icon:'🎀',detail:'귀여운 펫 장식'},
  {id:'hat',name:'마법 모자',price:90,icon:'✦',detail:'별빛 마법 장식'},
  {id:'scarf',name:'겨울 목도리',price:80,icon:'❄',detail:'따뜻한 겨울 장식'},
  {id:'flower',name:'꽃 화관',price:85,icon:'✿',detail:'꽃의 정령 장식'},
  {id:'crown',name:'왕관',price:125,icon:'♛',detail:'황금 왕관 장식'},
  {id:'halo',name:'천공 광륜',price:135,icon:'✧',detail:'천상의 빛 장식'}
 ];
 const PET_OUTFITS=[
  {id:'none',name:'기본 의상',price:0,icon:'◇',detail:'기본 외형'},
  {id:'starlight',name:'별빛 마법 망토',price:120,icon:'✦',detail:'보랏빛 별무늬 망토'},
  {id:'royal',name:'황금 왕실 망토',price:130,icon:'♛',detail:'금실을 수놓은 왕실 의상'},
  {id:'winter',name:'겨울 망토',price:95,icon:'❄',detail:'포근한 눈꽃 장식'},
  {id:'sakura',name:'꽃무늬 옷',price:110,icon:'✿',detail:'벚꽃 분홍빛 장식'},
  {id:'forest',name:'숲의 정령복',price:100,icon:'❀',detail:'잎사귀와 에메랄드 무늬'},
  {id:'shadow',name:'달그림자 로브',price:125,icon:'☾',detail:'검은 달빛 마도 로브'},
  {id:'ocean',name:'바다의 축복',price:125,icon:'≈',detail:'청록빛 바다 진주 망토'}
 ];
 const PET_WINGS=[
  {id:'none',name:'날개 없음',price:0,icon:'◇',detail:'기본 모습'},
  {id:'angel',name:'천상의 날개',price:150,icon:'✧',detail:'반짝이는 하얀 깃털 날개'},
  {id:'fairy',name:'요정의 날개',price:130,icon:'✿',detail:'라벤더빛 반투명 날개'},
  {id:'ember',name:'불꽃 날개',price:160,icon:'♨',detail:'황금빛 불꽃 에너지'},
  {id:'crystal',name:'수정 날개',price:175,icon:'❖',detail:'푸른 크리스털 날개'},
  {id:'leaf',name:'숲의 날개',price:125,icon:'❧',detail:'자연의 기운을 품은 날개'}
 ];
 const DYES=[
  {id:'natural',name:'기본 색상',price:0,hex:'#d9deea',filter:'none'},
  {id:'rose',name:'벚꽃 핑크 염색약',price:70,hex:'#f99ac4',filter:'sepia(.26) saturate(1.45) hue-rotate(280deg)'},
  {id:'sky',name:'하늘빛 염색약',price:70,hex:'#85d5fa',filter:'sepia(.24) saturate(1.38) hue-rotate(160deg)'},
  {id:'mint',name:'민트 염색약',price:70,hex:'#8de5c0',filter:'sepia(.21) saturate(1.28) hue-rotate(75deg)'},
  {id:'lavender',name:'라벤더 염색약',price:75,hex:'#bba5f6',filter:'sepia(.13) saturate(1.6) hue-rotate(215deg)'},
  {id:'gold',name:'황금빛 염색약',price:95,hex:'#efc476',filter:'sepia(.52) saturate(1.3)'},
  {id:'obsidian',name:'흑요석 염색약',price:95,hex:'#646d87',filter:'grayscale(.5) brightness(.74) contrast(1.14)'},
  {id:'ember',name:'잿불 염색약',price:95,hex:'#f38c71',filter:'sepia(.4) saturate(1.6) hue-rotate(315deg)'}
 ];
 const ARENA_CATALOG=[
  {id:'auto',name:'기본 지역 전장',price:0,detail:'단계별 원래 배경 유지'},
  {id:'snow',name:'눈 내리는 전장',price:150,detail:'20개 지역 배경 위에 눈 효과'},
  {id:'sakura',name:'벚꽃 날리는 전장',price:150,detail:'단계별 배경 위에 벚꽃'},
  {id:'arcane',name:'별빛 마법진 전장',price:160,detail:'별빛·마력 파티클'},
  {id:'ocean',name:'심해 거품 전장',price:150,detail:'물방울·바다광 효과'},
  {id:'sky',name:'천공 빛 전장',price:160,detail:'황금색 천공 파티클'},
  {id:'halloween',name:'할로윈 전장',price:160,detail:'보랏빛·불꽃 파티클'}
 ];
 const SET_CATALOG=[
  {id:'base',name:'기본 기물 세트',price:0,theme:'auto',arena:'auto',petSkin:'none',shopStyle:'ornate',detail:'전 단계에서 32종 고유 기본 의상 유지 · 전장 배경만 단계별 변경'},
  {id:'winter',name:'크리스마스 세트',price:520,theme:'winter',arena:'snow',petSkin:'scarf',shopStyle:'winter',detail:'32종 겨울 기물 · 눈 · 겨울 상점'},
  {id:'sakura',name:'벚꽃 정원 세트',price:490,theme:'sakura',arena:'sakura',petSkin:'flower',shopStyle:'sakura',detail:'32종 벚꽃 기물 · 꽃잎 · 봄 상점'},
  {id:'academy',name:'마법학원 세트',price:490,theme:'academy',arena:'arcane',petSkin:'hat',shopStyle:'academy',detail:'32종 마법학원 기물 · 별빛 · 마법 상점'},
  {id:'ocean',name:'심해 유적 세트',price:490,theme:'ocean',arena:'ocean',petSkin:'halo',shopStyle:'ocean',detail:'32종 심해 기물 · 물방울 · 심해 상점'},
  {id:'sky',name:'천공 신전 세트',price:590,theme:'sky',arena:'sky',petSkin:'crown',shopStyle:'sky',detail:'32종 천공 기물 · 금빛 입자 · 천공 상점'},
  {id:'halloween',name:'할로윈 세트',price:520,theme:'halloween',arena:'halloween',petSkin:'hat',shopStyle:'halloween',detail:'32종 어둠 기물 · 불꽃 · 할로윈 상점'},
  {id:'forest',name:'숲의 수호자 세트',price:280,theme:'forest',arena:'sakura',petSkin:'flower',shopStyle:'forest',detail:'32종 숲 기물 · 자연의 정원'},
  {id:'fire',name:'잿불 기사 세트',price:320,theme:'fire',arena:'halloween',petSkin:'crown',shopStyle:'fire',detail:'32종 화염 기물 · 화염 효과'},
  {id:'crystal',name:'수정 왕국 세트',price:320,theme:'crystal',arena:'snow',petSkin:'halo',shopStyle:'crystal',detail:'32종 수정 기물 · 얼음 파티클'},
  {id:'void',name:'공허 군단 세트',price:360,theme:'void',arena:'arcane',petSkin:'hat',shopStyle:'void',detail:'32종 공허 기물 · 마력 파티클'}
 ];
 const categoryLabels=[['pet','펫'],['accessory','펫 스킨·염색'],['arena','전장'],['unit','캐릭터 스킨'],['set','세트']];
 const SAVED_META=(()=>{try{const d=JSON.parse(localStorage.getItem(EXTRA_KEY)||'{}');return d&&typeof d==='object'&&!Array.isArray(d)?d:{}}catch{return {}}})();
 function safeOwned(value,valid,defaults){return [...new Set([...defaults,...(Array.isArray(value)?value:[]).filter(x=>valid.includes(x))])];}
 meta.ownedSets=safeOwned(SAVED_META.ownedSets,SET_CATALOG.map(x=>x.id),['base']);
 meta.ownedArenas=safeOwned(SAVED_META.ownedArenas,ARENA_CATALOG.map(x=>x.id),['auto']);
 meta.ownedAccessories=safeOwned(SAVED_META.ownedAccessories,PET_ACCESSORIES.map(x=>x.id),['none']);
 meta.ownedDyes=safeOwned(SAVED_META.ownedDyes,DYES.map(x=>x.id),['natural']);
 meta.ownedOutfits=safeOwned(SAVED_META.ownedOutfits,PET_OUTFITS.map(x=>x.id),['none']);
 meta.ownedWings=safeOwned(SAVED_META.ownedWings,PET_WINGS.map(x=>x.id),['none']);
 meta.equippedSet=meta.ownedSets.includes(SAVED_META.equippedSet)?SAVED_META.equippedSet:'base';
 meta.equippedArena=meta.ownedArenas.includes(SAVED_META.equippedArena)?SAVED_META.equippedArena:'auto';
 meta.petAccessory=meta.ownedAccessories.includes(SAVED_META.petAccessory)?SAVED_META.petAccessory:'none';
 meta.petDye=meta.ownedDyes.includes(SAVED_META.petDye)?SAVED_META.petDye:'natural';
 meta.petOutfit=meta.ownedOutfits.includes(SAVED_META.petOutfit)?SAVED_META.petOutfit:'none';
 meta.petWing=meta.ownedWings.includes(SAVED_META.petWing)?SAVED_META.petWing:'none';
 meta.petXp={};for(const pet of OWNER_SKINS){const xp=SAVED_META.petXp?.[pet.id];meta.petXp[pet.id]=Number.isInteger(xp)&&xp>=0&&xp<=1000000?xp:0}
 meta.lootEffect=SAVED_META.lootEffect!==false;
 saveMeta();
 let view='shop',category='pet';
 let previewSelection=null,previewStage=1;
 const setOf=()=>SET_CATALOG.find(x=>x.id===meta.equippedSet)||SET_CATALOG[0];
 const petSrc=id=>id==='default'?'assets/pets/basic-premium.webp':`assets/pets/${id}.webp`;
 function petProgress(id){let xp=meta.petXp[id]||0,level=1,need=3;while(xp>=need&&level<100){xp-=need;level++;need=3+(level-1)*2}return {level,xp,need,all:meta.petXp[id]||0}}
 const previousOwnerSVG=ownerSVG;
 ownerSVG=function(){const pet=OWNER_SKINS.find(p=>p.id===meta.skin)||OWNER_SKINS[0];const d=DYES.find(x=>x.id===meta.petDye)||DYES[0],set=setOf();
  const accessory=PET_ACCESSORIES.find(a=>a.id===(set.id==='base'?meta.petAccessory:set.petSkin))||PET_ACCESSORIES[0];
  const outfit=set.id==='base'?meta.petOutfit:'none';const wing=set.id==='base'?meta.petWing:'none';
  return `<span class="pet-character" data-outfit="${outfit}" data-wing="${wing}"><span class="pet-wings" aria-hidden="true"></span><img src="${petSrc(pet.id)}" alt="${pet.name}" draggable="false" style="filter:${d.filter}"><span class="pet-cape" aria-hidden="true"></span><span class="pet-decoration" aria-hidden="true">${accessory.icon||''}</span></span>`;};
 // Apply a chosen full-roster bundle, never different cosmetics to individual heroes.
 // Stage backgrounds change with progress, but character clothes are controlled ONLY by the equipped full set.
 // 'base' always uses the original unique hero illustration regardless of stage or region.
 unitArtPath=function(unit){const theme=setOf().theme;
  if(!unit || typeof unit.id!=='string')return 'assets/units/oak.png';
  return theme==='auto'?`assets/heroes/${unit.id}.webp`:`assets/costumes/${theme}/${unit.id}.webp`;};
 const oldApplySkin=applySkin;
 applySkin=function(){oldApplySkin();document.body.dataset.petDye=meta.petDye;document.body.dataset.set=meta.equippedSet;};
 const oldDraw=draw;
 draw=function(){oldDraw();if(s){const set=setOf(),theme=meta.equippedArena==='auto'?set.arena:meta.equippedArena;const arena=$('arena'),shop=$('shop');if(arena)arena.dataset.arenaTheme=theme;
  if(shop)shop.dataset.shopTheme=set.shopStyle;}};
 const oldLobby=renderLobby;
 renderLobby=function(){oldLobby();updateLobbyPet();if($('growthDialog')?.open)renderGrowth();if($('customDialog')?.open)renderCollection();};
 function updateLobbyPet(){const pet=OWNER_SKINS.find(x=>x.id===meta.skin)||OWNER_SKINS[0],p=petProgress(pet.id);if($('petLobbyName'))$('petLobbyName').textContent=pet.name;if($('petLobbyLevel'))$('petLobbyLevel').textContent=`Lv.${p.level} · 경험치 ${p.all}`;}
 function selectPet(id){if(!meta.owned.includes(id))return;meta.skin=id;saveMeta();applySkin();updateLobbyPet();renderCollection();renderGrowth();}
 function petCycle(delta){const pets=OWNER_SKINS.filter(p=>meta.owned.includes(p.id)),i=pets.findIndex(x=>x.id===meta.skin);const p=pets[((i<0?0:i)+delta+pets.length)%pets.length];if(p)selectPet(p.id)}
 const oldFinish=finishBattle;
 finishBattle=function(win){const eligible=!!s&&win&&s.phase==='battle'&&s.petAwardedStage!==s.stage;
  if(eligible)s.petAwardedStage=s.stage;
  oldFinish(win);
  if(eligible){const petId=s?.runPetId||meta.skin;meta.petXp[petId]=(meta.petXp[petId]||0)+1;saveMeta();if(s?.phase==='won')saveRun();updateLobbyPet();}
 };
 function currentOwned(cat,item){switch(cat){case 'pet':return meta.owned.includes(item.id);case 'accessory':return meta.ownedAccessories.includes(item.id);case 'dye':return meta.ownedDyes.includes(item.id);case 'outfit':return meta.ownedOutfits.includes(item.id);case 'wing':return meta.ownedWings.includes(item.id);case 'arena':return meta.ownedArenas.includes(item.id);case 'set':return meta.ownedSets.includes(item.id);case 'unit':return meta.ownedSets.includes(item.id);}return false;}
 function buy(cat,item){if(currentOwned(cat,item)||getPoints()<item.price)return false;const k={pet:'owned',accessory:'ownedAccessories',dye:'ownedDyes',outfit:'ownedOutfits',wing:'ownedWings',arena:'ownedArenas',set:'ownedSets'}[cat];if(!k)return false;
  storePoints(getPoints()-item.price);meta[k].push(item.id);saveMeta();renderLobby();renderCollection();return true;}
 function equip(cat,item){if(!currentOwned(cat,item))return;
  if(cat==='pet')selectPet(item.id);
  else if(cat==='accessory'){meta.petAccessory=item.id;saveMeta();applySkin();renderCollection();}
  else if(cat==='dye'){meta.petDye=item.id;saveMeta();applySkin();renderCollection();}
  else if(cat==='outfit'){meta.petOutfit=item.id;saveMeta();applySkin();renderCollection();}
  else if(cat==='wing'){meta.petWing=item.id;saveMeta();applySkin();renderCollection();}
  else if(cat==='arena'){meta.equippedArena=item.id;saveMeta();if(s)draw();renderCollection();}
  else if(cat==='set'){meta.equippedSet=item.id;saveMeta();applySkin();if(s)draw();renderCollection();}
 }
 function products(cat){if(cat==='pet')return OWNER_SKINS.map(x=>({...x,cat:'pet',image:petSrc(x.id),detail:x.id==='default'?'무료 기본 강아지 · 효과 없음':`스테이지마다 펫 경험치 +1 · ${typeof petPassive==='function'?petPassive(x.id).desc:'펫 고유 효과'}`}));
  if(cat==='accessory')return [...PET_ACCESSORIES.map(x=>({...x,cat:'accessory'})),...PET_OUTFITS.map(x=>({...x,cat:'outfit'})),...PET_WINGS.map(x=>({...x,cat:'wing'})),...DYES.map(x=>({...x,cat:'dye',detail:'펫을 염색하는 영구 해금 색상'}))];
  if(cat==='arena')return ARENA_CATALOG.map(x=>({...x,cat:'arena',image:`assets/previews/arenas/${x.id}.webp`}));
  if(cat==='unit')return SET_CATALOG.filter(x=>x.id!=='base').map(x=>({id:x.id,name:x.name.replace('세트','기물 스킨'),detail:'모든 32종 기물에 통일 적용 · 세트에서만 구매/장착',image:`assets/previews/skins/${x.theme}.webp`,price:x.price,cat:'unit'}));
  return SET_CATALOG.map(x=>({...x,cat:'set',image:x.id==='base'?'assets/units/oak.png':`assets/previews/skins/${x.theme}.webp`}));
 }
 function isEquipped(cat,item){switch(cat){case 'pet':return meta.skin===item.id;case 'accessory':return meta.petAccessory===item.id&&setOf().id==='base';case 'dye':return meta.petDye===item.id;case 'arena':return meta.equippedArena===item.id;case 'set':return meta.equippedSet===item.id;case 'unit':return meta.equippedSet===item.id;}return false;}
 function renderCollection(){if(!$('collectionItems'))return;
  $('customTitle').textContent=view==='shop'?'꾸미기 상점':'내 보관함';$('collectionShop').classList.toggle('active',view==='shop');$('collectionOwned').classList.toggle('active',view==='vault');$('collectionBalance').textContent=`보유 ${getPoints()} P`;
  const cats=$('collectionCategories');cats.replaceChildren();for(const [id,name] of categoryLabels){const b=document.createElement('button');b.className='secondary';b.classList.toggle('active',id===category);b.textContent=name;b.onclick=()=>{category=id;renderCollection()};cats.append(b)}
  $('collectionHelp').textContent=category==='unit'?'캐릭터 외형은 스테이지가 아닌 장착한 세트로만 결정됩니다. 기본 세트에서는 32종 고유 원화를 그대로 사용합니다. 개별 구매·혼합 장착은 불가능합니다.':category==='set'?'세트는 기물 32종의 의상·상점 장식·펫 장식을 한 번에 바꿉니다. 전장 이미지 자체는 단계별로 진행하며, 보유 전장 효과만 별도 변경할 수 있습니다.':category==='arena'?'어떤 세트여도 보유한 전장을 별도로 장착할 수 있습니다. 1~20단계 원본 배경은 유지됩니다.':category==='accessory'?'펫 스킨·염색약은 포인트 구매 후 보관함에서 장착합니다. 세트 착용 중에는 세트 장식이 우선합니다.':'현재 장착한 펫은 스테이지 클리어마다 경험치 +1을 받습니다.';
  const list=$('collectionItems');list.replaceChildren();const all=products(category).filter(x=>view==='shop'?!currentOwned(x.cat,x):currentOwned(x.cat,x));
  if(!all.length){const p=document.createElement('p');p.className='collection-empty';p.textContent=view==='shop'?'이 카테고리의 상품을 모두 보유했습니다.':'아직 보유한 상품이 없습니다. 상점에서 포인트로 구매하세요.';list.append(p);return}
  for(const item of all){const card=document.createElement('article');card.className='collection-card';card.setAttribute('data-kind',item.cat);if(item.cat==='arena')card.dataset.previewTheme=item.id;
   if(item.image){const img=document.createElement('img');img.src=item.image;img.loading='lazy';img.alt=item.name;card.append(img)}
   else{const swatch=document.createElement('div');swatch.className='color-sample';swatch.style.background=item.hex||'linear-gradient(145deg,#6c68a3,#232c4e)';swatch.textContent=item.icon||'✦';swatch.setAttribute('aria-hidden','true');card.append(swatch)}
   const title=document.createElement('strong');title.textContent=item.name;card.append(title);
   const desc=document.createElement('small');desc.textContent=item.detail||'포인트로 영구 해금';card.append(desc);
   const price=document.createElement('div');price.className='price';price.textContent=view==='shop'?`${item.price} P`:'보유 중';card.append(price);
   const btn=document.createElement('button');btn.className='secondary';
   if(item.cat==='unit'){btn.textContent=view==='shop'?'세트에서 구매':'장착하려면 세트 선택';btn.onclick=()=>{category='set';renderCollection()}}
   else if(view==='shop'){btn.textContent=`구매 · ${item.price}P`;btn.disabled=getPoints()<item.price;btn.onclick=()=>buy(item.cat,item)}
   else{btn.textContent=isEquipped(item.cat,item)?'장착 중':'장착';btn.disabled=isEquipped(item.cat,item);btn.onclick=()=>equip(item.cat,item)}
   const previewBtn=document.createElement('button');previewBtn.className='secondary collection-preview-btn';previewBtn.type='button';previewBtn.textContent='미리보기';previewBtn.setAttribute('aria-label',`${item.name} 미리보기`);previewBtn.onclick=()=>openPreview(item);
   if(item.image){const pic=card.querySelector('img');if(pic){pic.title='클릭해 상세 미리보기';pic.tabIndex=0;pic.setAttribute('role','button');pic.setAttribute('aria-label',`${item.name} 상세 미리보기`);pic.onclick=()=>openPreview(item);pic.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPreview(item)}}}}
   const buttons=document.createElement('div');buttons.className='collection-actions';buttons.append(previewBtn,btn);card.append(buttons);list.append(card);
  }
 }
 // All cosmetics can be inspected without points or a purchase; preview never mutates meta/state.
 const PREVIEW_BIOME=['초록빛 숲','잿불 협곡','수정 궁전','별의 공허'];
 function previewElement(tag,cls,textValue){const x=document.createElement(tag);if(cls)x.className=cls;if(textValue!==undefined)x.textContent=textValue;return x}
 function stageImage(n){return `assets/backgrounds/stage-${String(n).padStart(2,'0')}.webp`}
 function previewTheme(item){if(item.cat==='arena')return item.id;
   if(item.cat==='set'||item.cat==='unit'){const set=SET_CATALOG.find(x=>x.id===item.id);return set?.arena||'auto'}
   return 'auto';}
 function previewStageLabel(n){return `${n}단계 · ${PREVIEW_BIOME[Math.min(3,Math.floor((n-1)/5))]}`}
 function previewUnitTheme(item){if(item.cat==='set'||item.cat==='unit'){const set=SET_CATALOG.find(x=>x.id===item.id);return set?.theme||'auto'}
   return 'auto'}
 function previewHeroPath(theme,id){return theme==='auto'?`assets/heroes/${id}.webp`:`assets/costumes/${theme}/${id}.webp`}
 function drawPreview(){if(!previewSelection)return;
  const item=previewSelection,canvas=$('itemPreviewCanvas'),status=$('itemPreviewStatus');
  canvas.replaceChildren();
  $('itemPreviewTitle').textContent=item.name;
  $('itemPreviewDetail').textContent=item.detail||'구매 전에 외형을 미리 확인해 보세요.';
  const hasStage=['arena','set','unit'].includes(item.cat);
  $('previewStageTools').hidden=!hasStage;
  $('previewStageSelect').value=String(previewStage);
  $('itemPreviewNote').textContent=hasStage?'실제 1~20단계 배경을 바탕으로 연출을 보여 줍니다. 미리보기는 구매하거나 장착하지 않습니다.':'미리보기는 구매하거나 장착하지 않습니다.';
  const owned=currentOwned(item.cat,item);
  status.textContent=owned?'이미 보유한 상품':item.cat==='unit'?`${item.price} P · 세트 전용`:`${item.price} P · 미보유`;
  if(hasStage){
   const scene=previewElement('div','preview-battle-scene');scene.dataset.theme=previewTheme(item);
   const image=previewElement('img','preview-backdrop');image.src=stageImage(previewStage);image.alt=previewStageLabel(previewStage);scene.append(image);
   const ambient=previewElement('div','preview-weather');ambient.setAttribute('aria-hidden','true');scene.append(ambient);
   const terrain=previewElement('span','preview-terrain',previewStageLabel(previewStage));scene.append(terrain);
   if(item.cat==='set'||item.cat==='unit'){
    const rank=previewUnitTheme(item),row=previewElement('div','preview-unit-team');
    for(const [id,label] of [['oak','기사'],['wisp','정령'],['blade','검사']]){
     const u=previewElement('div','preview-mini-unit');const img=previewElement('img');img.src=previewHeroPath(rank,id);img.alt=`${label} ${item.name} 테마`;u.append(img);row.append(u)
    }
    scene.append(row);
   }
   canvas.append(scene);
   // Showcase poster highlights the costume illustration; battlefield units show the actual in-game skin.
   if((item.cat==='set'||item.cat==='unit')&&item.id!=='base'){
    const previewPoster=previewElement('div','preview-costume-poster');
    const art=previewElement('img');art.src=`assets/previews/skins/${previewUnitTheme(item)}.webp`;
    art.alt=`${item.name} · 테마 의상 대표 일러스트`;previewPoster.append(art);
    previewPoster.append(previewElement('p',null,'테마 대표 원화와 게임 속 기물 모습을 함께 확인하세요.'));
    canvas.append(previewPoster);
   }
   if(item.cat==='set'){
    const set=SET_CATALOG.find(x=>x.id===item.id)||SET_CATALOG[0];
    const strip=previewElement('div','preview-shop-strip');strip.dataset.shop=set.shopStyle;
    strip.append(previewElement('strong',null,'세트 상점 테마'));
    for(const id of ['oak','wisp','blade']){
     const mini=previewElement('div','preview-shop-mini');const img=previewElement('img');img.src=previewHeroPath(previewUnitTheme(item),id);img.alt='세트 적용 기물';mini.append(img);strip.append(mini);
    }
    canvas.append(strip);
   }
  }else{
   const hero=previewElement('div','preview-character-view');
   const img=previewElement('img','preview-character-image');
   if(item.cat==='pet')img.src=petSrc(item.id);
   else img.src=petSrc(meta.skin);
   img.alt=item.name;
   if(item.cat==='dye')img.style.filter=item.filter;
   hero.append(img);
   if(item.cat==='accessory')hero.append(previewElement('span','preview-accessory-icon',item.icon||''));
   if(item.cat==='dye')hero.style.setProperty('--preview-accent',item.hex);
   canvas.append(hero);
  }
 }
 function openPreview(item){previewSelection=item;previewStage=Math.min(20,Math.max(1,s?.stage||1));drawPreview();
  const dialog=$('itemPreviewDialog');if(!dialog.open)dialog.showModal();}
 const stageSelect=$('previewStageSelect');if(stageSelect){for(let n=1;n<=20;n++){const o=new Option(previewStageLabel(n),String(n));stageSelect.add(o)}
  stageSelect.addEventListener('change',e=>{previewStage=Number(e.target.value)||1;drawPreview()});}
 function shiftPreview(delta){previewStage=(previewStage-1+delta+20)%20+1;drawPreview()}
 $('previewPrevStage')?.addEventListener('click',()=>shiftPreview(-1));
 $('previewNextStage')?.addEventListener('click',()=>shiftPreview(1));
 $('itemPreviewClose')?.addEventListener('click',()=>$('itemPreviewDialog').close());
 $('previewBack')?.addEventListener('click',()=>$('itemPreviewDialog').close());
 $('itemPreviewDialog')?.addEventListener('close',()=>{previewSelection=null});
 function openCollection(nextView,nextCategory){view=nextView;category=nextCategory||'pet';renderCollection();const d=$('customDialog');if(!d.open)d.showModal();}
 function renderGrowth(){if(!$('growthPetArt'))return;const pet=OWNER_SKINS.find(x=>x.id===meta.skin)||OWNER_SKINS[0],info=petProgress(pet.id);$('growthPetName').textContent=`${pet.name} · Lv.${info.level}`;
  $('growthPetArt').innerHTML=ownerSVG();$('growthPetXp').textContent=`경험치 ${info.xp}/${info.need} · 누적 ${info.all}`;$('growthPetBar').style.width=`${Math.floor(info.xp/info.need*100)}%`;
  $('growthBalance').textContent=`현재 보유 ${getPoints()} P · 시작 강화는 도전 시작 능력치에만 적용됩니다.`;
  const grid=$('growthUpgrades');grid.replaceChildren();for(const [id,name,desc,cost,max] of OWNER_UPGRADES){const n=upgraded(id),price=Math.round(cost*(1+n*.85));const card=document.createElement('div');card.className='growth-upgrade';const inf=document.createElement('div');const title=document.createElement('strong');title.textContent=`${name} Lv.${n}/${max}`;const small=document.createElement('small');small.textContent=desc;inf.append(title,small);const btn=document.createElement('button');btn.className='secondary';btn.textContent=n>=max?'최대 레벨':`${price} P`;btn.disabled=n>=max||getPoints()<price;btn.onclick=()=>{purchaseUpgrade(id);renderGrowth()};card.append(inf,btn);grid.append(card)}
 }
 function openGrowth(){renderGrowth();const d=$('growthDialog');if(!d.open)d.showModal()}
 function on(id,event,callback){$(id)?.addEventListener(event,callback)}
 on('customOpen','click',()=>openCollection('shop','pet'));
 on('vaultOpen','click',()=>openCollection('vault','pet'));
 on('growthOpen','click',openGrowth);
 on('collectionShop','click',()=>{view='shop';renderCollection()});
 on('collectionOwned','click',()=>{view='vault';renderCollection()});
 on('growthClose','click',()=>$('growthDialog').close());
 on('petPrev','click',()=>petCycle(-1));on('petNext','click',()=>petCycle(1));
 on('lobbyShop','click',()=>openCollection('shop','pet'));on('lobbyVault','click',()=>openCollection('vault','pet'));on('lobbyGrowth','click',openGrowth);
 // Remove per-unit wardrobe behavior. It was incompatible with complete-theme purchases.
 meta.unitOutfit='auto';if(s){for(const u of [...s.allies,...s.bench])delete u.outfit}
 applySkin();updateLobbyPet();
 // A small submission verification API: state/layout only, not a replacement for actual 10 min + 20 runs.
 window.arcaneCollection=Object.freeze({
  get selected(){return {pet:meta.skin,set:meta.equippedSet,arena:meta.equippedArena,dye:meta.petDye,outfit:meta.petOutfit,wing:meta.petWing}},
  get owned(){return {pets:[...meta.owned],sets:[...meta.ownedSets],arenas:[...meta.ownedArenas],dyes:[...meta.ownedDyes]}},
  get petLevels(){return Object.fromEntries(OWNER_SKINS.map(p=>[p.id,petProgress(p.id)]))},
  get previewImages(){return ARENA_CATALOG.map(x=>`assets/previews/arenas/${x.id}.webp`)},
  get canPreview(){return !!$('itemPreviewDialog')&&typeof openPreview==='function'},
  get catalog(){return {pet:OWNER_SKINS.map(x=>({...x,image:petSrc(x.id),detail:`펫 경험치 성장 · ${typeof petPassive==='function'?petPassive(x.id).desc:'펫 고유 효과'}`})),dye:DYES,accessory:PET_ACCESSORIES,outfit:PET_OUTFITS,wing:PET_WINGS,arena:ARENA_CATALOG,set:SET_CATALOG}},
  owned(cat,id){return currentOwned(cat,{id})},
  purchase(cat,id){const src=this.catalog[cat];return !!src&&!!src.find(x=>x.id===id)&&buy(cat,src.find(x=>x.id===id))},
  equipOne(cat,id){const src=this.catalog[cat],item=src?.find(x=>x.id===id);if(!item||!currentOwned(cat,item))return false;equip(cat,item);return true},
  petImage:petSrc,
  get petXp(){return {...meta.petXp}},
  unitAppearance(id){return unitArtPath({id})},
  appearanceRule(){const theme=setOf().theme;return {equippedSet:meta.equippedSet,theme,independentOfStage:true,defaultOriginalArt:theme==='auto',units:32}} ,
  get accessories(){return {accessory:meta.petAccessory,wing:meta.petWing,outfit:meta.petOutfit}},

  check(){const tests=[['펫 15종',OWNER_SKINS.length===15],['기물 세트 테마 11종',SET_CATALOG.length===11],['전장 덮어쓰기',ARENA_CATALOG.length>=7],['포인트 저장 분리',STORAGE.points!==STORAGE.run],['펫 성장 데이터',OWNER_SKINS.every(p=>Number.isInteger(meta.petXp[p.id]))],['수동 합성 유지',typeof manualCombine==='function']];console.table(tests.map(([name,result])=>({검사:name,판정:result?'PASS':'FAIL'})));return tests.every(x=>x[1])}
 });
})();
