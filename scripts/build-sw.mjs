import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
async function list(dir){const result=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())result.push(...await list(p));else if(e.name!=='sw.js')result.push(p);}return result;}
const { version: appVersion } = JSON.parse(await readFile('package.json','utf8'));
await writeFile('dist/version.json', JSON.stringify({ version: appVersion }));
const base=process.env.APP_BASE||'/';
const files=await list('dist');const hash=createHash('sha256');for(const p of files)hash.update(await readFile(p));const version=hash.digest('hex').slice(0,12);// Vite emits these dynamic imports as separate hashed files. Cache on first use.
const deferred=p=>p.startsWith("dist/engines/")||/^dist\/assets\/(?:heic-to|exceljs\.min|pdf(?:\.worker\.min)?|es|jsQR|jszip\.min|(?:cutout|archive|qr|text)\.worker)-[\w-]+\.m?js$/.test(p);
const engines=files.filter(deferred).map(p=>base+p.slice(5));
const assets=files.filter(p=>!deferred(p)).map(p=>base+p.slice(5));
await writeFile('dist/sw.js',`const CACHE='minopack-${version}';const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('minopack-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const ENGINES=new Set(${JSON.stringify(engines)});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin||!new URL(e.request.url).pathname.startsWith('${base}'))return;e.respondWith(caches.open(CACHE).then(async c=>{const key=e.request.mode==='navigate'?'${base}index.html':e.request;const cached=await c.match(key,{ignoreVary:true});if(cached)return cached;
if(!ENGINES.has(new URL(e.request.url).pathname))return fetch(e.request);
const response=await fetch(e.request);
if(response.status===200&&!response.redirected)await c.put(key,response.clone()).catch(()=>{});
return response}))});`);
console.log('오프라인 앱 셸 생성:',version);

// Pages consumes _headers during publishing. Never include it in the offline cache.
if (process.env.CF_PAGES === '1' || process.env.MINOPACK_CF === '1') {
  await writeFile('dist/_headers', await readFile('scripts/cloudflare-headers'));
}
