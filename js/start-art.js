// The picture of each rule set on the first screen (js/start.js). Original art, drawn here: the same board and checkers
// in the place each game is played. CkStartArt(id) -> an svg that fills its card. The subject sits in the middle.
(function (root) {
  'use strict';
  const stops = c => c.map((k, i) => `<stop offset="${(i / (c.length - 1)).toFixed(2)}" stop-color="${k}"/>`).join('');
  const down = (id, ...c) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops(c)}</linearGradient>`;
  const fill = id => `<path fill="url(#${id})" d="M0 0h200v120H0z"/>`;
  const at = (x, y, s, inner, turn) => `<g transform="translate(${x} ${y}) scale(${s})${turn ? ` rotate(${turn})` : ''}">${inner}</g>`;
  const f = v => +v.toFixed(2);

  const DARK = { top: '#33363f', side: '#121317', ring: '#6b707d', shine: '#8d93a3' }, PALE = { top: '#f6edd6', side: '#b39e74', ring: '#b7a47b', shine: '#ffffff' };
  const crown = (x, y, s) => at(x, y, s, '<path d="M-10 5l-2-12 7 5 5-9 5 9 7-5-2 12z" fill="#f0b354" stroke="#7a4f0e" stroke-width="1.300" stroke-linejoin="round"/><circle cy="-11" r="1.600" fill="#fff3d6"/><circle cx="-12" cy="-7.500" r="1.400" fill="#fff3d6"/><circle cx="12" cy="-7.500" r="1.400" fill="#fff3d6"/>');
  // a checker lying flat: r = half its width, q = how round the top looks from here
  function checker(x, y, r, q, c, king) {
    const h = r * .36, ry = r * q;
    const one = (y) => `<path d="M${f(x - r)} ${f(y - h)}v${f(h)}a${f(r)} ${f(ry)} 0 0 0 ${f(2 * r)} 0v${f(-h)}z" fill="${c.side}"/><ellipse cx="${f(x)}" cy="${f(y - h)}" rx="${f(r)}" ry="${f(ry)}" fill="${c.top}"/><ellipse cx="${f(x)}" cy="${f(y - h)}" rx="${f(r * .74)}" ry="${f(ry * .74)}" fill="none" stroke="${c.ring}" stroke-width="${f(r * .09)}"/>`;
    return `<ellipse cx="${f(x + r * .12)}" cy="${f(y + ry * .22)}" rx="${f(r * 1.12)}" ry="${f(ry * 1.08)}" fill="#000" opacity=".28"/>` + one(y) + (king ? one(y - h * 1.12) + crown(x, y - h * 2.12 - ry * .1, r / 21) :
      `<ellipse cx="${f(x)}" cy="${f(y - h)}" rx="${f(r * .42)}" ry="${f(ry * .42)}" fill="none" stroke="${c.ring}" stroke-width="${f(r * .07)}" opacity=".7"/>`) +
      `<path d="M${f(x - r * .82)} ${f(y - h - ry * .42 - (king ? h * 1.12 : 0))}a${f(r * .92)} ${f(ry * .92)} 0 0 1 ${f(r * .7)} ${f(-ry * .46)}" fill="none" stroke="${c.shine}" stroke-width="${f(r * .08)}" stroke-linecap="round" opacity=".8"/>`;
  }
  // a board seen from your chair: near edge [half width, y], far edge [half width, y], n squares a side
  function board(o) {
    const n = o.n, [wn, yn] = o.near, [wf, yf] = o.far, cx = o.x || 100, hz = (yf * wn - yn * wf) / (wn - wf);
    const P = (u, v) => { const w = 1 / (1 / wn + (v / n) * (1 / wf - 1 / wn)); return [cx + (u / n * 2 - 1) * w, hz + (yn - hz) * w / wn]; };
    const quad = (u, v, a, b) => 'M' + [[u, v], [u + a, v], [u + a, v + b], [u, v + b]].map(k => P(...k).map(f).join(' ')).join('L') + 'z';
    let sq = ''; for (let v = 0; v < n; v++) for (let u = v % 2; u < n; u += 2) sq += quad(u, v, 1, 1);
    const e = n * .055, c = [[-e, -e], [n + e, -e], [n + e, n + e], [-e, n + e]].map(k => P(...k)), t = o.thick || 4;
    const put = (u, v, col, king, up) => { const [x, y] = P(u + .5, v + .42), r = (P(u + 1, v + .5)[0] - P(u, v + .5)[0]) * .42, q = Math.min(.62, (P(u, v)[1] - P(u, v + 1)[1]) / (P(u + 1, v + .5)[0] - P(u, v + .5)[0])); return (up ? `<ellipse cx="${f(x + 1)}" cy="${f(y + 1)}" rx="${f(r)}" ry="${f(r * q)}" fill="#000" opacity=".3"/>` : '') + checker(x, y - (up || 0), r, q, col, king); };
    return { P, svg: `<path d="M${f(c[0][0])} ${f(c[0][1])}v${t}H${f(c[1][0])}v${-t}z" fill="${o.edge}"/><path d="M${c.map(k => k.map(f).join(' ')).join('L')}z" fill="${o.frame}"/><path d="${quad(0, 0, n, n)}" fill="${o.light}"/><path d="${sq}" fill="${o.dark}"/>`,
      // far pieces first, so the near ones stand in front
      men: list => list.slice().sort((a, b) => b[1] - a[1]).map(m => put(...m)).join('') };
  }
  // the way a piece went: a dashed arc or line over the squares
  const way = (b, u1, v1, u2, v2, up, col) => { const [x1, y1] = b.P(u1 + .5, v1 + .5), [x2, y2] = b.P(u2 + .5, v2 + .5); return `<path d="M${f(x1)} ${f(y1)}Q${f((x1 + x2) / 2)} ${f((y1 + y2) / 2 - up)} ${f(x2)} ${f(y2)}" fill="none" stroke="${col}" stroke-width="1.700" stroke-dasharray="3.500 3" stroke-linecap="round" opacity=".95"/>`; };
  const D = DARK, W = PALE;

  const cloud = (x, y, s, o) => at(x, y, s, `<path d="M0 0c-6 0-7-8 0-9 1-7 11-8 14-2 5-4 12-1 11 5 6 0 6 6 1 6z" fill="#fff" opacity="${o}"/>`);
  const palm = (x, y, s) => at(x, y, s, '<path d="M-2 0c3-14 3-26-1-40l4-1c5 14 5 27 3 41z" fill="#7a4f2c"/><path d="M1-41c-7-8-18-8-25 1 9-4 17-3 24 1-9-1-17 4-20 13 6-7 13-10 21-12-3 7-2 14 2 19 0-7 1-13 2-19 5 3 9 8 11 15 3-9-1-15-9-18 8-3 15-1 21 5-1-11-12-16-23-9 3-7 9-10 16-10-8-6-18-2-20 14z" fill="#1f7a4d"/><circle cx="-1" cy="-37" r="2.200" fill="#5a3a1c"/><circle cx="3" cy="-36" r="2.200" fill="#6b4522"/>');
  const mill = (x, y, s) => at(x, y, s, `<path d="M-9 0l4-32h10l4 32z" fill="#8c4a33"/><path d="M-5-32h10l4 32H2z" fill="#6f3827"/><path d="M-6.500-32c1-9 12-9 13 0z" fill="#3b2a26"/><path d="M-11-9h22l1 3h-24z" fill="#3b2a26"/><path d="M-2.500 0v-6c0-4 5-4 5 0v6z" fill="#2a1c19"/><rect x="-1.800" y="-26" width="3.600" height="4.500" fill="#ffe3a1"/>${[20, 110, 200, 290].map(a => `<g transform="translate(0 -33) rotate(${a})"><path d="M0 0v-27" stroke="#3b2a26" stroke-width="1.400"/><path d="M.5-6h6v-20h-6z" fill="#fff" opacity=".92"/><path d="M3.500-6v-20M.5-11h6M.5-16h6M.5-21h6" stroke="#9a8a80" stroke-width=".6"/></g>`).join('')}<circle cy="-33" r="1.900" fill="#241816"/>`);
  const tulips = (y, s, list) => list.map(([x, c], i) => at(x, y + (i % 2) * 2, s, `<path d="M0 0v-9M0-2c-3-1-4-4-4-6 3 1 4 3 4 6zM0-1c3-1 4-4 4-6-3 1-4 3-4 6z" stroke="#2f7a3c" stroke-width="1" fill="#3f9a4d"/><path d="M-3.500-9c-1-4 0-6 1-7l2.500 2.500L2.500-16c1 1 2 3 1 7-2 2-5 2-7 0z" fill="${c}"/>`)).join('');
  const dome = (x, y, s, wall, a, b) => at(x, y, s, `<path d="M-5 0v-17H5V0z" fill="${wall}"/><path d="M-6-17h12v2.500H-6z" fill="#fff" opacity=".8"/><path d="M-1.500-3v-6c0-2 3-2 3 0v6z" fill="#3a2632" opacity=".7"/><path d="M-4-17c-7-6-3-12 1-15 2-2 3-4 3-7 0 3 1 5 3 7 4 3 8 9 1 15z" fill="${a}"/><path d="M-1.500-17c-3-6-1-12 1.500-16 2.500 4 4.500 10 1.500 16z" fill="${b}"/><path d="M0-39v-6M-2-42.500h4" stroke="#f3c95b" stroke-width="1"/>`);
  const flakes = l => `<g fill="#fff">${l.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;

  const SCENE = {
    // a jump on the front porch, late in the day
    american: i => {
      const b = board({ n: 8, near: [74, 103], far: [47, 53], light: '#f0dcb4', dark: '#b8402f', frame: '#5b2f1c', edge: '#3a1c10' });
      return `<defs>${down(i, '#f6a24d', '#fbd48a')}</defs>${fill(i)}<circle cx="121" cy="27" r="11" fill="#fff3cf"/><circle cx="121" cy="27" r="18" fill="#fff3cf" opacity=".3"/>
        <path d="M0 44c30-9 60-6 90-2s70-7 110-1v20H0z" fill="#c9843c"/><path d="M0 49c40-5 70 0 110 0s60-5 90-1v12H0z" fill="#8f9a3e"/>
        <path d="M63 44v-9l9-6 9 6v9z" fill="#a83a2c"/><path d="M61 36l11-8 11 8-1.500 1.500L72 31l-9.500 6.500z" fill="#6d2219"/><path d="M69 44v-6h6v6zM69 38l6 6M75 38l-6 6" fill="#c9604f" stroke="#fff" stroke-width=".5"/>
        <path d="M0 0h200v6H0z" fill="#6b3a22"/><path d="M0 6h200v2.500H0z" fill="#44210f"/><path d="M27 6h8v52h-8zM165 6h8v52h-8z" fill="#8a4f2f"/><path d="M27 6h2.500v52H27zM165 6h2.500v52H165z" fill="#a9683f"/><path d="M0 40h27v4H0zM35 40h16v4H35zM150 40h15v4h-15zM173 40h27v4h-27z" fill="#8a4f2f"/><path d="M6 44v14M16 44v14M42 44v14M157 44v14M183 44v14M193 44v14" stroke="#7a4427" stroke-width="2.500"/>
        <path d="M0 57h200v63H0z" fill="#9a5f38"/><path d="M0 66h200M0 78h200M0 93h200M0 110h200" stroke="#6f3f22" stroke-width="1"/>
        ${b.svg}${way(b, 2, 2, 4, 4, 21, '#fff6da')}${b.men([[0, 6, W], [2, 6, W], [6, 6, W], [1, 7, W], [3, 7, W], [5, 7, W], [7, 7, W], [3, 3, W], [5, 5, W], [7, 5, W], [1, 1, D], [5, 1, D], [7, 1, D], [0, 2, D], [6, 2, D], [1, 5, W], [4, 4, D, false, 7]])}`;
    },
    // ten by ten, by the mill and the tulips
    international: i => {
      const b = board({ n: 10, near: [82, 105], far: [50, 52], light: '#f3e2bd', dark: '#7c4a2b', frame: '#4a2a18', edge: '#2c170c' });
      return `<defs>${down(i, '#4f9edb', '#bfe3f2', '#eef6e4')}</defs>${fill(i)}${cloud(28, 20, 1, .9)}${cloud(140, 26, 1.1, .9)}${cloud(76, 14, .6, .7)}
        <path d="M0 45h200v14H0z" fill="#5fae5a"/><path d="M0 47h200v3.500H0z" fill="#7fc3dc"/>
        ${mill(100, 47, .78)}<g><path d="M44 47V37l4-4 4 4v10z" fill="#c9694a"/><path d="M53 47V35l4.500-5 4.500 5v12z" fill="#e0b25a"/><path d="M63 47V38l4-4 4 4v9z" fill="#5f7fa8"/><path d="M136 47V36l4-4 4 4v11z" fill="#5f7fa8"/><path d="M145 47V34l4.500-5 4.500 5v13z" fill="#c9694a"/><path d="M155 47V38l4-4 4 4v9z" fill="#e0b25a"/><path d="M46.500 40h3v3h-3zM56 38h3v3h-3zM65.500 41h3v3h-3zM138.500 39h3v3h-3zM148 38h3v3h-3zM157.500 41h3v3h-3z" fill="#fff4cf"/></g>
        <path d="M0 58h200v62H0z" fill="#a87445"/><path d="M0 72h200M0 90h200" stroke="#875a33" stroke-width="1"/>
        ${tulips(58, .62, [[30, '#e4473a'], [36, '#f4b73f'], [42, '#e4473a'], [48, '#d95f9a'], [152, '#f4b73f'], [158, '#e4473a'], [164, '#d95f9a'], [170, '#e4473a']])}
        ${b.svg}${b.men([[0, 8, D], [2, 8, D], [4, 8, D], [6, 8, D], [8, 8, D], [1, 9, D], [3, 9, D], [5, 9, D], [7, 9, D], [9, 9, D], [1, 7, D], [3, 7, D], [7, 7, D], [9, 7, D], [4, 6, D], [8, 6, D], [2, 6, D], [5, 5, W], [3, 3, W], [7, 3, W], [1, 3, W], [0, 2, W], [2, 2, W], [6, 2, W], [8, 2, W], [4, 2, W], [1, 1, W], [5, 1, W], [9, 1, W], [7, 1, W], [3, 1, W]])}`;
    },
    // a king flies down the long diagonal, snow outside
    russian: i => {
      const b = board({ n: 8, near: [74, 103], far: [47, 54], light: '#e6eef4', dark: '#35618f', frame: '#1f3350', edge: '#111f33' });
      return `<defs>${down(i, '#1f2f66', '#5a6fb0', '#e7a9a6')}</defs>${fill(i)}<circle cx="146" cy="17" r="7" fill="#fff6dd"/>
        <path d="M0 50c22-8 44-3 66-6s50-1 70 0 40-4 64 3v16H0z" fill="#8fa5cf" opacity=".6"/>
        ${dome(66, 52, .8, '#d8745f', '#3aa17e', '#6fd0a5')}${dome(134, 52, .8, '#d8745f', '#c8463c', '#ee8a6f')}${dome(82, 52, 1, '#e9d3b0', '#e2a838', '#ffdc84')}${dome(118, 52, 1, '#e9d3b0', '#4a78c4', '#93b8ee')}${at(100, 52, 1.32, '<path d="M-6 0v-19H6V0z" fill="#c9523f"/><path d="M-7-19H7v2.500H-7z" fill="#fff" opacity=".85"/><path d="M-1.700-3v-7c0-2.200 3.400-2.200 3.400 0v7z" fill="#3a2632" opacity=".7"/>')}${at(100, 27, 1.32, '<path d="M-4.500 0c-7-6-3-11 1-14 2-2 3.500-4 3.500-6 0 2 1.500 4 3.500 6 4 3 8 8 1 14z" fill="#2f9a86"/><path d="M-1.700 0c-3-6-1-11 1.700-15 2.700 4 4.700 9 1.700 15z" fill="#e9f4ea"/>')}
        <path d="M0 53c40-5 160-5 200 0v67H0z" fill="#f3f7fb"/><path d="M0 60c50-4 150-4 200 0v60H0z" fill="#d5e1ee"/>
        ${b.svg}${way(b, 1, 1, 5, 5, 0, '#ffd98a')}${b.men([[2, 6, W], [0, 6, W], [1, 7, W], [5, 7, W], [7, 5, W], [3, 5, W], [1, 5, W], [6, 2, D], [4, 2, D], [7, 1, D], [5, 1, D], [3, 1, D], [0, 2, D], [5, 5, D, true]])}
        ${flakes([[34, 14, 1.3], [48, 32, 1], [60, 10, 1.2], [76, 20, .9], [92, 8, 1.2], [124, 12, 1], [160, 34, 1.2], [152, 48, 1], [42, 48, 1.2], [168, 12, 1], [28, 40, 1], [112, 24, .9], [174, 52, 1.2], [20, 24, 1]])}`;
    },
    // on the beach under the sugar loaf
    brazilian: i => {
      const b = board({ n: 8, near: [74, 103], far: [47, 55], light: '#fbeec2', dark: '#1f8a5b', frame: '#8a5a2c', edge: '#5e3a18' });
      return `<defs>${down(i, '#23a0d8', '#9fe0ec', '#fff0b8')}</defs>${fill(i)}<circle cx="80" cy="19" r="10" fill="#fff1a8"/><circle cx="80" cy="19" r="16" fill="#fff1a8" opacity=".35"/>${cloud(120, 14, .7, .85)}
        <path d="M96 48c3-6 6-26 14-31 6-3 12 2 16 10 4 7 8 16 15 21z" fill="#5b7f5e"/><path d="M110 17c6-3 12 2 16 10 4 7 8 16 15 21h-22c4-10-1-22-9-31z" fill="#3f6249"/><path d="M62 48c6-9 13-14 19-13s10 6 17 13z" fill="#6d9468"/><path d="M130 48c8-7 15-8 22-6s12 4 18 6zM34 48c8-6 14-7 20-5s8 3 12 5z" fill="#7ea678"/>
        <path d="M0 46h200v12H0z" fill="#1f8fb8"/><path d="M40 50h22M80 49h26M122 51h30M60 54h20M100 54h26" stroke="#bdeaf3" stroke-width="1" stroke-linecap="round" opacity=".8"/><path d="M0 57c30-3 50 1 80-1s70-2 120 1v63H0z" fill="#f3d795"/><path d="M0 57c30-3 50 1 80-1s70-2 120 1v2.500c-50-3-90-1-120 0s-50-1-80 0z" fill="#fff" opacity=".85"/>
        ${palm(40, 62, .95)}${palm(166, 64, 1.05)}
        ${b.svg}${way(b, 1, 3, 3, 5, 15, '#fff')}${way(b, 3, 5, 5, 3, 15, '#fff')}${b.men([[0, 6, D], [4, 6, D], [6, 6, D], [1, 7, D], [3, 7, D], [5, 7, D], [7, 7, D], [2, 4, D], [4, 4, D], [7, 5, D], [0, 2, W], [6, 2, W], [2, 2, W], [1, 1, W], [3, 1, W], [7, 1, W], [5, 3, W, false, 6]])}`;
    },
    // the kitchen table: a mug, cookies, nobody makes you jump
    casual: i => {
      const b = board({ n: 8, near: [68, 104], far: [45, 58], light: '#f7e7c3', dark: '#3b3f4a', frame: '#c98b4e', edge: '#8a5a2c' });
      const cloth = ((r) => { for (let k = -6; k < 26; k++) r += `M${k * 10 + (k - 10) * 6} 120L${k * 10} 50h5L${k * 10 + 5 + (k - 9.5) * 6} 120z`; return r; })('');
      return `<defs>${down(i, '#f4d9a6', '#eec084')}</defs>${fill(i)}
        <path d="M68 4h64v38H68z" fill="#fff"/><path d="M71 7h58v32H71z" fill="#8fd0ee"/><path d="M71 39v-8c12-6 22-5 30-1s18 2 28-3v12z" fill="#7dbb62"/><circle cx="117" cy="15" r="4.500" fill="#fff1a8"/><path d="M99 7h2.500v32H99zM71 21.500h58V24H71z" fill="#fff"/>
        <path d="M64 1h20c0 14-6 24-17 28zM136 1h-20c0 14 6 24 17 28z" fill="#e0644f"/><path d="M60 0h80v3.500H60z" fill="#8a5a2c"/><path d="M64 42h72v3.500H64z" fill="#d9a56a"/>
        <path d="M0 50h200v70H0z" fill="#fbf3e4"/><path d="${cloth}" fill="#d8574a" opacity=".55"/><path d="M0 57h200v5H0zM0 71h200v7H0zM0 91h200v10H0z" fill="#d8574a" opacity=".4"/>
        ${b.svg}${b.men([[1, 7, W], [3, 7, W], [5, 7, W], [0, 6, W], [6, 6, W], [2, 6, W], [5, 5, W], [3, 3, W], [2, 2, D], [6, 2, D], [4, 2, D], [1, 1, D], [5, 1, D], [7, 1, D], [7, 3, D]])}
        ${at(46, 62, .92, '<path d="M9-12c10-2 10 12-1 11" fill="none" stroke="#2f7fa3" stroke-width="3"/><path d="M-11-17h22l-2 18c-1 4-17 4-18 0z" fill="#3f9cc4"/><path d="M5-17h6l-2 18c0 2-3 3-6 3z" fill="#2f7fa3"/><ellipse cy="-17" rx="11" ry="3.400" fill="#d6eef7"/><ellipse cy="-16.600" rx="9" ry="2.400" fill="#5b3420"/><path d="M-4-22c-3-4 3-6 0-10M3-22c-3-4 3-6 0-10" fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" opacity=".75"/>')}
        ${at(155, 63, .95, '<ellipse cy="2" rx="17" ry="5.500" fill="#000" opacity=".18"/><ellipse rx="17" ry="5.500" fill="#fff"/><ellipse cy="-.500" rx="13" ry="3.800" fill="#dfe8ee"/><ellipse cx="-4" cy="-2.500" rx="7.500" ry="3" fill="#b9793b"/><ellipse cx="-4" cy="-3.500" rx="7.500" ry="3" fill="#d99a55"/><ellipse cx="4" cy="-5.500" rx="7.500" ry="3" fill="#b9793b"/><ellipse cx="4" cy="-6.500" rx="7.500" ry="3" fill="#e0a660"/><g fill="#4a2a18"><circle cx="1" cy="-7" r=".9"/><circle cx="5" cy="-5.700" r=".9"/><circle cx="7.500" cy="-7.200" r=".9"/><circle cx="-8" cy="-3.500" r=".9"/><circle cx="-5" cy="-2.500" r=".9"/></g>')}`;
    },
    // a shelf of other boards
    more: i => {
      const flat = (n, light, dark, frame) => { let r = ''; for (let y = 0; y < n; y++) for (let x = y % 2; x < n; x += 2) r += `M${f(x * 40 / n - 20)} ${f(y * 40 / n - 20)}h${f(40 / n)}v${f(40 / n)}h${f(-40 / n)}z`; return `<rect x="-22" y="-20" width="47" height="46" rx="3" fill="#000" opacity=".3"/><rect x="-23" y="-23" width="46" height="46" rx="3" fill="${frame}"/><path d="M-20-20h40v40h-40z" fill="${light}"/><path d="${r}" fill="${dark}"/>`; };
      return `<defs>${down(i, '#3b2a6b', '#7a4a92', '#c9687a')}</defs>${fill(i)}<g fill="#fff" opacity=".06"><path d="M100 60L-20-10V20zM100 60L40-20H70zM100 60L130-20h30zM100 60L220-10v30zM100 60L-20 60v30zM100 60L220 60v30z"/></g>
        ${at(56, 47, 1.05, flat(8, '#f3dfb6', '#a33d3a', '#5a2320'), -17)}${at(144, 47, 1.05, flat(8, '#f1e6c9', '#2f7d6b', '#173f36'), 17)}${at(100, 40, 1.22, flat(8, '#f7e8c4', '#4a4f8f', '#e0a83e'))}
        ${checker(68, 74, 13, .5, W)}${checker(132, 74, 13, .5, D)}${checker(100, 80, 17, .5, D, true)}`;
    },
  };
  root.CkStartArt = id => root.START.svg((SCENE[id] || SCENE.more)('ck-' + id));
})(window);
