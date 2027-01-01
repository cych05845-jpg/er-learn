// 先給手上的版本（馬上打得開），再到背景看有沒有新版；沒網路時也能用。
// 更新網站時不用改這個檔案：首頁有新版會自己換掉，並通知打開中的頁面。
const C = "ed-hub-s1";
const CORE = ["./", "config.js", "ask.js", "manifest.webmanifest", "icon-192.png"];
const FAST = /\/er-learn\/(index\.html|config\.js|ask\.js|search\.json|manifest\.webmanifest|icon-\d+\.png)?$|\/ed-account\/account-sdk\.js$/;
self.addEventListener("install", e => e.waitUntil((async () => { const c = await caches.open(C);   // 只補還沒有的，不蓋掉手上比較新的
  await Promise.all(CORE.map(async f => { if (!(await c.match(f))) { const r = await fetch(f, { cache: "no-cache" }); if (!r.ok) throw new Error(f); await c.put(f, r); } })); await self.skipWaiting(); })()));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("ed-hub-") && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const time = r => Date.parse(r.headers.get("last-modified") || "") || 0, tag = r => r.headers.get("etag") || r.headers.get("last-modified") || "";
async function fresh(key, home) {   // 到網路拿最新的；內容真的變了才存、才通知
  const c = await caches.open(C), old = await c.match(key), r = await fetch(key, { cache: "no-cache", credentials: "same-origin" });
  if (!r.ok) return r;
  if (old && tag(old) && tag(old) === tag(r)) return r;
  if (old && time(r) && time(r) < time(old)) return r;   // 網站剛更新時，有的伺服器還在給舊版：不要換回去
  await c.put(key, r.clone());
  if (old && home) (await self.clients.matchAll({ type: "window" })).forEach(w => w.postMessage({ t: "hub-new" }));
  return r;
}
self.addEventListener("fetch", e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== "GET" || u.origin !== location.origin) return;
  const nav = q.mode === "navigate", key = u.origin + u.pathname.replace(/index\.html$/, "");
  if (FAST.test(u.pathname) && q.cache !== "no-store") {
    const home = /\/er-learn\/$/.test(key);
    if (nav && (q.cache !== "default" || u.searchParams.has("u"))) {   // 自己按重新整理：直接拿最新的，3 秒拿不到再用手上的
      e.respondWith((async () => { const old = await caches.match(key), net = fresh(key, false); if (!old) return net;
        return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), 3000))]); })()); return; }
    e.respondWith((async () => { const old = await caches.match(key), net = fresh(key, home); if (!old) return net; e.waitUntil(net.catch(() => {})); return old; })());
    return;
  }
  e.respondWith(fetch(q).then(r => { if (r.ok && (q.cache !== "no-store" || /\.json$/.test(u.pathname))) { const copy = r.clone(); caches.open(C).then(c => c.put(key, copy)).catch(() => {}); } return r; }).catch(() => caches.match(key)));
});
