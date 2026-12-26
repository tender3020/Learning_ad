const KEY = "yizhi_chunk_reload_at";
const COOLDOWN_MS = 60_000;

/** 部署后旧页面引用的分包已不存在，刷新一次即可拿到新版本。冷却时间防止循环刷新 */
export function reloadOnStaleChunk() {
  window.addEventListener("vite:preloadError", (event) => {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < COOLDOWN_MS) return;
    event.preventDefault();
    sessionStorage.setItem(KEY, String(Date.now()));
    window.location.reload();
  });
}
