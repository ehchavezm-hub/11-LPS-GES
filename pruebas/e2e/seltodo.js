// Pedido 187: casilla «Seleccionar todas» en el título de las listas con casillas de las ventanas (mismo criterio en todas):
// Plan (Traer del Lookahead), Lookahead (Desde la cartera) y Backlog (Pasar al Lookahead, Hecho esta semana).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
  const p = await (await b.newContext({ viewport: { width: 1700, height: 1000 }, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/fonts.g*/**', r => r.abort());
  const B = 'http://localhost:8099/';
  const fallas = []; const chk = (c, m) => { console.log((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas.push(m); };
  await p.goto(B + '?demo'); await p.evaluate(() => localStorage.clear());
  await p.goto(B + '?demo&x=1#/'); await p.waitForSelector('.usuarios-demo button'); await p.click('.usuarios-demo button:nth-child(1)'); await p.waitForTimeout(1200);
  const ids = await p.evaluate(async () => {
    const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js'); const u = await import('./js/core/util.js');
    const P = s.store.proyectos.find(x => !x.padre_id);
    const [G] = await api.insert('proyectos', { area_id: s.store.area.id, codigo: 'G-T', nombre_corto: 'LPS Gestión', estado: 'activo', padre_id: P.id });
    const a = s.store.area.id, yo = s.store.usuario.id, f = u.sumarDias(u.lunes(), 14);
    for (const d of ['Act uno', 'Act dos', 'Act tres'])
      await api.insert('actividades', { area_id: a, proyecto_id: G.id, semana: u.lunes(), responsable_id: yo, descripcion: d, comprometida: false, estado: 'programado', estado_la: 'pendiente', extra: {} });
    for (const d of ['Item uno', 'Item dos', 'Item tres'])
      await api.insert('cartera', { area_id: a, origen: 'interna', estado: 'abierta', responsable_id: yo, proyecto_id: G.id, descripcion: d, f_requerida: f, extra: { prioridad: 'media', hh_estimadas: 2 } });
    await s.cargarCatalogo(); s.seleccionarProyecto(G.id);
    return { semanaLA: s.semanasLookAhead()[0] };
  });
  const probar = async (nombre, abrir) => {
    await abrir(); await p.waitForTimeout(700);
    const m = p.locator('.modal-fondo').last();
    const maestra = m.locator('input[data-todas-las-filas]');
    chk(await maestra.count() === 1, `${nombre}: tiene la casilla «Seleccionar todas»`);
    const filas = m.locator('tr > td:first-child > input[type=checkbox]');
    const n = await filas.count();
    const marcadas = async () => await m.locator('tr > td:first-child > input[type=checkbox]:checked').count();
    await maestra.check(); chk(await marcadas() === n && n >= 3, `${nombre}: al marcarla se marcan todas (${n})`);
    await filas.nth(1).uncheck();
    chk(await maestra.evaluate(e => e.indeterminate) && !(await maestra.isChecked()), `${nombre}: con una desmarcada queda «a medias»`);
    await filas.nth(1).check(); chk(await maestra.isChecked() && !(await maestra.evaluate(e => e.indeterminate)), `${nombre}: con todas marcadas vuelve a quedar marcada`);
    await maestra.uncheck(); chk(await marcadas() === 0, `${nombre}: al desmarcarla se quitan todas`);
    await p.keyboard.press('Escape'); await m.locator('button', { hasText: 'Cancelar' }).click().catch(() => {}); await p.waitForTimeout(300);
  };
  await p.goto(B + '?demo#/plan'); await p.waitForTimeout(2200);
  await probar('Plan › Traer del Lookahead', () => p.click('[data-a="traer"]'));
  await p.goto(B + '?demo#/lookahead'); await p.waitForTimeout(2200);
  await probar('Lookahead › Desde la cartera', () => p.click('[data-a="cartera"]'));
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2500);
  await probar('Backlog › Pasar al Lookahead', () => p.click('[data-a="pasar"]'));
  await probar('Backlog › Hecho esta semana', () => p.click('[data-a="hecho"]'));
  // Comprometer todas desde el Plan con la casilla maestra: se comprometen las 3 y nada más
  await p.goto(B + '?demo#/plan'); await p.waitForTimeout(2200);
  await p.click('[data-a="traer"]'); await p.waitForTimeout(600);
  const m = p.locator('.modal-fondo').last(); await m.locator('input[data-todas-las-filas]').check();
  await m.locator('.btn-primario').click(); await p.waitForTimeout(1800);
  const c = await p.evaluate(async () => { const { api } = await import('./js/data/api.js'); const r = await api.list('actividades', {}); return ['Act uno', 'Act dos', 'Act tres'].map(d => r.find(x => x.descripcion === d)?.comprometida); });
  chk(c.every(x => x === true), 'Plan: «Comprometer» con la casilla maestra compromete las tres actividades');
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
