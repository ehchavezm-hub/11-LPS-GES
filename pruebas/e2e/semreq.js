// Pedido 178: Backlog con «Sem. requerida» (semana ISO de la F. requerida, con el año si no es el actual) y «Pasar al LA en».
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
  const p = await (await b.newContext({ viewport: { width: 1800, height: 1000 }, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/fonts.g*/**', r => r.abort());
  const B = 'http://localhost:8099/';
  const fallas = []; const chk = (c, m) => { console.log((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas.push(m); };
  await p.goto(B + '?demo'); await p.evaluate(() => localStorage.clear());
  await p.goto(B + '?demo&x=1#/'); await p.waitForSelector('.usuarios-demo button'); await p.click('.usuarios-demo button:nth-child(1)'); await p.waitForTimeout(1200);
  // Fechas relativas a hoy: dentro de 4 semanas y dentro de 1 año (otro año)
  const esperado = await p.evaluate(async () => {
    const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js'); const u = await import('./js/core/util.js');
    const P = s.store.proyectos.find(x => !x.padre_id);
    const [G] = await api.insert('proyectos', { area_id: s.store.area.id, codigo: 'G-S', nombre_corto: 'LPS Gestión', estado: 'activo', padre_id: P.id });
    const f1 = u.sumarDias(u.lunes(), 28 + 1), f2 = u.sumarDias(u.lunes(), 364 + 2);
    for (const [d, f] of [['Item cercano', f1], ['Item otro año', f2]])
      await api.insert('cartera', { area_id: s.store.area.id, origen: 'interna', estado: 'abierta', responsable_id: s.store.usuario.id, proyecto_id: G.id, descripcion: d, f_requerida: f, extra: { prioridad: 'media' } });
    await s.cargarCatalogo(); s.seleccionarProyecto(G.id);
    const n = x => u.numeroSemana(x); const hoy = n(u.lunes()).anio;
    const fmt = x => `S-${String(n(x).semana).padStart(2, '0')} · ${n(x).anio}`;
    return { f1: fmt(f1), f2: fmt(f2), e1: fmt(u.sumarSemanas(u.lunes(f1), -1)) };
  });
  console.log('  esperado:', JSON.stringify(esperado));
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2500);
  const celda = (txt, campo) => p.locator('[data-grilla] .tabulator-row', { hasText: txt }).first().locator(`[tabulator-field="${campo}"]`).innerText();
  const s1 = (await celda('Item cercano', '_semreq')).trim(), s2 = (await celda('Item otro año', '_semreq')).trim(), e1 = (await celda('Item cercano', '_entra')).trim();
  console.log('  visto:', JSON.stringify({ s1, s2, e1 }));
  chk(s1 === esperado.f1, `Sem. requerida = semana de la fecha (${s1})`);
  chk(s2 === esperado.f2 && s2.includes('·'), `con el año siempre (${s2})`);
  chk(e1 === esperado.e1, `Pasar al LA en = 1 semana antes por defecto (${e1})`);
  const e2esp = await p.evaluate(async () => { const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js'); const u = await import('./js/core/util.js');
    await api.upsert('parametros', [{ area_id: s.store.area.id, clave: 'anticipacion_la', valor: 2 }], 'area_id,clave'); await s.cargarCatalogo();
    const c = (await api.list('cartera', {})).find(x => x.descripcion === 'Item cercano'); const n = u.numeroSemana(u.sumarSemanas(u.lunes(c.f_requerida), -2));
    return `S-${String(n.semana).padStart(2, '0')} · ${n.anio}`; });
  await p.goto(B + '?demo#/plan'); await p.waitForTimeout(1200); await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2500);
  const e2 = (await celda('Item cercano', '_entra')).trim();
  chk(e2 === e2esp, `con el parámetro en 2 semanas: ${e2}`);
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
