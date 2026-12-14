'use strict';
/* Hover/focus details live outside scrolling and clipped battlefield panels. */
(function(){
 const portal=document.createElement('div');
 portal.className='arcane-popover';portal.id='arcaneGlobalTooltip';portal.hidden=true;portal.setAttribute('role','tooltip');
 document.body.append(portal);
 let anchor=null;
 function place(ev){
  if(!anchor||portal.hidden)return;
  const pad=12;
  const rect=portal.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
  const source=anchor.getBoundingClientRect();
  const x=ev&&typeof ev.clientX==='number'?ev.clientX:source.left+source.width/2;
  const y=ev&&typeof ev.clientY==='number'?ev.clientY:source.top;
  const left=Math.max(pad,Math.min(w-rect.width-pad,x+17));
  let top=y-rect.height-16;
  if(top<pad)top=Math.min(h-rect.height-pad,y+18);
  portal.style.left=Math.max(pad,left)+'px';portal.style.top=Math.max(pad,top)+'px';
 }
 function show(target,ev){
  if(!target){hide();return}
  const info=target.getAttribute('data-tooltip');if(!info){hide();return}
  anchor=target;
  portal.textContent=info;
  portal.hidden=false;
  target.removeAttribute('title');
  target.setAttribute('aria-describedby','arcaneGlobalTooltip');
  place(ev);
 }
 function hide(){if(anchor)anchor.removeAttribute('aria-describedby');anchor=null;portal.hidden=true}
 document.addEventListener('pointerover',e=>{const t=e.target.closest?.('[data-tooltip]');if(t&&t!==anchor)show(t,e)},true);
 document.addEventListener('pointermove',e=>{if(anchor&&anchor.isConnected)place(e);else hide()},true);
 document.addEventListener('pointerout',e=>{const t=e.target.closest?.('[data-tooltip]');if(t&&t===anchor&&!t.contains(e.relatedTarget))hide()},true);
 document.addEventListener('focusin',e=>{const t=e.target.closest?.('[data-tooltip]');if(t)show(t);else hide()});
 document.addEventListener('focusout',e=>{if(e.target===anchor)hide()});
 document.addEventListener('keydown',e=>{if(e.code==='Escape')hide()});
 window.addEventListener('scroll',()=>{if(anchor)place()},true);
 window.addEventListener('resize',()=>{if(anchor)place()});
})();
