import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function list(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())result.push(...await list(p));else if(e.name!=='sw.js')result.push(p);}return result;}
const { version: appVersion } = JSON.parse(await readFile('package.json','utf8'));
await writeFile('dist/version.json', JSON.stringify({ version: appVersion }));
const base=process.env.APP_BASE||'/';
const files=await list('dist');const hash=createHash('sha256');for(const p of files)hash.update(await readFile(p));const version=hash.digest('hex').slice(0,12);const assets=files.map(p=>base+p.slice(5));
await writeFile('dist/sw.js',`const CACHE='minopack-${version}';const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('minopack-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin||!new URL(e.request.url).pathname.startsWith('${base}'))return;e.respondWith(caches.open(CACHE).then(async c=>{const key=e.request.mode==='navigate'?'${base}index.html':e.request;const cached=await c.match(key,{ignoreVary:true});return cached||fetch(e.request)}))});`);
console.log('오프라인 앱 셸 생성:',version);
