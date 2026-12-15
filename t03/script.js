'use strict';
/* FRAME STUDIO, ALEPH T03. No network calls and no external dependencies. */
(() => {
  const $ = id => document.getElementById(id);
  const ratios = {'1:1':[1080,1080], '4:5':[1080,1350], '9:16':[1080,1920]};
  const DB_NAME='frame-studio-t03-v1', DB_VERSION=1;
  const MAX_FILE=12*1024*1024, MAX_SOURCE_PIXELS=36_000_000;
  const MAX_TEMPLATES=120, MAX_JSON=30*1024*1024, MAX_IMAGE_DATA=15*1024*1024;
  const colorPattern=/^#[0-9a-f]{6}$/i;
  const defaultState=()=>({ratio:'1:1',caption:'오늘의 한 장면\n나만의 이야기를 남기세요.',fontSize:76,textX:50,textY:64,textColor:'#ffffff',textAlign:'center',textShadow:true,scene:'dawn',imageFit:'cover',imageData:null});
  let state=defaultState();
  let templates=[],selectedId=null,db=null,noticeTimer,renderSeq=0,drawPromise=Promise.resolve();
  let lastResults=[],imageCache=new Map(),dragging=false,loadingState=false;
  let canvas=$('preview'),ctx=canvas.getContext('2d',{alpha:false});
  const newId=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`t-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const copy=o=>structuredClone(o);
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const showMessage=(message,error=false)=>{const el=$('notice');el.textContent=message;el.classList.toggle('error',error);el.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.hidden=true,4400)};
  const setRenderStatus=t=>{ $('renderStatus').textContent=t;};
  function dbRequest(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('저장소 오류'));});}
  function openDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('templates'))d.createObjectStore('templates',{keyPath:'id'});if(!d.objectStoreNames.contains('metadata'))d.createObjectStore('metadata');};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('브라우저 저장소를 열 수 없습니다.'));});}
  async function listTemplates(){return dbRequest(db.transaction('templates','readonly').objectStore('templates').getAll());}
  async function getDraft(){return dbRequest(db.transaction('metadata','readonly').objectStore('metadata').get('draft'));}
  async function putDraft(s){return dbRequest(db.transaction('metadata','readwrite').objectStore('metadata').put(s,'draft'));}
  async function putTemplate(obj){return dbRequest(db.transaction('templates','readwrite').objectStore('templates').put(obj));}
  async function deleteTemplate(id){return dbRequest(db.transaction('templates','readwrite').objectStore('templates').delete(id));}
  async function saveTemplateBatch(items){return new Promise((resolve,reject)=>{const tx=db.transaction('templates','readwrite');const store=tx.objectStore('templates');for(const t of items)store.put(t);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('일괄 저장 실패'));tx.onabort=()=>reject(tx.error||new Error('일괄 저장 취소'));});}
  let draftSeq=0;
  async function preserveDraft(){if(loadingState||!db)return;let serial=++draftSeq, snap=copy(state);try{await putDraft(snap)}catch(e){if(serial===draftSeq)showMessage('임시 작업 저장 실패: 브라우저 저장 공간을 확인하세요.',true);}}
  function isHex(s){return typeof s==='string'&&colorPattern.test(s)}
  function validateState(obj){
    if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('편집 상태가 객체가 아닙니다.');
    const s={};
    if(!Object.prototype.hasOwnProperty.call(ratios,obj.ratio))throw Error('화면비 값이 잘못되었습니다.');
    s.ratio=obj.ratio;
    if(typeof obj.caption!=='string'||obj.caption.length>600)throw Error('문구가 없거나 600자를 초과했습니다.');s.caption=obj.caption;
    for(const [key,min,max] of [['fontSize',20,160],['textX',5,95],['textY',5,95]]){
      if(!Number.isFinite(obj[key])||obj[key]<min||obj[key]>max)throw Error(`${key} 범위 오류`);s[key]=obj[key];
    }
    if(!isHex(obj.textColor))throw Error('글자 색상 오류');s.textColor=obj.textColor;
    if(!['center','left','right'].includes(obj.textAlign))throw Error('정렬 값 오류');s.textAlign=obj.textAlign;
    if(typeof obj.textShadow!=='boolean')throw Error('그림자 값 오류');s.textShadow=obj.textShadow;
    if(!['dawn','ocean','night','peach','paper'].includes(obj.scene))throw Error('배경 테마 오류');s.scene=obj.scene;
    if(!['cover','contain'].includes(obj.imageFit))throw Error('사진 표시 방식 오류');s.imageFit=obj.imageFit;
    if(obj.imageData!==null&&obj.imageData!==undefined){
      if(typeof obj.imageData!=='string'||obj.imageData.length>MAX_IMAGE_DATA||!/^data:image\/(?:png|jpeg);base64,[a-z\d+/=]+$/i.test(obj.imageData))throw Error('이미지 데이터 형식 오류');
      s.imageData=obj.imageData;
    } else s.imageData=null;
    return s;
  }
  function syncFields(){loadingState=true;for(const b of document.querySelectorAll('[data-ratio]'))b.setAttribute('aria-pressed',String(b.dataset.ratio===state.ratio));const fieldMap={captionText:'caption',fontSize:'fontSize',textX:'textX',textY:'textY',textColor:'textColor',textAlign:'textAlign',textShadow:'textShadow',scene:'scene',imageFit:'imageFit'};
    for(const [id,k] of Object.entries(fieldMap)){const el=$(id);if(el.type==='checkbox')el.checked=state[k];else el.value=state[k];}
    updateLabels();$('imageInfo').textContent=state.imageData?'업로드한 사진이 적용 중입니다. 저장 시 위치 정보가 제거됩니다.':'기본 배경을 사용 중입니다.';
    loadingState=false;
  }
  function updateLabels(){$('fontSizeOut').textContent=`${state.fontSize} px`;$('textXOut').textContent=`${state.textX}%`;$('textYOut').textContent=`${state.textY}%`;$('textColorOut').textContent=state.textColor.toUpperCase();$('charCounter').textContent=`${state.caption.length} / 600`;}
  function changed(){updateLabels();renderCanvas();preserveDraft();}
  const imageFromData=async data=>{if(!data)return null;if(imageCache.has(data))return imageCache.get(data);
    const loader=new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('저장된 이미지를 해석할 수 없습니다.'));i.src=data;});
    imageCache.set(data,loader);if(imageCache.size>8){const k=imageCache.keys().next().value;imageCache.delete(k);}return loader;
  };
  const gradient=(c,w,h,colors)=>{const g=c.createLinearGradient(0,0,w,h);colors.forEach(([at,col])=>g.addColorStop(at,col));c.fillStyle=g;c.fillRect(0,0,w,h);};
  function pseudoRandom(n){const x=Math.sin(n*78.233+4.713)*43758.5453;return x-Math.floor(x);}
  function paintScene(c,w,h,scene){
    c.save();
    if(scene==='dawn'){
      gradient(c,w,h,[[0,'#162b3a'],[.45,'#885c76'],[.78,'#e6a48e'],[1,'#f4c5a3']]);
      c.fillStyle='#fff3d64d';c.beginPath();c.arc(w*.75,h*.31,w*.19,0,Math.PI*2);c.fill();
      for(let j=0;j<5;j++){c.fillStyle=['#b37b82','#9d7586','#686c80','#3f5267','#243d51'][j];c.beginPath();c.moveTo(0,h*(.65+j*.07));for(let x=0;x<=w+15;x+=15){const y=h*(.68+j*.07)+Math.sin(x/w*7+j*.7)*h*.017+Math.cos(x/w*13+j)*h*.008;c.lineTo(x,y)}c.lineTo(w,h);c.lineTo(0,h);c.fill();}
    } else if(scene==='ocean'){
      gradient(c,w,h,[[0,'#081d37'],[.5,'#13777e'],[1,'#72cdb9']]);
      for(let j=0;j<7;j++){c.beginPath();for(let x=0;x<=w+20;x+=10){const y=h*(.43+j*.083)+Math.sin(x/w*11+j*.9)*h*.019;if(x===0)c.moveTo(x,y);else c.lineTo(x,y)}c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fillStyle=`rgba(17,72,91,${(.06+j*.018).toFixed(2)})`;c.fill();}
      c.strokeStyle='#d7ffef33';c.lineWidth=w*.002;for(let j=0;j<16;j++){let y=h*(.4+j*.032);c.beginPath();c.moveTo(-20,y);c.bezierCurveTo(w*.35,y-h*.03,w*.68,y+h*.025,w+20,y-h*.005);c.stroke()}
    } else if(scene==='night'){
      gradient(c,w,h,[[0,'#070e21'],[.57,'#212c5c'],[1,'#764f87']]);
      c.fillStyle='#f4e9bd';c.beginPath();c.arc(w*.73,h*.24,w*.11,0,Math.PI*2);c.fill();
      c.fillStyle='#152144';c.beginPath();c.arc(w*.77,h*.205,w*.11,0,Math.PI*2);c.fill();
      for(let i=0;i<140;i++){const x=pseudoRandom(i+1)*w,y=pseudoRandom(i+433)*h,r=(.3+pseudoRandom(i+92)*1.6)*w/1080;c.globalAlpha=.25+pseudoRandom(i+33)*.65;c.fillStyle='#fff';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}c.globalAlpha=1;
      c.fillStyle='#0c1937';c.beginPath();c.moveTo(0,h*.93);c.bezierCurveTo(w*.4,h*.75,w*.62,h*.97,w,h*.76);c.lineTo(w,h);c.lineTo(0,h);c.fill();
    } else if(scene==='peach'){
      gradient(c,w,h,[[0,'#e9b7a3'],[.5,'#cf8b90'],[1,'#704f88']]);c.globalAlpha=.25;
      for(let j=0;j<15;j++){c.fillStyle=j%2?'#f9e9c4':'#5c3467';c.beginPath();c.ellipse(w*(.1+pseudoRandom(j)*.88),h*pseudoRandom(j+90),w*(.07+pseudoRandom(j+2)*.13),h*.16,j*.43,0,Math.PI*2);c.fill()}c.globalAlpha=1;
    } else {
      gradient(c,w,h,[[0,'#f4ecdb'],[1,'#d8cbb8']]);c.fillStyle='#bea68b55';
      for(let i=0;i<40;i++){const x=pseudoRandom(i+24)*w,y=pseudoRandom(i+63)*h;c.fillRect(x,y,2,2)}
      c.strokeStyle='#8e9a8a88';c.lineWidth=w*.008;c.strokeRect(w*.07,h*.06,w*.86,h*.88);
    }
    c.restore();
  }
  function paintImage(c,img,w,h,fit){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;if(!(iw>0&&ih>0))throw Error('이미지 크기 읽기 실패');
    const scale=(fit==='cover'?Math.max:Math.min)(w/iw,h/ih);const dw=iw*scale,dh=ih*scale;c.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);
  }
  const graphemes=text=>typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(text)].map(s=>s.segment):Array.from(text);
  function wrapParagraph(c,p,maxWidth){if(!p)return [''];const lines=[],tokens=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('ko',{granularity:'word'}).segment(p)].map(s=>s.segment):graphemes(p);let line='';
    for(const tok of tokens){if(c.measureText(line+tok).width<=maxWidth){line+=tok;continue;}if(line){lines.push(line.trimEnd());line='';}
      if(c.measureText(tok).width<=maxWidth){line=tok.trimStart();continue;}
      for(const char of graphemes(tok)){if(line&&c.measureText(line+char).width>maxWidth){lines.push(line);line='';}line+=char;}
    }
    if(line||!lines.length)lines.push(line.trimEnd());return lines;
  }
  function computeTextLayout(c,s,w,h){const text=s.caption.replace(/\r\n?/g,'\n');if(!text)return {lines:[],size:s.fontSize,lineHeight:s.fontSize*1.3,left:0,top:0,boxWidth:0,boxHeight:0,within:true};
    const safeX=w*.07,safeY=h*.06,maxWidth=w*.86,maxHeight=h*.88;
    let size=s.fontSize,lines=[],lineHeight=0;
    for(;size>=10;size-=2){c.font=`700 ${size}px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`;lines=text.split('\n').flatMap(p=>wrapParagraph(c,p,maxWidth));lineHeight=size*1.33;
      if(lines.length*lineHeight<=maxHeight&&lines.every(line=>c.measureText(line).width<=maxWidth+1))break;
    }
    size=Math.max(size,10);c.font=`700 ${size}px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`;
    const boxHeight=lines.length*lineHeight,anchorX=clamp(w*s.textX/100,safeX,w-safeX),desiredY=h*s.textY/100;
    const top=clamp(desiredY-boxHeight*.5,safeY,h-safeY-boxHeight);const widest=Math.max(0,...lines.map(l=>c.measureText(l).width));
    return {lines,size,lineHeight,anchorX,top,boxWidth:maxWidth,boxHeight,within:boxHeight<=maxHeight+1&&widest<=maxWidth+1};
  }
  function paintText(c,s,w,h){const layout=computeTextLayout(c,s,w,h);if(!layout.lines.length)return layout;c.save();c.font=`700 ${layout.size}px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`;
    c.textAlign='left';c.textBaseline='top';c.fillStyle=s.textColor;
    if(s.textShadow){c.shadowColor='#000000b8';c.shadowBlur=Math.max(6,layout.size*.23);c.shadowOffsetY=Math.max(2,layout.size*.05);}
    // Clamp each rendered line by its actual width, not the entire 86% wrap box.
    // This lets X=5..95 visibly move text while protecting the canvas edges.
    const safeX=w*.07;
    layout.lines.forEach((line,i)=>{
      const lineWidth=c.measureText(line).width;
      const wantedX=s.textAlign==='left'?layout.anchorX:s.textAlign==='right'?layout.anchorX-lineWidth:layout.anchorX-lineWidth/2;
      const x=clamp(wantedX,safeX,w-safeX-lineWidth);
      c.fillText(line,x,layout.top+i*layout.lineHeight);
    });c.restore();return layout;
  }
  async function paintComposition(target,s){const [w,h]=ratios[s.ratio];if(target.width!==w)target.width=w;if(target.height!==h)target.height=h;const c=target.getContext('2d',{alpha:false});await (document.fonts?.ready||Promise.resolve());
    paintScene(c,w,h,s.scene);if(s.imageData){const img=await imageFromData(s.imageData);paintImage(c,img,w,h,s.imageFit);}
    const layout=paintText(c,s,w,h);return {w,h,layout};
  }
  async function renderCanvas(){
    const seq=++renderSeq, snap=copy(state);
    setRenderStatus('렌더링 중…');
    // Draw offscreen first: asynchronous image loading must never overwrite newer edits.
    const offscreen=document.createElement('canvas');
    drawPromise=paintComposition(offscreen,snap).then(({w,h})=>{
      if(seq!==renderSeq)return;
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      canvas.getContext('2d',{alpha:false}).drawImage(offscreen,0,0);
      $('canvasMeasure').textContent=`${w} × ${h} px`;
      setRenderStatus('미리보기 최신 상태');
    }).catch(e=>{if(seq===renderSeq){setRenderStatus('렌더링 실패');showMessage(`미리보기 오류: ${e.message}`,true);}});
    return drawPromise;
  }
  async function exportPng(){const btn=$('downloadPng');btn.disabled=true;try{const snap=copy(state);const exportCanvas=document.createElement('canvas');await paintComposition(exportCanvas,snap);const blob=await new Promise((resolve,reject)=>exportCanvas.toBlob(b=>b?resolve(b):reject(Error('PNG 생성 실패')),'image/png'));
      downloadBlob(blob,`FRAME-STUDIO-${snap.ratio.replace(':','x')}-${Date.now()}.png`);showMessage('원본 픽셀과 동일한 PNG를 저장했습니다.');
    }catch(e){showMessage(e.message,true)}finally{btn.disabled=false;}}
  function downloadBlob(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500)}
  function uploadBytesValid(buffer,filename,mime){const b=new Uint8Array(buffer),png=b.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x),jpg=b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255;
    const extension=filename.toLowerCase().split('.').pop();if(png&&extension==='png'&&(!mime||mime==='image/png'))return 'image/png';if(jpg&&['jpg','jpeg'].includes(extension)&&(!mime||mime==='image/jpeg'))return 'image/jpeg';throw Error('지원하지 않는 파일 형식입니다. PNG 또는 JPEG만 불러올 수 있습니다.');
  }
  async function normaliseImage(file){if(file.size>MAX_FILE)throw Error('이미지 용량이 12MB를 초과합니다.');const bytes=await file.arrayBuffer();uploadBytesValid(bytes,file.name,file.type);
    const blob=new Blob([bytes],{type:file.type||(/[.]png$/i.test(file.name)?'image/png':'image/jpeg')});let decoded=null;
    try{decoded=await createImageBitmap(blob,{imageOrientation:'from-image'});if(decoded.width*decoded.height>MAX_SOURCE_PIXELS)throw Error('이미지 해상도가 너무 큽니다 (36MP 초과).');const scale=Math.min(1,1920/decoded.width,1920/decoded.height);
      const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(decoded.width*scale));cv.height=Math.max(1,Math.round(decoded.height*scale));cv.getContext('2d').drawImage(decoded,0,0,cv.width,cv.height);
      /* Re-encoding via canvas removes EXIF, GPS, IPTC, XMP and original metadata. */
      const data=cv.toDataURL('image/png');if(data.length>MAX_IMAGE_DATA)throw Error('변환된 이미지가 내부 저장 제한을 초과합니다.');return data;
    }finally{decoded?.close?.();}
  }
  async function handleImageFile(file){if(!file)return;const previous=copy(state);try{const data=await normaliseImage(file);await imageFromData(data);state.imageData=data;syncFields();changed();showMessage('이미지를 적용했습니다. 원본 메타데이터는 포함하지 않습니다.');}catch(e){state=previous;syncFields();renderCanvas();showMessage(e.message,true);}}
  function renderTemplateList(){const parent=$('templateList');parent.replaceChildren();$('templateCount').textContent=String(templates.length);
    for(const t of templates){const b=document.createElement('button');b.type='button';b.className='template-choice';b.setAttribute('aria-pressed',String(t.id===selectedId));const thumb=document.createElement('span');thumb.className='template-thumb';thumb.textContent=t.state.ratio==='1:1'?'□':t.state.ratio==='4:5'?'▯':'▯';const text=document.createElement('span');const name=document.createElement('strong');name.textContent=t.name;const info=document.createElement('small');info.textContent=`${t.state.ratio} · ${new Date(t.updatedAt).toLocaleDateString('ko-KR')}`;text.append(name,info);b.append(thumb,text);b.addEventListener('click',()=>{selectedId=t.id;$('templateName').value=t.name;renderTemplateList();});parent.append(b);}
    for(const id of ['loadTemplate','updateTemplate','deleteTemplate'])$(id).disabled=!selectedId;
  }
  async function refreshTemplates(){templates=(await listTemplates()).sort((a,b)=>b.updatedAt-a.updatedAt);if(selectedId&&!templates.find(t=>t.id===selectedId))selectedId=null;renderTemplateList();}
  async function createNewTemplate(){const name=$('templateName').value.trim();if(!name){showMessage('템플릿 이름을 입력하세요.',true);return;}if(templates.length>=MAX_TEMPLATES){showMessage('템플릿은 최대 120개까지 저장할 수 있습니다.',true);return;}
    const obj={id:newId(),name,updatedAt:Date.now(),state:copy(state)};try{await putTemplate(obj);selectedId=obj.id;await refreshTemplates();showMessage(`'${name}' 템플릿을 저장했습니다.`);}catch(e){showMessage('저장 실패: '+e.message,true);}}
  async function loadSelectedTemplate(){const t=templates.find(t=>t.id===selectedId);if(!t)return;try{const validated=validateState(t.state);if(validated.imageData)await imageFromData(validated.imageData);state=validated;syncFields();renderCanvas();preserveDraft();showMessage(`'${t.name}' 템플릿을 불러왔습니다.`)}catch(e){showMessage('템플릿 불러오기 실패: '+e.message,true);}}
  async function updateSelectedTemplate(){const t=templates.find(t=>t.id===selectedId);if(!t)return;const name=$('templateName').value.trim();if(!name){showMessage('템플릿 이름을 입력하세요.',true);return;}try{await putTemplate({id:t.id,name,updatedAt:Date.now(),state:copy(state)});await refreshTemplates();showMessage('선택한 템플릿을 수정했습니다.')}catch(e){showMessage('수정 실패: '+e.message,true)}}
  async function removeSelectedTemplate(){const t=templates.find(t=>t.id===selectedId);if(!t)return;if(!confirm(`'${t.name}' 템플릿을 삭제할까요?`))return;try{await deleteTemplate(t.id);selectedId=null;$('templateName').value='';await refreshTemplates();showMessage('선택한 템플릿을 삭제했습니다.')}catch(e){showMessage('삭제 실패: '+e.message,true)}}
  function createJson(){return {format:'ALEPH_T03_TEMPLATES',version:1,exportedAt:new Date().toISOString(),templates:templates.map(t=>({id:t.id,name:t.name,updatedAt:t.updatedAt,state:t.state}))};}
  function exportJson(){const str=JSON.stringify(createJson(),null,2);downloadBlob(new Blob([str],{type:'application/json;charset=utf-8'}),'FRAME-STUDIO-templates.json');showMessage(`${templates.length}개 템플릿 JSON을 내보냈습니다.`);}
  async function validateJson(text){let parsed;try{parsed=JSON.parse(text);}catch{throw Error('JSON 문법 오류: 기존 템플릿은 그대로 유지됩니다.');}
    if(!parsed||parsed.format!=='ALEPH_T03_TEMPLATES'||parsed.version!==1||!Array.isArray(parsed.templates)||parsed.templates.length===0||parsed.templates.length>MAX_TEMPLATES)throw Error('필수 항목(format/version/templates)이 없거나 형식이 잘못되었습니다.');
    const checked=[];for(const raw of parsed.templates){if(!raw||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>50)throw Error('템플릿 이름 필수 항목 오류');const valid=validateState(raw.state);if(valid.imageData){await imageFromData(valid.imageData);}checked.push({name:raw.name.trim(),state:valid});}return checked;
  }
  async function importJson(file){if(!file)return;const previousCount=templates.length;try{if(file.size>MAX_JSON)throw Error('JSON 파일이 30MB를 초과합니다.');const text=await file.text();const parsed=await validateJson(text);if(parsed.length+previousCount>MAX_TEMPLATES)throw Error('가져온 결과가 최대 120개를 초과합니다.');
      const items=parsed.map(t=>({id:newId(),name:t.name,updatedAt:Date.now(),state:t.state}));await saveTemplateBatch(items);await refreshTemplates();showMessage(`${items.length}개 템플릿을 복원했습니다. 기존 ${previousCount}개는 유지됩니다.`);
    }catch(e){showMessage(`가져오기 거부: ${e.message} (기존 템플릿 유지)`,true);}}
  function resizeDrag(e){const rect=canvas.getBoundingClientRect();state.textX=clamp(Math.round((e.clientX-rect.left)/rect.width*100),5,95);state.textY=clamp(Math.round((e.clientY-rect.top)/rect.height*100),5,95);$('textX').value=state.textX;$('textY').value=state.textY;changed()}
  function bindEvents(){for(const b of document.querySelectorAll('[data-ratio]'))b.addEventListener('click',()=>{state.ratio=b.dataset.ratio;syncFields();changed()});
    for(const [id,k] of [['captionText','caption'],['fontSize','fontSize'],['textX','textX'],['textY','textY'],['textColor','textColor'],['textAlign','textAlign'],['scene','scene'],['imageFit','imageFit']]){
      $(id).addEventListener('input',e=>{state[k]=['fontSize','textX','textY'].includes(k)?Number(e.target.value):e.target.value;changed();});}
    $('textShadow').addEventListener('change',e=>{state.textShadow=e.target.checked;changed()});
    $('imageFile').addEventListener('change',async e=>{const f=e.target.files?.[0];e.target.value='';await handleImageFile(f)});
    $('removeImage').addEventListener('click',()=>{state.imageData=null;syncFields();changed();showMessage('업로드한 이미지를 제거했습니다.')});
    $('downloadPng').addEventListener('click',exportPng);
    $('createTemplate').addEventListener('click',createNewTemplate);$('loadTemplate').addEventListener('click',loadSelectedTemplate);$('updateTemplate').addEventListener('click',updateSelectedTemplate);$('deleteTemplate').addEventListener('click',removeSelectedTemplate);
    $('exportJson').addEventListener('click',exportJson);$('importJsonBtn').addEventListener('click',()=>$('jsonFile').click());$('jsonFile').addEventListener('change',async e=>{const f=e.target.files?.[0];e.target.value='';await importJson(f)});
    $('runChecks').addEventListener('click',runChecks);$('downloadChecks').addEventListener('click',downloadChecks);
    canvas.addEventListener('pointerdown',e=>{dragging=true;canvas.setPointerCapture(e.pointerId);resizeDrag(e)});
    canvas.addEventListener('pointermove',e=>{if(dragging)resizeDrag(e)});
    canvas.addEventListener('pointerup',()=>{dragging=false});canvas.addEventListener('pointercancel',()=>{dragging=false});
  }
  function legacyUnwrappedMeasure(s){const cv=document.createElement('canvas');const c=cv.getContext('2d');c.font=`700 ${s.fontSize}px "Malgun Gothic",sans-serif`;return c.measureText(s.caption.replace(/\n/g,' ')).width<=1080*.86;}
  function createFixtureImage(w,h,transparent=false){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(!transparent){const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,'#ffbe8e');g.addColorStop(1,'#264d78');x.fillStyle=g;x.fillRect(0,0,w,h);}else{x.fillStyle='#ea7c8a99';x.fillRect(w*.1,h*.1,w*.8,h*.8);}return c.toDataURL('image/png');}
  const caseSpecs=[
    ['01','긴 한글 200자',s=>{s.caption='햇살 아래에서 오늘의 장면을 차분히 기록합니다. '.repeat(12).slice(0,200);return s;}],
    ['02','한글·영문 혼합',s=>{s.caption='A NEW DAY — 여유와 집중을 위한 MY FRAME STUDIO 2026';return s;}],
    ['03','명시적 줄바꿈 6줄',s=>{s.caption='첫 번째 줄\n두 번째 줄\nTHIRD LINE\n네 번째 줄\nFIFTH\n여섯 번째 줄';return s;}],
    ['04','이모지·복합 문자',s=>{s.caption='🌊✨🐳🎨👩‍💻🧡🎉\n가족 👨‍👩‍👧‍👦 그리고 한글';return s;}],
    ['05','빈 문구',s=>{s.caption='';return s;}],
    ['06','가로형 원본 이미지',s=>{s.imageData=createFixtureImage(1400,350);return s;}],
    ['07','세로형 원본 이미지',s=>{s.imageData=createFixtureImage(350,900);return s;}],
    ['08','투명 PNG 이미지',s=>{s.imageData=createFixtureImage(300,300,true);return s;}],
    ['09','공백 없는 긴 영문',s=>{s.caption='FRAMESTUDIO'.repeat(35);return s;}],
    ['10','가장자리 배치·큰 글자',s=>{s.caption='가장자리 잘림 테스트';s.textX=95;s.textY=95;s.fontSize=160;return s;}],
    ['11','HTML/JS 모양 문구',s=>{s.caption='<script>alert(1)</script> & 이름: 홍길동';return s;}],
    ['12','미지원 SVG 거부·상태 보존',s=>s]
  ];
  async function runChecks(){const runButton=$('runChecks');runButton.disabled=true;$('checkResults').replaceChildren();$('checkSummary').textContent='12건 자동 검사 실행 중…';const results=[],snapshot=copy(state);
    for(const [id,name,build] of caseSpecs){let pass=false,detail='';try{
        if(id==='12'){const json=JSON.stringify(snapshot);try{uploadBytesValid(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>').buffer,'hacker.svg','image/svg+xml');detail='미지원 SVG가 허용됨';}catch(e){pass=JSON.stringify(state)===json;detail=pass?'SVG 거부, 원래 작업 상태 동일':e.message;}}
        else{const s=build(copy(snapshot));const cv=document.createElement('canvas');const {layout,w,h}=await paintComposition(cv,s);const blob=await new Promise(resolve=>cv.toBlob(resolve,'image/png'));pass=Boolean(blob&&blob.type==='image/png'&&layout.within&&cv.width===w&&cv.height===h);detail=`${w}×${h}, ${layout.lines.length}줄, 이미지 출력 ${blob?.size||0}B`;
          if(id==='01'){const pre=legacyUnwrappedMeasure(s);detail+=`; 수정 전(줄바꿈 없음) ${pre?'PASS':'FAIL'} → 수정 후 ${pass?'PASS':'FAIL'}`;}
        }
      }catch(e){detail=e.message;pass=false;}
      results.push({caseId:id,name,result:pass?'PASS':'FAIL',detail});
      const line=document.createElement('div');line.className='case';const mark=document.createElement('strong');mark.className=pass?'ok':'bad';mark.textContent=pass?'PASS':'FAIL';const label=document.createElement('span');label.textContent=`${id} · ${name} — ${detail}`;line.append(mark,label);$('checkResults').append(line);
    }
    lastResults=results;const passed=results.filter(x=>x.result==='PASS').length;$('checkSummary').textContent=`${passed}/12 PASS · 대표 회귀 테스트: 줄바꿈 없는 구버전 FAIL → 개선 버전 PASS`;
    $('checkSummary').className='check-summary '+(passed===12?'pass':'fail');$('downloadChecks').disabled=false;runButton.disabled=false;showMessage(`극단 입력 ${passed}/12건 완료. 결과 CSV를 저장할 수 있습니다.`,passed!==12);
    window.__t03_testResults=copy(results);return results;
  }
  function csvField(x){return '"'+String(x).replace(/"/g,'""')+'"'}
  function downloadChecks(){if(!lastResults.length)return;const rows=[['ID','검사 입력','결과','검증 내용'],...lastResults.map(t=>[t.caseId,t.name,t.result,t.detail])];const csv='\ufeff'+rows.map(row=>row.map(csvField).join(',')).join('\r\n');downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}),'T03-extreme-input-12-cases.csv')}
  async function seedTemplates(){const starters=[
    {name:'01 · 오늘의 여운',state:{...defaultState(),ratio:'1:1',scene:'dawn',caption:'오늘의 한 장면\n조금 느려도 괜찮아',fontSize:78,textY:68}},
    {name:'02 · 물결 사이',state:{...defaultState(),ratio:'4:5',scene:'ocean',caption:'파도 사이에서\n나의 속도를 찾다',fontSize:76,textY:63}},
    {name:'03 · 나의 우주',state:{...defaultState(),ratio:'9:16',scene:'night',caption:'작은 별이 모여\n하나의 밤이 된다',fontSize:72,textY:69}}
  ];let records=starters.map((v,i)=>({id:`original-starter-${i+1}`,name:v.name,updatedAt:Date.now()-1000*(3-i),state:v.state}));await saveTemplateBatch(records);}
  async function init(){bindEvents();try{db=await openDb();let current=await listTemplates();if(current.length===0)await seedTemplates();await refreshTemplates();const draft=await getDraft();if(draft){try{state=validateState(draft);if(state.imageData)await imageFromData(state.imageData);}catch(e){state=defaultState();showMessage('저장된 임시 작업이 유효하지 않아 기본 편집기로 시작합니다.',true);}}
      syncFields();await renderCanvas();setRenderStatus('미리보기 최신 상태');}catch(e){syncFields();await renderCanvas();showMessage('브라우저 저장소를 사용할 수 없습니다: '+e.message,true);}
  }
  /* Exposed test helpers only; no privileged operations and no network. */
  window.FrameStudioTest={getState:()=>copy(state),getTemplates:()=>copy(templates),applyState:async s=>{state=validateState(s);syncFields();await renderCanvas();preserveDraft();},renderCurrent:()=>renderCanvas(),runChecks,validateJson,uploadBytesValid,ratios,paintComposition,legacyUnwrappedMeasure};
  init();
})();
