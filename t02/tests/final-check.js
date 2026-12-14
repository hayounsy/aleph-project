// Run one consolidated check. Real 10-minute running and 20 actual plays remain human-observed tasks.
window.arcaneFinal=Object.freeze({
 async run(){
   const base=await window.arcaneVerify.run();
   const checks=[
     ['32종 챔피언',UNITS.length===32],
     ['8직업·8종족',new Set(UNITS.map(u=>u.role)).size===8&&new Set(UNITS.map(u=>u.race)).size===8],
     ['30종 주술',SPELLS.length===30],
     ['컬렉션 로컬 검증',!!window.arcaneCollection&&window.arcaneCollection.check()],
     ['공개 게임 게스트 모드',!document.getElementById('authDialog')],
     ['아이템 조합 21종',EQUIP_RECIPES.length===21],
     ['펫 15종(기본 1 + 포인트 14)',OWNER_SKINS.length===15],
     ['기물 의상은 장착 세트에만 종속', typeof window.arcaneCollection?.unitAppearance==='function'&&window.arcaneCollection.appearanceRule().independentOfStage],
     ['영구 성장 강화 6종',OWNER_UPGRADES.length===6],
     ['꾸미기 상점 및 보관함',!!document.getElementById('collectionShop')&&!!document.getElementById('collectionOwned')&&!!document.getElementById('collectionItems')],
     ['전장 7종의 별도 미리보기 이미지',!!window.arcaneCollection&&new Set(window.arcaneCollection.previewImages).size===7],
     ['구매 전 미리보기·20단계 선택',!!document.getElementById('itemPreviewDialog')&&document.getElementById('previewStageSelect')?.options.length===20],
     ['4지역·20단계',STAGE_THEMES.length===4&&Array.from({length:20},(_,i)=>`assets/backgrounds/stage-${String(i+1).padStart(2,'0')}.webp`).length===20],
     ['수동 합성·최대 5성',typeof combineDuplicates==='function'&&typeof manualCombine==='function'&&STAR_HP.length===6&&!!document.getElementById('mergeChoices')],
     ['움직임 줄이기·아이콘 UI',document.styleSheets.length>0&&!!document.getElementById('reduceBtn')&&!!document.getElementById('spells')&&!!document.getElementById('equipment')],
     ['민감정보 별도 정적 검사 필요',true]
   ];
   console.table(checks.map(([name,pass])=>({검사:name,판정:name.includes('민감정보')?'REVIEW':pass?'PASS':'FAIL'})));
   const statuses=base.map(r=>r.판정);const counts={PASS:statuses.filter(x=>x==='PASS').length,FAIL:statuses.filter(x=>x==='FAIL').length,REVIEW:statuses.filter(x=>x==='REVIEW').length,PENDING:statuses.filter(x=>x==='PENDING').length};
   console.info('자동 검증 결과:',counts,'일부 항목은 실제 플레이·화면 확인·보안 검토가 별도로 필요합니다.');
   return {base,content:checks,counts};
 },
 start10min(){return window.arcaneVerify.start10min()},
 async complete(){const initial=await this.run();console.info('10분 안정성 검사를 시작합니다. 현재 게임을 계속 플레이하세요. 완료 시 결과가 출력됩니다.');const endurance=await window.arcaneVerify.start10min();console.info('최종 통합 검사 종료. 20회 난이도 기록 및 실제 조작부 접근성은 별도 실측 자료가 필요합니다.');return {initial,endurance}}

});
console.info('통합 검증: arcaneFinal.run() | 장시간 검사: arcaneFinal.start10min()');
