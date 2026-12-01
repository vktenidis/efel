/* EFEL · screenshots βιτρίνας για την παρουσίαση.
   python3 -m http.server 8765 (από τη ρίζα του repo) και μετά:
   node tools/showcase/shots.cjs /tmp/showcase.json /tmp/shots  */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const [,, dataFile = '/tmp/showcase.json', outDir = '/tmp/shots'] = process.argv;
const base = process.env.EFEL_BASE_URL || 'http://127.0.0.1:8765/';
const DATA = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const client = (data) => {
  const clone = x => JSON.parse(JSON.stringify(x));
  window.supabase = { createClient() {
    const session = { user: { id: 'qa-user' } };
    const finance = data.finance;
    return {
      auth: { getSession: async () => ({ data: { session } }), onAuthStateChange() {}, async signInWithOAuth() { return { error: null }; } },
      storage: { from() { return { upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: 'https://x.supabase.co/storage/v1/object/public/proofs/x.jpg' } }) }; } },
      functions: { invoke: async () => ({ data: null, error: { message: 'offline' } }) },
      from(table) {
        let rows = clone(data[table] || []); const ops = [];
        const q = {
          select() { return q; }, insert() { return Promise.resolve({ error: null }); },
          eq(c, v) { ops.push(r => r.filter(x => String(x[c]) === String(v))); return q; },
          neq(c, v) { ops.push(r => r.filter(x => String(x[c] ?? '') !== String(v))); return q; },
          in(c, v) { ops.push(r => r.filter(x => v.map(String).includes(String(x[c])))); return q; },
          gt() { return q; }, lt() { return q; }, or() { return q; },
          order(c, o = {}) { const asc = o.ascending !== false; ops.push(r => r.slice().sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1))); return q; },
          limit(n) { ops.push(r => r.slice(0, n)); return q; }, range(s, e) { ops.push(r => r.slice(s, e + 1)); return q; },
          then(res) { for (const f of ops) rows = f(rows); return Promise.resolve({ data: rows, count: rows.length, error: null }).then(res); },
        };
        return q;
      },
      rpc: async (name) => {
        const R = { efel_finance: finance, efel_window_dates: [{ label: 'Προετοιμασίας', from: '2026-11-11', to: '2026-11-17' }, { label: 'Μεσοπερίοδος', from: '2026-12-13', to: '2026-12-19' }],
          efel_pace_status: data.pace, efel_vapid_public: null };
        return { data: R[name] ?? null, error: null };
      },
      channel() { const ch = { on() { return ch; }, subscribe() { return ch; }, track: async () => {}, presenceState: () => ({}) }; return ch; },
      removeChannel() {},
    };
  } };
};

