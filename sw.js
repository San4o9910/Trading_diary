/* Offline application shell only. Never cache journal data, sign-in or API responses. */
const root = new URL('./',self.location.href);
const url = file => new URL(file,root).href;
const start = url('index.html');
const prefix = 'br15:' + root.pathname + ':';
const cacheName = prefix + 'b2035399d5d92e74';
const files = ["index.html","journal.js","journal.css","favicon.svg","notebook.svg","taiga.svg","apple-touch-icon.png","icon-192.png","icon-512.png","manifest.webmanifest"].map(url);
self.addEventListener('install', event => event.waitUntil((async()=>{
 const downloaded=await Promise.all(files.map(async file=>{
   const response=await fetch(file,{cache:'reload',credentials:'same-origin',redirect:'error'});
   if(!response.ok)throw Error('Missing resource');
   const type=response.headers.get('content-type')||'';
   if((file===start&&!(await response.clone().text()).includes('br15-shell'))||
      (file!==start&&type.includes('text/html')))throw Error('Invalid offline resource');
   return [file,response];
 }));
 const storage=await caches.open(cacheName);
 await Promise.all(downloaded.map(([file,response])=>storage.put(file,response)));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys();
 await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==cacheName).map(n=>caches.delete(n)));
 await self.clients.claim();
})()));
async function cached(key){
 const store=await caches.open(cacheName);
 return store.match(key,{ignoreVary:true});
}
async function home(request){
 try{
   const fresh=await fetch(request);
   if(fresh.status<500)return fresh;
   return (await cached(start))||fresh;
 }catch{
   return (await cached(start))||new Response('Открой дневник с интернетом один раз.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
 }
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const u=new URL(req.url);
 if(u.origin!==root.origin)return;
 if(req.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html')){
   event.respondWith(home(req));
 }else if(files.includes(u.href)){
   event.respondWith(cached(u.href).then(hit=>hit||fetch(req)));
 }
});
