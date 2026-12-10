// From any directory: node evidence/design-atlas/build.mjs
import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dir=new URL('../../public/design-atlas/',import.meta.url);
const css=['viewer','live','studio','session'];
const js=['live','studio','session','story','score','kit','access','sleeve','capture','draw','workbench'];
const read=(n,ext)=>readFile(new URL(n+'.'+ext,dir),'utf8');
const styles=(await Promise.all(css.map(n=>read(n,'css')))).join('\n');
const scripts=await Promise.all(js.map(n=>read(n,'js')));
const shell=await readFile(new URL('shell.html',import.meta.url),'utf8');
const version=createHash('sha256').update(JSON.stringify([shell,styles,...scripts])).digest('hex').slice(0,12);
const body=scripts.map(s=>'<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>').join('\n');
const html=shell.replace('/* INLINED_STYLES */',()=>styles).replace('<!-- INLINED_SCRIPTS -->',()=>'<script>window.BXB_ATLAS=[];window.BXB_VERSION="'+version+'"</script>\n'+body);
await writeFile(new URL('index.html',dir),html);
console.log('Atlas edition '+version+' · '+Buffer.byteLength(html)+' bytes · '+createHash('sha256').update(html).digest('hex'));
