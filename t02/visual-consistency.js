/* Source-of-truth image identity audit — safe to run during a game. */
(function(){
  'use strict';
  window.arcaneVisualAudit=function(){
    const states=[
      ['shop',document.querySelectorAll('#shop [data-hero-id]')],
      ['bench',document.querySelectorAll('#bench [data-hero-id]')],
      ['field',document.querySelectorAll('#board .unit[data-hero-id]')]
    ];
    const rows=[];
    for(const [zone,nodes] of states){
      for(const node of nodes){
        const id=node.dataset.heroId,expected=unitArtPath({id});
        const image=node.querySelector('img');
        const actual=image?.getAttribute('src')||'';
        rows.push({zone,id,expected,actual,match:actual===expected,imageLoaded:!!image&&image.complete&&image.naturalWidth>0});
      }
    }
    return {
      sourceRulesAgree:UNITS.every(x=>unitBattleArtPath(x)===unitArtPath(x)),
      count:rows.length,
      mismatched:rows.filter(x=>!x.match),
      failedImages:rows.filter(x=>!x.imageLoaded),
      rows
    };
  };
})();
