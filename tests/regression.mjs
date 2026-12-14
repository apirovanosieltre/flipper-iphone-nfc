import { readFileSync } from 'node:fs';
const script=readFileSync(new URL('../index.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0];
function exercise(script){
 const elements=new Map();const events={};function node(id){return {textContent:'',value:'',checked:false,hidden:false,children:[],dataset:{},style:{},addEventListener(n,f){this[n]=f},removeEventListener(){},setAttribute(){},removeAttribute(){},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},querySelectorAll(){return []},getContext(){return {clearRect(){}}},focus(){},select(){}}}
 const doc={hidden:false,getElementById(id){if(!elements.has(id))elements.set(id,node(id));return elements.get(id)},createElement(){return node()},addEventListener(n,f){events[n]=f}};
 const win={isSecureContext:true,addEventListener(){}};const nav={userAgent:'Test',bluetooth:{requestDevice(){}}};const store=new Map();const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const Enc=class{encode(s){return Uint8Array.from(s,c=>c.charCodeAt(0))}},Dec=class{decode(a){return String.fromCharCode(...a)}};
 const init=new Function('document','window','navigator','localStorage','setInterval','setTimeout','clearTimeout','TextEncoder','TextDecoder','indexedDB',script+"\nreturn {bridgeHello,bridgeReply,parseNfc,showTag,searchMemory,sameBackup,newFiles,decodeNdefRecords,type2Ndef,compareTags,codec,validPath,persistArchive,get:()=>({archiveMode,archive,acquisitionHistory})};");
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


{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const lab=html.split('<script id="classic-lab-script">')[1].split('</script>')[0];
 const C=new Function(lab.replace('classicUI(classicCore());','')+'\nreturn classicCore();')();
 const rejects=(fn,msg)=>{let hit=false;try{fn()}catch{hit=true}assert(hit,msg)};
 const d=C.parseBinary(new Uint8Array(1024));
 assert(d.type==='1K'&&C.geometry('4K').length===40&&C.geometry('Mini').length===5,'Classic geometry');
 assert(C.geometry('4K')[32].first===128&&C.geometry('4K')[39].end===255,'large sectors');
 C.edit(d,1,'11223344556677889900AABBCCDDEEFF');
 rejects(()=>C.edit(d,0,'00'.repeat(16)),'manufacturer block protected');
 rejects(()=>C.edit(d,3,'00'.repeat(16)),'trailer protected');
 const mct=C.parseMct(C.exportDump(d,'mct'));
 assert(mct.blocks[1].join('')==='11223344556677889900AABBCCDDEEFF','MCT roundtrip');
 assert(C.exportDump(d,'bin').length===1024,'MFD roundtrip');
 assert(C.compare(d,C.parseBinary(new Uint8Array(1024))).different.join(',')==='1','data-only compare');
 const partial=C.parseNfc('Filetype: Flipper NFC device\nDevice type: Mifare Classic\nMifare Classic type: 1K\nBlock 1: '+Array(16).fill('??').join(' '));
 assert(C.exportDump(partial,'mct').includes('-'.repeat(32)),'MCT unknown representation');
 rejects(()=>C.exportDump(partial,'bin'),'no unknown byte padding');
 rejects(()=>C.edit(partial,1,'00'.repeat(16)),'no edit incomplete block');
 rejects(()=>C.parseMct('+Sector: 1\n'+'00'.repeat(16)+'\n'),'partial format requires variant');
 rejects(()=>C.parseBinary(new Uint8Array(1000)),'invalid geometry');
 assert(C.access(C.block('000000000000FF078000000000000000')).valid,'access bit redundancy');
 assert(!C.access(C.block('00000000000000000000000000000000')).valid,'invalid access bits');
 assert(C.value(C.block('01000000FEFFFFFF0100000000FF00FF')).value===1,'value block decode');
 assert(C.value(C.block('FFFFFFFF00000000FFFFFFFF00FF00FF')).value===-1,'signed value block');
 const keys=C.keys('# synthetic\n010203040506\n010203040506\n');
 assert(keys.entries.length===1&&keys.duplicates===1,'dictionary dedup');
 rejects(()=>C.keys('xyz'),'invalid key rejection');
 rejects(()=>C.exportDump(d,'nfc'),'do not invent Flipper metadata');
 console.log('Classic Lab regression checks passed');
}

{
 const nonce=Uint8Array.of(1,2,3,4);
 const req=a.bridgeHello(nonce);
 const reply=Uint8Array.of(0x46,0x4c,1,0x81,1,2,3,4,1,0);
 assert(req.length===8&&req[0]===0x46&&req[3]===1,'bridge request format');
 assert(a.bridgeReply(reply,nonce),'bridge diagnostic reply');
 assert(!a.bridgeReply(reply,Uint8Array.of(1,2,3,5)),'bridge nonce mismatch');
 assert(!a.bridgeReply(reply.slice(0,9),nonce),'bridge truncated reply');
 const wrong=reply.slice();wrong[2]=2;assert(!a.bridgeReply(wrong,nonce),'bridge version mismatch');
 const unsupported=reply.slice();unsupported[9]=1;assert(!a.bridgeReply(unsupported,nonce),'unexpected RF capability');
 console.log('Bridge protocol regression checks passed');
}
