import { readFileSync } from 'node:fs';
const script=readFileSync(new URL('../index.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0];
function exercise(script){
 const elements=new Map();const events={};function node(id){return {textContent:'',value:'',checked:false,hidden:false,children:[],dataset:{},style:{},addEventListener(n,f){this[n]=f},removeEventListener(){},setAttribute(){},removeAttribute(){},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},querySelectorAll(){return []},getContext(){return {clearRect(){}}},focus(){},select(){}}}
 const doc={hidden:false,getElementById(id){if(!elements.has(id))elements.set(id,node(id));return elements.get(id)},createElement(){return node()},addEventListener(n,f){events[n]=f}};
 const win={isSecureContext:true,addEventListener(){}};const nav={userAgent:'Test',bluetooth:{requestDevice(){}}};const store=new Map();const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const Enc=class{encode(s){return Uint8Array.from(s,c=>c.charCodeAt(0))}},Dec=class{decode(a){return String.fromCharCode(...a)}};
 const init=new Function('document','window','navigator','localStorage','setInterval','setTimeout','clearTimeout','TextEncoder','TextDecoder','indexedDB',script+"\nreturn {parseNfc,showTag,searchMemory,sameBackup,newFiles,decodeNdefRecords,type2Ndef,compareTags,codec,validPath,persistArchive,get:()=>({archiveMode,archive,acquisitionHistory})};");
 const a=init(doc,win,nav,storage,()=>0,()=>0,()=>{},Enc,Dec,undefined);
 const assert=(cond,message)=>{if(!cond)throw Error(message)};
 const header='Filetype: Flipper NFC device\nVersion: 4\nDevice type: Mifare Classic\nMifare Classic type: 1K\nUID: 00 00 00 00\n';
 const raw=header+'Block 1: 48 45 4C 4C 4F 00 00 00 00 00 00 00 00 00 00 00\nBlock 3: 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00';
 const tag=a.parseNfc(raw,'test');assert(tag.groups.length===16&&tag.groups[0].rows.every(x=>x.index!==3),'Classic geometry');a.showTag(tag);
 assert(a.searchMemory('HELLO').length===1&&a.searchMemory('48 45 4C').length===1,'search');
 assert(a.sameBackup(raw,raw.replace(/\n/g,'\r\n')+'\n'),'normalized duplicate');
 assert(a.newFiles([{name:'old.nfc'}],[{name:'old.nfc'},{name:'new.nfc'},{name:'dir',dir:true}]).map(x=>x.name).join()==='new.nfc','smart import');
 const ndef=Uint8Array.of(0xd1,1,5,0x54,2,0x65,0x6e,0x48,0x69);
 assert(a.decodeNdefRecords(ndef)[0].value==='Hi','NDEF text');
 const ntag=a.parseNfc('Filetype: Flipper NFC device\nDevice type: NTAG213\nPages total: 45\nPage 3: E1 10 12 00\nPage 4: 03 09 D1 01\nPage 5: 05 54 02 65\nPage 6: 6E 48 69 FE');
 assert(a.type2Ndef(ntag)[0].value==='Hi','Type 2 TLV');
 let invalid=false;try{a.decodeNdefRecords(ndef.slice(0,-1))}catch(e){invalid=true}assert(invalid,'truncated NDEF');
 assert(a.compareTags(tag,a.parseNfc(raw.replace('48 45','49 45'))).changed===1,'compare');
 assert(!a.validPath('/ext/nfc/../bad.nfc'),'path confinement');
 const frame=a.codec.frame(3,8,a.codec.concat(a.codec.field(1,Uint8Array.of(1)),a.codec.field(1,Uint8Array.of(2))));let frames=[];const s=a.codec.stream(m=>frames.push(m));s.push(frame.slice(0,3));s.push(frame.slice(3));assert(frames.length===1&&a.codec.parse(frames[0].get(8),true).get(1).length===2,'fragmented repeated protobuf');
 assert(a.get().archiveMode==='local','storage fallback');
 return {a,assert,raw};
}
const {a,assert,raw}=exercise(script);
assert(await a.persistArchive([{id:'x',name:'test',text:raw,date:0}]),'archive save');assert(a.get().archive.length===1,'archive read');
console.log('NFC Lab regression checks passed');
