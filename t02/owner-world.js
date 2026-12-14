// 오너 캐릭터 이동 및 적 처치 전리품. 기존 전투/저장 로직의 공용 state(s)를 사용.
(function(){
 const board=document.getElementById('board'),world=document.getElementById('boardWorld');
 if(!board||!world)return;
 const layer=document.getElementById('ownerLayer'),lootLayer=document.getElementById('lootLayer');
 const owner=document.createElement('button');owner.id='ownerAvatar';owner.type='button';owner.className='free-owner';owner.setAttribute('aria-label','자유 이동하는 지휘관 · 클릭해 대사 듣기');layer.append(owner);if(typeof applySkin==='function')applySkin();
 let dest=null,last=0,raf=0,saveAt=0;
 function current(){return typeof s!=='undefined'&&s&&document.getElementById('game')&&!document.getElementById('game').classList.contains('hidden')}
 function ensure(){if(!current())return false;if(!s.ownerPos||typeof s.ownerPos.x!=='number'||typeof s.ownerPos.y!=='number')s.ownerPos={x:.5,y:.91};if(!Array.isArray(s.loot))s.loot=[];
 // 과거 버전의 미수령 골드도 한 번만 자동 정산해 저장한다.
 if(s.loot.length){const backpay=s.loot.reduce((n,x)=>n+Math.max(0,Math.min(5,Number(x?.amount)||0)),0);s.loot=[];if(backpay){s.gold+=backpay;const goldLabel=document.getElementById('gold');if(goldLabel)goldLabel.textContent=s.gold;if(typeof saveRun==='function')saveRun()}}
 return true}
 function boardCellCenter(pos){const cell=board.children[pos];if(!cell)return null;const cr=cell.getBoundingClientRect(),wr=world.getBoundingClientRect();return {x:(cr.left+cr.width/2-wr.left)/wr.width,y:(cr.top+cr.height/2-wr.top)/wr.height}}
 function clamp(v){return Math.max(.04,Math.min(.96,v))}
 function renderOwner(){if(!ensure())return;const p=s.ownerPos;owner.style.left=`${p.x*100}%`;owner.style.top=`${p.y*100}%`;owner.classList.toggle('moving',!!dest&&!s.paused&&!document.body.classList.contains('reduce-effects'))}
 function renderFieldLoot(){if(!lootLayer)return;for(const el of [...lootLayer.querySelectorAll('.battle-loot')])el.remove();}
 function collect(){/* 신규 버전에서는 처치 골드가 즉시 지급되므로 이동으로 수집할 필요가 없다. */}
 function arcaneGoldBurst(pos,amount){
  if(!current()||!ensure()||meta?.lootEffect===false)return;
  const center=boardCellCenter(pos);if(!center)return;
  const fx=document.createElement('span');fx.className='auto-gold-fx';fx.textContent=`+${amount}G`;
  fx.style.left=`${center.x*100}%`;fx.style.top=`${center.y*100}%`;
  lootLayer.append(fx);setTimeout(()=>fx.remove(),830);
 }
 function go(x,y){if(!ensure()||s.paused||s.phase==='over')return;dest={x:clamp(x),y:clamp(y)};renderOwner()}
 function animation(t){raf=requestAnimationFrame(animation);if(!current()){dest=null;last=t;return}if(!last)last=t;const dt=Math.min(.05,(t-last)/1000);last=t;if(!ensure())return;
 if(dest&&!s.paused){let p=s.ownerPos;const dx=(dest.x-p.x)*world.clientWidth,dy=(dest.y-p.y)*world.clientHeight,d=Math.hypot(dx,dy),step=175*dt;if(d<=step){p.x=dest.x;p.y=dest.y;dest=null}else{p.x+=dx/d*step/world.clientWidth;p.y+=dy/d*step/world.clientHeight}renderOwner();if(t-saveAt>800){saveAt=t;if(typeof saveRun==='function')saveRun()}}
 collect()}
 owner.onclick=(ev)=>{ev.stopPropagation();const phrases=['골드는 자동으로 모여요!','펫은 자유롭게 산책해요!','준비할 시간이에요.','승리가 기다리고 있어요!'];document.getElementById('ownerSpeech').textContent=phrases[Math.floor(Math.random()*phrases.length)]};
 board.addEventListener('contextmenu',e=>{e.preventDefault();const r=world.getBoundingClientRect();go((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)});
 board.addEventListener('pointerdown',e=>{if(!e.shiftKey||e.button!==0)return;e.preventDefault();const r=world.getBoundingClientRect();go((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)},true);
 document.addEventListener('keydown',e=>{if(!current()||s.paused||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;if(e.target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;
 const v={KeyW:[0,-.085],ArrowUp:[0,-.085],KeyS:[0,.085],ArrowDown:[0,.085],KeyA:[-.085,0],ArrowLeft:[-.085,0],KeyD:[.085,0],ArrowRight:[.085,0]}[e.code];if(!v)return;e.preventDefault();const p=s.ownerPos||{x:.5,y:.91};go(p.x+v[0],p.y+v[1])});
 // 글로벌 함수 이름은 기존 draw()와 호환되며 DOM 재생성 때도 오너 위치를 보존한다.
 window.renderOwner=renderOwner;window.renderFieldLoot=renderFieldLoot;
 requestAnimationFrame(animation);
 window.arcaneOwner={go,collect,renderOwner,renderFieldLoot};window.arcaneGoldBurst=arcaneGoldBurst;
})();
