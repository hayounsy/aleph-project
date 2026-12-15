#!/usr/bin/env node
"use strict";
/* Deterministic Node check of the exact browser replay adapter and original assets. */
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {webcrypto}=require("node:crypto");
const assert=require("node:assert/strict");
const BASE=path.resolve(__dirname,"..");
const outPath=path.resolve(BASE,"evidence","official-fixture-test-results.json");
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.handlers={};this.textContent="";this.style={};this.className="";this.value="normal";this.disabled=false;}
  replaceChildren(...items){this.children=items;}
  appendChild(el){this.children.push(el);return el;}
  addEventListener(type,handler){this.handlers[type]=handler;}
}
const els=new Map();
const get=id=>els.get(id)||(els.set(id,new Element(id)),els.get(id));
const document={getElementById:get,createElement:tag=>new Element(tag)};
async function fetchLocal(url){
  const pathname=url.split("?")[0].replace(/^\.?\//,"");
  const file=path.resolve(BASE,pathname);
  if(!file.startsWith(BASE+path.sep))throw Error("Unsafe request "+url);
  if(!fs.existsSync(file))return{ok:false,status:404};
  const buf=fs.readFileSync(file);
  return{ok:true,status:200,
    json:async()=>JSON.parse(buf.toString("utf-8")),
    arrayBuffer:async()=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)};
}
(async()=>{
  const source=fs.readFileSync(path.join(BASE,"replay.js"),"utf8");
  vm.runInNewContext(source,{document,fetch:fetchLocal,Intl,Date,URL,crypto:webcrypto,console},{filename:"replay.js",timeout:10000});
  await get("officialRun").handlers.click();
  const title=get("fixtureSummary").textContent;
  const hash=get("fixtureHashInfo").textContent;
  const rows=get("fixtureBody").children.map(tr=>tr.children.map(td=>td.textContent));
  const failed=rows.filter(row=>row[row.length-1]!=="PASS");
  assert.match(title,/8\/8개 시나리오 PASS/);
  assert.match(hash,/SHA-256 17\/17개 일치/);
  assert.equal(rows.length,8);
  assert.equal(failed.length,0);
  get("officialReset").handlers.click();
  assert.equal(get("fixtureRows").textContent,"0");
  const report={passed:true,checkedAt:new Date().toISOString(),fixturePath:"t04/fixtures/aleph-t04/t04-real-information-board-public-v1",hashStatus:hash,scenarioSummary:title,scenarios:rows.map(row=>({test:row[0],expected:row[1],actual:row[2],result:row[3]})),resetClearedOnlyReplay:true,note:"Synthetic fixture tests do NOT substitute for two actual KST days or platform sealed receipts."};
  fs.mkdirSync(path.dirname(outPath),{recursive:true});
  fs.writeFileSync(outPath,JSON.stringify(report,null,2)+"\n");
  console.log(title);console.log(hash);console.log("Saved evidence:",outPath);
})().catch(error=>{console.error(error.stack||error);process.exitCode=1;});
