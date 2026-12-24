// Retire the old offline player on clients that still have it registered.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('mplace-'))await caches.delete(name)
 await self.registration.unregister()
})()))
