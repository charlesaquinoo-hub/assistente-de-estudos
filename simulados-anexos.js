(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SimuladosAnexos=api;
})(globalThis,function(){
 'use strict';
 const DRIVE='https://www.googleapis.com/drive/v3/files';
 const UPLOAD='https://www.googleapis.com/upload/drive/v3/files';
 const MAX_BYTES=20*1024*1024;
 const FOLDER='application/vnd.google-apps.folder';
 const FIELDS='id,name,mimeType,parents,ownedByMe,trashed,createdTime,size,appProperties';
 const FEATURE='estudos-simulados-v1';
 const idOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id);
 const own=f=>f?.ownedByMe===true&&f.trashed===false&&idOk(f.id);
 const quote=s=>"'"+String(s).replace(/[\\']/g,c=>'\\'+c)+"'";
 const prop=(k,v)=>'appProperties has { key='+quote(k)+' and value='+quote(v)+' }';
 const url=(base,p)=>base+'?'+new URLSearchParams(p);
 const byte=(b,...seq)=>seq.every((x,i)=>b[i]===x);
 const ascii=(b,i,n)=>String.fromCharCode(...b.slice(i,i+n));
 const locks=new Map(),reserved=new Map();
 const extensions={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','image/heic':'heic','image/heif':'heif'};
 function sniff(b){
  if(ascii(b,0,5)==='%PDF-')return 'application/pdf';
  if(byte(b,137,80,78,71,13,10,26,10))return 'image/png';
  if(byte(b,255,216,255))return 'image/jpeg';
  if(ascii(b,0,4)==='RIFF'&&ascii(b,8,4)==='WEBP')return 'image/webp';
  if(['GIF87a','GIF89a'].includes(ascii(b,0,6)))return 'image/gif';
  if(ascii(b,4,4)==='ftyp'&&b.length>=16){
   const brands=[ascii(b,8,4)];
   for(let i=16;i+4<=Math.min(new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(0),b.length);i+=4)brands.push(ascii(b,i,4));
   if(brands.some(x=>['heic','heix','hevc','hevx'].includes(x)))return 'image/heic';
   if(brands.some(x=>['mif1','msf1'].includes(x))&&!brands.some(x=>['avif','avis'].includes(x)))return 'image/heif';
  }
  return '';
 }
 async function validate(file){
  if(!file||typeof file.slice!=='function'||!Number.isSafeInteger(file.size)||file.size<=0)throw Error('Escolha uma imagem ou um PDF.');
  if(file.size>MAX_BYTES)throw Error('O anexo deve ter até 20 MiB.');
  const mimeType=sniff(new Uint8Array(await file.slice(0,128).arrayBuffer()));
  if(!mimeType)throw Error('O arquivo não é um PDF ou uma imagem compatível.');
  const ext=extensions[mimeType];
  const name=String(file.name||'Simulado').split(/[\\/]/).at(-1).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\.[^.]*$/,'').trim().slice(0,120)||'Simulado';
  return {name:name+'.'+ext,mimeType};
 }
 async function checked(request,uri,opts){
  const r=await request(uri,opts);
  if(!r?.ok){const err=Error('O Drive não confirmou o anexo'+(r?.status?' ('+r.status+')':'')+'.');err.status=r?.status;throw err;}
  return r.json();
 }
 async function list(request,q){
  const found=[],tokens=new Set();
  let pageToken='';
  do{
   const p={spaces:'drive',q,pageSize:'100',fields:'nextPageToken,files('+FIELDS+')'};
   if(pageToken)p.pageToken=pageToken;
   const data=await checked(request,url(DRIVE,p),{cache:'no-store'});
   if(!Array.isArray(data.files)||typeof (data.nextPageToken??'')!=='string')throw Error('O Drive não conseguiu conferir os arquivos.');
   found.push(...data.files);
   pageToken=data.nextPageToken||'';
   if(pageToken&&tokens.has(pageToken))throw Error('A busca no Drive não pôde ser concluída.');
   tokens.add(pageToken);
  }while(pageToken);
  return found;
 }
 async function generate(request){
  const ids=(await checked(request,url(DRIVE+'/generateIds',{count:'1',space:'drive',type:'files'}),{cache:'no-store'})).ids;
  if(!Array.isArray(ids)||ids.length!==1||!idOk(ids[0]))throw Error('O Drive não reservou um código para o anexo.');
  return ids[0];
 }
 async function byId(request,id){
  return checked(request,url(DRIVE+'/'+encodeURIComponent(id),{fields:FIELDS}),{cache:'no-store'});
 }
 function remember(key,item){
  if(!key)return item;
  if(reserved.size>=1000)reserved.delete(reserved.keys().next().value);
  reserved.set(key,item);
  return item;
 }
 async function locked(key,run){
  if(globalThis.navigator?.locks?.request)return globalThis.navigator.locks.request(key,run);
  const previous=locks.get(key)||Promise.resolve(),p=previous.catch(()=>{}).then(run);
  locks.set(key,p);
  try{return await p;}finally{if(locks.get(key)===p)locks.delete(key);}
 }
 async function createChecked(request,id,uri,opts,valid){
  let result;
  try{result=await checked(request,uri,opts);}
  catch(error){
   // A timed-out POST might have committed. Do not issue another POST here.
   try{result=await byId(request,id);}catch{throw error;}
  }
  if(!valid(result)||result.id!==id)throw Error('O Drive retornou um arquivo diferente do anexo esperado.');
  return result;
 }
 async function folder(request,role,name,parent,scopeKey){
  const base="trashed = false and 'me' in owners";
  const valid=f=>own(f)&&f.mimeType===FOLDER&&f.appProperties?.estudosFeature===FEATURE&&f.appProperties?.estudosPasta===role&&(!parent||f.parents?.includes(parent));
  const find=()=>list(request,base+' and mimeType = '+quote(FOLDER)+' and '+prop('estudosFeature',FEATURE)+' and '+prop('estudosPasta',role)+(parent?' and '+quote(parent)+' in parents':''));
  const previous=(await find()).filter(valid).sort((a,b)=>(a.createdTime||'').localeCompare(b.createdTime||'')||a.id.localeCompare(b.id))[0];
  if(previous)return previous.id;
  const key=scopeKey&&scopeKey+':folder:'+role+':'+(parent||'root');
  const id=reserved.get(key)?.id||remember(key,{id:await generate(request)}).id;
  const meta={id,name,mimeType:FOLDER,appProperties:{estudosFeature:FEATURE,estudosPasta:role}};
  if(parent)meta.parents=[parent];
  const result=await createChecked(request,id,url(DRIVE,{fields:FIELDS}),{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify(meta)},valid);
  return result.id;
 }
 async function upload({file,attachmentId,request,scopeKey='',reservation,persistReservation}){
  if(!idOk(attachmentId)||typeof request!=='function'||scopeKey&&!idOk(scopeKey))throw Error('Não foi possível identificar o anexo.');
  const {name,mimeType}=await validate(file);
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('');
  const valid=f=>own(f)&&f.appProperties?.estudosFeature===FEATURE&&f.appProperties?.estudosAnexo===attachmentId&&f.appProperties?.estudosHash===digest&&f.mimeType===mimeType&&String(f.size)===String(file.size);
  return locked('estudos-simulados:'+scopeKey,async()=>{
   const files=await list(request,"trashed = false and 'me' in owners and "+prop('estudosFeature',FEATURE)+' and '+prop('estudosAnexo',attachmentId));
   if(files.length){
    if(files.length!==1||!valid(files[0]))throw Error('Já existe outro arquivo para este anexo. Escolha novamente, sem substituir a cópia existente.');
    return {id:files[0].id,name:files[0].name};
   }
   const key=scopeKey&&scopeKey+':upload:'+attachmentId;
   let saved=reservation||reserved.get(key);
   if(saved&&(!idOk(saved.id)||saved.digest!==digest))throw Error('O arquivo escolhido é diferente da tentativa anterior.');
   if(!saved)saved=remember(key,{id:await generate(request),digest});
   if(persistReservation)await persistReservation({...saved});
   const rootId=await folder(request,'raiz','Assistente de Estudos','',scopeKey);
   const folderId=await folder(request,'simulados','Simulados',rootId,scopeKey);
   const meta={id:saved.id,name,mimeType,parents:[folderId],appProperties:{estudosFeature:FEATURE,estudosAnexo:attachmentId,estudosHash:digest}};
   let result;
   if(file.size>5000000){
    // Multipart is documented for small files; larger attachments use a
    // resumable session, sending the local Blob in one request. If the network
    // fails, the reserved ID lets a subsequent attempt safely reconcile it.
    try{
     const session=await request(url(UPLOAD,{uploadType:'resumable',fields:FIELDS}),{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mimeType,'X-Upload-Content-Length':String(file.size)},body:JSON.stringify(meta)});
     if(!session?.ok)throw Error('O Drive não abriu uma sessão de envio ('+(session?.status||'sem resposta')+').');
     const target=new URL(session.headers.get('location')||'',UPLOAD);
     if(target.origin!=='https://www.googleapis.com'||target.pathname!=='/upload/drive/v3/files'||target.username||target.password||target.hash||target.searchParams.get('uploadType')!=='resumable'||!target.searchParams.get('upload_id'))throw Error('O Drive não informou uma sessão de envio verificável.');
     result=await checked(request,target.href,{method:'PUT',redirect:'error',headers:{'Content-Type':mimeType,'Content-Range':'bytes 0-'+(file.size-1)+'/'+file.size},body:file});
    }catch(error){
     try{result=await byId(request,saved.id);}catch{throw error;}
    }
    if(!valid(result)||result.id!==saved.id)throw Error('O Drive não confirmou o anexo correto.');
   }else{
    const boundary='estudos_anexo_'+crypto.randomUUID().replace(/-/g,'');
    const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: '+mimeType+'\r\n\r\n',file,'\r\n--'+boundary+'--\r\n']);
    result=await createChecked(request,saved.id,url(UPLOAD,{uploadType:'multipart',fields:FIELDS}),{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},valid);
   }
   return {id:result.id,name:result.name};
  });
 }
 return Object.freeze({upload,validate,MAX_BYTES});
});