async function scoreboard(browser) {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await p.setContent(`<body style="margin:0;background:radial-gradient(circle at 50% 30%,#2a5a2a,#0d2a12);font-family:Arial;color:#fff;display:grid;place-items:center;height:540px">
   <div style="text-align:center"><div style="font-size:28px;letter-spacing:6px;opacity:.8">FULL TIME</div>
   <div style="display:flex;gap:40px;align-items:center;font-size:96px;font-weight:800;margin:20px 0"><span style="font-size:44px">REAL MADRID</span>2 - 2<span style="font-size:44px">${'ARSENAL'}</span></div>
   <div style="font-size:22px;opacity:.7">Possession 52% - 48% · Shots 14 - 11</div></div></body>`);
  const b = await p.screenshot({ type: 'jpeg', quality: 85 }); await p.close(); return b;
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const proofJpg = await scoreboard(browser);
  async function open(w, h, hash, mobile) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: !!mobile, hasTouch: !!mobile });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date('2026-12-01T18:30:00Z'));
    await page.route(/raw\.githubusercontent|googleapis|gstatic/, r => r.abort());
    await page.route(/proofs\//, r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: proofJpg }));
    await page.addInitScript(({ fn, data }) => {
      (0, eval)(fn)(data);
      for (const k of ['onb_qa-user']) localStorage.setItem(k, '1');
      localStorage.setItem('hub', '"chat"');
    }, { fn: client.toString(), data: DATA });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + (hash || '#home'));
    await page.waitForTimeout(2200);
    return { page, ctx, errors };
  }
  const shots = [];
  async function shot(name, w, h, hash, mobile, act, sel) {
    const { page, ctx, errors } = await open(w, h, hash, mobile);
    try { if (act) await act(page); await page.waitForTimeout(700);
      const file = path.join(outDir, name + '.png');
      if (sel) await page.locator(sel).first().screenshot({ path: file }); else await page.screenshot({ path: file });
      shots.push(name); console.log('ok', name, errors.length ? errors : '');
    } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); }
    await ctx.close();
  }
  const M = [390, 844, true], D = [1440, 900, false];
  await shot('m_home', ...M.slice(0, 2), '#home', true);
  await shot('d_home', ...D.slice(0, 2), '#home', false);
  await shot('m_squad', ...M.slice(0, 2), '#squad', true);
  await shot('d_squad', ...D.slice(0, 2), '#squad', false);
  await shot('d_market', ...D.slice(0, 2), '#market', false, async p => { const b = p.getByRole('button', { name: 'Κάρτες' }); if (await b.count()) await b.first().click(); await p.waitForTimeout(600); await p.evaluate(() => scrollTo(0, 560)); });
  await shot('m_market', ...M.slice(0, 2), '#market', true);
  await shot('d_card', ...D.slice(0, 2), '#market', false, async p => { await p.evaluate(() => { const el = document.querySelector('#view [data-act="pinfo"]'); el && el.click(); }); }, null);
  await shot('m_card', ...M.slice(0, 2), '#squad', true, async p => { await p.evaluate(() => { const el = document.querySelector('#view [data-act="pinfo"]'); el && el.click(); }); }, null);
  await shot('m_transfers', ...M.slice(0, 2), '#transfers', true);
  await shot('m_matches', ...M.slice(0, 2), '#matches', true, async p => { await p.evaluate(() => { const i = document.querySelector('[data-act="confirm"]'); i && i.scrollIntoView({ block: 'center' }); }); });
  await shot('m_confirm', ...M.slice(0, 2), '#matches', true, async p => { await p.evaluate(() => { openM(matchHTML('17')); }); await p.waitForTimeout(500); await p.evaluate(() => { const b = document.querySelector('.modal [data-act="confirm"], [data-act="confirm"]'); b && b.scrollIntoView({ block: 'center' }); }); }, null);
  await shot('m_matchcard', ...M.slice(0, 2), '#matches', true, async p => { await p.evaluate(() => { const b = document.querySelector('[data-act="confirm"]'); const c = b && b.closest('[class*="card"],section,.mrow'); const m = c && c.querySelector('[data-act="mcard"]'); (m || document.querySelector('[data-act="mcard"]')).click(); }); });
  await shot('m_report', ...M.slice(0, 2), '#matches', true, async p => { await p.evaluate(() => { const i = document.querySelector('.proofbtn'); i && i.scrollIntoView({ block: 'center' }); }); });
  await shot('m_calendar', ...M.slice(0, 2), '#calendar', true);
  await shot('d_table', ...D.slice(0, 2), '#table', false);
  await shot('d_paper', ...D.slice(0, 2), '#paper', false);
  await shot('m_paper', ...M.slice(0, 2), '#paper', true);
  await shot('m_chat', ...M.slice(0, 2), '#home', true, async p => { await p.locator('#astFab').click(); await p.waitForTimeout(400); });
  await shot('m_assistant', ...M.slice(0, 2), '#home', true, async p => {
    await p.locator('#astFab').click(); await p.waitForTimeout(300); await p.locator('[data-act="hubTab"][data-id="ast"]').click(); await p.waitForTimeout(300);
    for (const q of ['τι πρέπει να κάνω;', 'πόσα χρήματα έχω;']) { await p.fill('#ast_q', q); await p.press('#ast_q', 'Enter'); await p.waitForTimeout(500); }
  });
  await shot('m_bell', ...M.slice(0, 2), '#home', true, async p => { await p.locator('#bell').click(); });
  await shot('m_roster', ...M.slice(0, 2), '#club', true, async p => { await p.evaluate(() => { document.querySelector('[data-act="clubTab"][data-id="roster"]')?.click(); }); await p.waitForTimeout(400); await p.evaluate(() => { document.querySelector('[data-act="actConfirm"]')?.scrollIntoView({ block: 'center' }); }); });
  await shot('d_teams', ...D.slice(0, 2), '#teams', false);
  await shot('m_pace', ...M.slice(0, 2), '#home', true, async p => { await p.locator('.pnl.pace').scrollIntoViewIfNeeded(); }, '.pnl.pace');
  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(shots));
  await browser.close();
})();
