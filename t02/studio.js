'use strict';
/* Offline pet fitting room. Preview is ephemeral; only owned items may be saved. */
(function(){
 const $=id=>document.getElementById(id),d=$('petStudio');if(!d)return;
 const api=()=>window.arcaneCollection;
 const labels={pet:'펫',outfit:'의상',dye:'염색',accessory:'액세서리',wing:'날개',set:'세트',arena:'전장'};
 const order=['pet','outfit','dye','accessory','wing','set','arena'];
 const colors={default:'#ad9bff',winter:'#92d9ff',sakura:'#ffb4de',academy:'#b39afa',ocean:'#89e4e4',sky:'#ffe3a3'};
 let tab='pet',draft={},chosen=null,showOwned=false,motion=true;
 function current(){return {pet:meta.skin,outfit:meta.petOutfit||'none',dye:meta.petDye||'natural',accessory:meta.petAccessory||'none',wing:meta.petWing||'none',set:meta.equippedSet||'base',arena:meta.equippedArena||'auto'};}
 function image(item){return item?.image||api()?.petImage(item?.id)||''}
 function catalog(k){return api()?.catalog?.[k]||[]}
 function item(k,id){return catalog(k).find(x=>x.id===id)}
 function owned(k,id){return !!api()?.owned(k,id)}
 function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function petArt(id){return image(item('pet',id))||'assets/pets/basic-premium.webp'}
 function outfitColor(id){return ({starlight:'#8b6feb',royal:'#eab85d',winter:'#a7e9ff',sakura:'#ffb2d3',forest:'#7acba8',shadow:'#494171',ocean:'#55d9d7'})[id]||'#8c79cd'}
 function redraw(){
  const pet=item('pet',draft.pet)||catalog('pet')[0],dye=item('dye',draft.dye),outfit=item('outfit',draft.outfit),wing=item('wing',draft.wing),accessory=item('accessory',draft.accessory);
  const lockedOutfit=draft.set!=='base',set=item('set',draft.set);
  const showOutfit=lockedOutfit?set?.petSkin==='scarf'?'winter':set?.theme==='sakura'?'sakura':set?.theme==='ocean'?'ocean':set?.theme==='sky'?'royal':set?.theme==='halloween'?'shadow':'starlight':outfit?.id||'none';
  const shownAccessory=lockedOutfit?catalog('accessory').find(a=>a.id===set?.petSkin):accessory;
  $('studioPet').innerHTML=`<div class="studio-preview-pet ${motion?'floating':''}" data-outfit="${esc(showOutfit)}" data-wing="${esc(lockedOutfit?'none':wing?.id||'none')}" style="--studio-cape:${outfitColor(showOutfit)}"><span class="studio-wing-art" aria-hidden="true"></span><img draggable="false" src="${esc(petArt(pet.id))}" alt="${esc(pet.name)}" style="filter:${dye?.filter||'none'}"><span class="studio-cape-art" aria-hidden="true"></span><span class="studio-accessory" aria-hidden="true">${esc(shownAccessory?.icon||'')}</span></div>`;
  $('studioMiniPet').innerHTML=`<img src="${esc(petArt(meta.skin))}" alt="현재 장착 펫" draggable="false">`;
  $('studioPetName').textContent=pet?.name||'기본 펫';
  $('studioLiveName').textContent=pet?.name||'기본 펫';
  const xp=api()?.petLevels?.[pet?.id]||{level:1,xp:0,need:3};
  $('studioPetLevel').textContent=`Lv.${xp.level} · 경험치 ${xp.xp}/${xp.need}`;
  $('studioPetProgress').style.width=`${Math.min(100,Math.round(xp.xp/xp.need*100))}%`;
  $('studioLiveStatus').textContent=lockedOutfit?`${set?.name} · 세트 일괄 적용`: `${outfit?.name||'기본 의상'} · ${dye?.name||'기본색'} · ${wing?.name||'날개 없음'}`;
  $('studioBalance').textContent=`보유 ${getPoints().toLocaleString('ko-KR')} P`;
  const scene=document.querySelector('.studio-backdrop');const sceneName=draft.arena==='auto'?(item('set',draft.set)?.arena||'auto'):draft.arena;
  const scenes={snow:11,sakura:3,arcane:17,ocean:14,sky:16,halloween:19,auto:1};
  if(scene){scene.dataset.theme=sceneName;scene.style.setProperty('--studio-scene-image',`url("assets/backgrounds/stage-${String(scenes[sceneName]||1).padStart(2,'0')}.webp")`)};
  const changed=Object.keys(draft).filter(k=>draft[k]!==current()[k]);
  const missing=changed.filter(k=>!owned(k,draft[k]));
  $('studioSave').disabled=!!missing.length;
  $('studioSaveStatus').textContent=missing.length?`미보유 아이템 ${missing.length}개 · 먼저 구매하세요`:changed.length?`미리보기 ${changed.length}개 변경 · 저장 가능`:'현재 장착 상태와 동일';
 }
 function chosenInfo(){
  const x=chosen&&item(chosen.kind,chosen.id);
  if(!x){$('studioItemInfo').textContent='옵션을 선택하면 외형을 즉시 확인할 수 있습니다.';$('studioPurchase').hidden=true;return;}
  const has=owned(chosen.kind,x.id);
  $('studioItemInfo').innerHTML=`<strong>${esc(x.name)}</strong><p>${esc(x.detail||'펫 꾸미기 상품')}</p><small>${has?'보유 중':x.price+' P · 미보유'}</small>`;
  const buy=$('studioPurchase');buy.hidden=has||x.price===0;buy.disabled=getPoints()<x.price;buy.textContent=`${x.price}P에 구매`;
 }
 function tabs(){const el=$('studioTabs');el.replaceChildren();for(const k of order){const b=document.createElement('button');b.type='button';b.className=k===tab?'active':'';b.textContent=labels[k];b.setAttribute('role','tab');b.setAttribute('aria-selected',String(tab===k));b.onclick=()=>{tab=k;chosen=null;tabs();renderItems();chosenInfo()};el.append(b)}}
 function renderItems(){const host=$('studioItems');host.replaceChildren();let items=catalog(tab);if(showOwned)items=items.filter(x=>owned(tab,x.id));$('studioCategoryTitle').textContent=`${labels[tab]} · ${items.length}개`;
  if(!items.length){host.innerHTML='<p class="studio-empty">보유한 상품이 없습니다. 상점에서 구매할 수 있습니다.</p>';return;}
  for(const x of items){const has=owned(tab,x.id),b=document.createElement('button');b.type='button';b.className='studio-item'+(draft[tab]===x.id?' selected':'');b.title=x.name+' · '+(has?'보유 중':x.price+'P');b.setAttribute('aria-pressed',String(draft[tab]===x.id));
   let art='';if(tab==='pet')art=`<img src="${esc(petArt(x.id))}" alt="">`;
   else if(tab==='dye')art=`<span class="studio-color-swatch" style="background:${esc(x.hex)}"></span>`;
   else if(tab==='arena'){const im=x.id==='auto'?'assets/backgrounds/stage-01.webp':`assets/previews/arenas/${x.id}.webp`;art=`<img src="${esc(im)}" alt="">`}
   else if(tab==='set')art=`<span class="studio-catalog-glyph">${({winter:'❄',sakura:'✿',academy:'✦',ocean:'≈',sky:'✧',halloween:'☾',forest:'❧',fire:'♨',crystal:'❖',void:'◈'})[x.id]||'◇'}</span>`;
   else art=`<span class="studio-catalog-glyph">${esc(x.icon||'✦')}</span>`;
   b.innerHTML=`<span class="studio-item-art">${art}</span><strong>${esc(x.name)}</strong><small>${has?'보유':x.price+'P'}</small>`;
   b.onclick=()=>{draft[tab]=x.id;chosen={kind:tab,id:x.id};renderItems();chosenInfo();redraw()};host.append(b);
  }
 }
 function open(){draft=current();tab='pet';chosen=null;showOwned=false;$('studioOwnedOnly').checked=false;tabs();renderItems();chosenInfo();redraw();if(!d.open)d.showModal()}
 $('studioOpen')?.addEventListener('click',open);
 document.querySelectorAll('[data-home-open]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.homeOpen)?.click()));
 $('studioClose').onclick=()=>d.close();
 $('studioGoShop').onclick=()=>{d.close();$('customOpen')?.click()};
 $('studioGoVault').onclick=()=>{d.close();$('vaultOpen')?.click()};
 $('studioOwnedOnly').onchange=e=>{showOwned=e.target.checked;renderItems()};
 $('studioPurchase').onclick=()=>{if(!chosen)return;const x=item(chosen.kind,chosen.id);if(!x||owned(chosen.kind,x.id))return;if(api()?.purchase(chosen.kind,x.id)){renderItems();chosenInfo();redraw()}};
 $('studioReset').onclick=()=>{draft=current();chosen=null;renderItems();chosenInfo();redraw()};
 $('studioSave').onclick=()=>{for(const k of order){if(!owned(k,draft[k])){redraw();return}};for(const k of ['pet','dye','outfit','accessory','wing','set','arena'])if(draft[k]!==current()[k])api()?.equipOne(k,draft[k]);saveMeta();applySkin();if(typeof renderLobby==='function')renderLobby();if(s)draw();draft=current();renderItems();chosenInfo();redraw();$('studioSaveStatus').textContent='장착 완료 · 변경사항이 이 브라우저에 저장됐습니다.'};
 $('studioMotion').onclick=()=>{motion=!motion;$('studioMotion').textContent=motion?'둥둥 모션 ON':'둥둥 모션 OFF';$('studioMotion').setAttribute('aria-pressed',String(motion));redraw()};
 $('studioPose').onclick=()=>{const pet=$('studioPet').firstElementChild;if(!pet)return;pet.classList.remove('emote');void pet.offsetWidth;pet.classList.add('emote');setTimeout(()=>pet.classList.remove('emote'),860)};
 d.addEventListener('close',()=>{chosen=null});
 window.arcaneStudio=Object.freeze({open,get draft(){return {...draft}},get active(){return d.open},get catalog(){return api()?.catalog},check(){return {dialog:!!d,petCount:catalog('pet').length,hasOutfit:catalog('outfit').length>=6,hasWings:catalog('wing').length>=5,preview:!!$('studioPet')}}});
})();
