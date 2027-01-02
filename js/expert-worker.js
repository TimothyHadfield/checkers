/* Runs the Expert's program (js/marcher/, see NOTICE) away from the page. {id, load} once, then {id, state, opts} -> {id, r}.
   The file names below are also how sw.js finds them for offline play. Their ?v= = first letters of the checksum. */
importScripts('rules.js?v=2', 'expert.js?v=1', 'marcher/marcher.js?v=1833036c');
let brain = null;
async function load() {
  const program = new URL('marcher/marcher.wasm?v=21b44a3b', self.location.href).href;
  brain = self.CkExpert.player(await self.createMarcher({ locateFile: () => program }));
}
self.onmessage = async function (e) {
  const d = e.data || {};
  try {
    if (d.load) { if (!brain) await load(); self.postMessage({ id: d.id, r: true }); return; }
    self.postMessage({ id: d.id, r: brain.think(d.state, d.opts || {}) });
  } catch (err) { self.postMessage({ id: d.id, error: String(err && err.message || err) }); }
};
