/* Keep all five cards fully visible without scrolling the champion shop.
   Reparent existing reroll control; its event handlers remain attached. */
(function(){
  'use strict';
  const shop=document.getElementById('shop');
  const root=document.getElementById('game');
  const bar=root?.querySelector('.bottom .bar');
  const reroll=document.getElementById('rerollBtn');
  const clear=document.getElementById('clearBenchBtn');
  const staticPrice=bar?.querySelector('span');
  if(bar&&reroll){
    staticPrice?.remove();
    bar.appendChild(reroll);
    reroll.classList.add('shop-refresh-top');
  }
  if(clear&&bar){clear.classList.add('shop-clear-secondary');bar.appendChild(clear)}
  shop?.setAttribute('aria-label','챔피언 상점: 각 카드에서 비용, 종족, 직업 확인');
  window.arcaneShopDisplayCheck=()=>{
    const cards=[...document.querySelectorAll('#shop .stage-shop-card')];
    const panel=document.querySelector('.game>.bottom');
    const rect=panel?.getBoundingClientRect();
    return {
      cards:cards.length,
      cardsVisible:cards.length===5&&cards.every(c=>{const r=c.getBoundingClientRect();return r.bottom<=rect.bottom-3&&r.top>=rect.top&&r.right<=rect.right&&r.bottom<=innerHeight}),
      shopDoesNotScroll:!!panel&&panel.scrollHeight<=panel.clientHeight+2,
      horizontalOverflow:document.documentElement.scrollWidth>innerWidth,
      consistentArt:typeof unitBattleArtPath==='function'&&typeof unitArtPath==='function'&&UNITS.every(u=>unitBattleArtPath(u)===unitArtPath(u))
    };
  };
})();
