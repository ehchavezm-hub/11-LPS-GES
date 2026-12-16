// Pedido 177: «✔ Hecho esta semana» en el Backlog: un paso para registrar lo ya hecho, y que cuente en el PAC.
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
    const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js');
    const P = s.store.proyectos.find(x => !x.padre_id);
    const [G] = await api.insert('proyectos', { area_id: s.store.area.id, codigo: 'G-H', nombre_corto: 'LPS Gestión', estado: 'activo', padre_id: P.id });
    const [c] = await api.insert('cartera', { area_id: s.store.area.id, origen: 'interna', estado: 'abierta', responsable_id: s.store.usuario.id, proyecto_id: G.id,
      descripcion: 'Taller de lecciones aprendidas', extra: { prioridad: 'media', hh_estimadas: 6 } });
    await s.cargarCatalogo(); s.seleccionarProyecto(G.id);
    return { G: G.id, c: c.id, acts: (await api.list('actividades', {})).length };
  });
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2200);
  chk(await p.locator('[data-a="hecho"]').count() === 1, 'botón «✔ Hecho esta semana» en el Backlog');
  // Clic derecho en el ítem → «Hecho esta semana»
  await p.locator('.tabulator-row', { hasText: 'Taller de lecciones aprendidas' }).first().click({ button: 'right' }); await p.waitForTimeout(400);
  await p.locator('.tabulator-menu-item', { hasText: 'Hecho esta semana' }).first().click(); await p.waitForTimeout(600);
  const modal = p.locator('.modal-fondo').last();
  chk(await modal.locator(`input[type=checkbox][value="${ids.c}"]`).isChecked(), 'el ítem del clic derecho viene marcado');
  await modal.locator(`[data-hh="${ids.c}"]`).fill('5');
  await modal.locator('.btn-primario').click(); await p.waitForTimeout(1800);
  const r = await p.evaluate(async (ids) => {
    const { api } = await import('./js/data/api.js'); const u = await import('./js/core/util.js');
    const acts = await api.list('actividades', {}); const a = acts.find(x => x.cartera_id === ids.c);
    return { total: acts.length, a: a && { semana: a.semana, lunes: u.lunes(), comprometida: a.comprometida, estado: a.estado, estado_la: a.estado_la, hh_real: a.hh_real,
      hh: ['lu', 'ma', 'mi', 'ju', 'vi', 'sa', 'do'].reduce((s, d) => s + (Number(a['hh_' + d]) || 0), 0), proyecto_id: a.proyecto_id } };
  }, ids);
  console.log('  actividad creada:', JSON.stringify(r.a));
  chk(r.total === ids.acts + 1, 'crea una sola actividad');
  chk(r.a && r.a.semana === r.a.lunes && r.a.comprometida === true && r.a.estado === 'completado' && r.a.estado_la === 'trasladada', 'en el Plan de esta semana, comprometida y completada');
  chk(r.a && Number(r.a.hh_real) === 5 && r.a.hh === 5 && r.a.proyecto_id === ids.G, 'con las HH indicadas y en su Grupo LPS');
  for (const btn of await p.locator('.tabulator-col[tabulator-field="_estado"] .filtro-multi').all()) {   // pedido 182: ver todos los estados (ambas grillas)
    await btn.click(); await p.waitForTimeout(150); await p.locator('.filtro-multi-pop input[value="backlog"]').uncheck(); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  }
  await p.waitForTimeout(400);
  const estadoTxt = await p.locator('.tabulator-row', { hasText: 'Taller de lecciones aprendidas' }).first().innerText();
  chk(/Completada/.test(estadoTxt), 'en el Backlog el ítem queda «Completada»');
  // Cuenta en el Plan semanal
  await p.goto(B + '?demo#/plan'); await p.waitForTimeout(2200);
  const t = await p.locator('[data-grilla] .tabulator-row').allInnerTexts();
  chk(t.some(x => x.includes('Taller de lecciones aprendidas')), 'aparece en el Plan semanal (cuenta en el PAC)');
  // «Pasar al Look Ahead» sigue igual (comparte el mismo código): crea la actividad sin comprometer, con sus HH
  const c2 = await p.evaluate(async () => { const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js');
    const [c] = await api.insert('cartera', { area_id: s.store.area.id, origen: 'interna', estado: 'abierta', responsable_id: s.store.usuario.id, proyecto_id: s.store.proyectoSel,
      descripcion: 'Revisar entregables', extra: { prioridad: 'media', hh_estimadas: 4 } }); return c.id; });
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2200);
  await p.click('[data-a="pasar"]'); await p.waitForTimeout(600);
  const m2 = p.locator('.modal-fondo').last(); await m2.locator(`input[type=checkbox][value="${c2}"]`).check();
  await m2.locator('.btn-primario').click(); await p.waitForTimeout(1800);
  const a2 = await p.evaluate(async (c2) => { const { api } = await import('./js/data/api.js'); const a = (await api.list('actividades', {})).find(x => x.cartera_id === c2);
    return a && { comprometida: a.comprometida, estado: a.estado, estado_la: a.estado_la, hh: ['lu', 'ma', 'mi', 'ju', 'vi', 'sa', 'do'].reduce((s, d) => s + (Number(a['hh_' + d]) || 0), 0) }; }, c2);
  console.log('  pasar al LA:', JSON.stringify(a2));
  chk(a2 && a2.comprometida === false && a2.estado === 'programado' && a2.estado_la === 'pendiente' && a2.hh === 4, '«Pasar al Look Ahead» sigue igual');
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
