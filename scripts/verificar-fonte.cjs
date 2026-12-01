#!/usr/bin/env node
'use strict';
// Parse every first-party script without executing browser startup or user data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
let count=0;
for(const file of ['index.html','reparar-drive.html','exam-programmatic-parser.js','sw.js']){
 const source=fs.readFileSync(path.join(root,file),'utf8');
 if(file.endsWith('.html')){
  let part=0;
  for(const match of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
   const external=/\bsrc=["']([^"']+)["']/.exec(match[1]);
   if(external){
    const url=new URL(external[1],'https://study.invalid/');
    if(url.origin==='https://study.invalid'&&!fs.existsSync(path.join(root,url.pathname)))throw Error('Script local ausente: '+external[1]);
   }
   if(match[2].trim()){new vm.Script(match[2],{filename:file+':script-'+(++part)});count++;}
  }
 }else{new vm.Script(source,{filename:file});count++;}
}
JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
console.log(count+' scripts analisados; referências locais e manifest válidos.');
