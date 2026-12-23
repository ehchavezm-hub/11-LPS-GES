// Pedido 180: la celda «Actividad» toma el color de la prioridad (solo el fondo; el texto sigue negro)
// en el Backlog, el Lookahead y el Plan semanal (estos dos, según la prioridad propia de la actividad o, si no tiene,
// la del ítem del Backlog del que salió). Pedido 181: la prioridad propia se elige en la columna «Prioridad».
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
  await p.evaluate(async () => {
    const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js'); const u = await import('./js/core/util.js');
    const P = s.store.proyectos.find(x => !x.padre_id);
    const [G] = await api.insert('proyectos', { area_id: s.store.area.id, codigo: 'G-C', nombre_corto: 'LPS Gestión', estado: 'activo', padre_id: P.id });
    const yo = s.store.usuario.id, a = s.store.area.id;
    const [alta] = await api.insert('cartera', { area_id: a, origen: 'interna', estado: 'en_proceso', responsable_id: yo, proyecto_id: G.id, descripcion: 'Item alta', f_requerida: u.sumarDias(u.lunes(), 14), extra: { prioridad: 'alta' } });
    await api.insert('cartera', { area_id: a, origen: 'interna', estado: 'abierta', responsable_id: yo, proyecto_id: G.id, descripcion: 'Item baja', f_requerida: u.sumarDias(u.lunes(), 14), extra: { prioridad: 'baja' } });
    const sem = s.semanasLookAhead()[0];
    await api.insert('actividades', [
      { area_id: a, proyecto_id: G.id, semana: sem, responsable_id: yo, descripcion: 'Act desde item alta', cartera_id: alta.id, comprometida: true, estado_la: 'trasladada', extra: {} },
      { area_id: a, proyecto_id: G.id, semana: sem, responsable_id: yo, descripcion: 'Act suelta', comprometida: true, estado_la: 'trasladada', extra: {} },
      { area_id: a, proyecto_id: G.id, semana: u.lunes(), responsable_id: yo, descripcion: 'Plan desde item alta', cartera_id: alta.id, comprometida: true, estado_la: 'trasladada', extra: {} }]);
    await s.cargarCatalogo(); s.seleccionarProyecto(G.id);
    window.__sem = sem;
  });
  const celda = async txt => p.locator('[data-grilla] .tabulator-row', { hasText: txt }).first().locator('[tabulator-field="descripcion"]')
    .evaluate(e => ({ fondo: getComputedStyle(e).backgroundColor, texto: getComputedStyle(e).color }));
  // El navegador puede dar rgb(…) o color(srgb 0–1 …): se normaliza a 0–255
  const rgb = t => { const n = (t.match(/[\d.]+/g) || []).map(Number); return t.startsWith('color(') ? n.slice(0, 3).map(x => x * 255) : n.slice(0, 3); };
  const vacio = t => /rgba\(0, 0, 0, 0\)|transparent/.test(t);
  const rojizo = c => { if (vacio(c.fondo)) return false; const [r, g, bl] = rgb(c.fondo); return r > g + 20 && r > bl + 20; };
  const verdoso = c => { if (vacio(c.fondo)) return false; const [r, g, bl] = rgb(c.fondo); return g > r + 10 && g > bl; };
  const blanco = c => { const [r, g, bl] = rgb(c.texto); return r > 235 && g > 235 && bl > 235; };
  const negro = c => { const [r, g, bl] = rgb(c.texto); return r < 90 && g < 90 && bl < 90; };
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2500);
  for (const btn of await p.locator('.tabulator-col[tabulator-field="_estado"] .filtro-multi').all()) {   // pedido 182: ver todos los estados (ambas grillas)
    await btn.click(); await p.waitForTimeout(150); await p.locator('.filtro-multi-pop input[value="backlog"]').uncheck(); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  }
  await p.waitForTimeout(400);
  const ba = await celda('Item alta'), bb = await celda('Item baja');
  console.log('  backlog:', JSON.stringify({ ba, bb }));
  chk(rojizo(ba) && blanco(ba), 'Backlog: prioridad Alta → celda Actividad roja, letras blancas');
  chk(verdoso(bb) && negro(bb), 'Backlog: prioridad Baja → celda Actividad verdosa, letras negras');
  await p.goto(B + '?demo#/lookahead'); await p.waitForTimeout(2500);
  // Al editar la celda roja, el editor se ve normal (negro sobre blanco)
  await p.locator('[data-grilla] .tabulator-row', { hasText: 'Act desde item alta' }).first().locator('[tabulator-field="descripcion"]').dblclick(); await p.waitForTimeout(500);
  const edit = await p.evaluate(() => { const e = document.querySelector('.tabulator-cell.tabulator-editing'); return e && { fondo: getComputedStyle(e).backgroundColor, texto: getComputedStyle(e).color }; });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('  editando:', JSON.stringify(edit));
  chk(!!edit && edit.fondo === 'rgb(255, 255, 255)' && negro(edit), 'al editar la celda roja, el editor se ve normal (negro sobre blanco)');
  const la = await celda('Act desde item alta'), ls = await celda('Act suelta');
  console.log('  look ahead:', JSON.stringify({ la, ls }));
  chk(rojizo(la) && blanco(la), 'Lookahead: actividad que salió de un ítem Alta → roja, letras blancas');
  chk(!rojizo(ls) && !verdoso(ls), 'Lookahead: actividad sin ítem del Backlog → sin color');
  // Pedido 181: prioridad propia (extra.prioridad) en una actividad que no viene del Backlog, y elegirla desde la columna
  const lm = await p.evaluate(async () => { const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js');
    const [x] = await api.insert('actividades', { area_id: s.store.area.id, proyecto_id: s.store.proyectoSel, semana: s.semanasLookAhead()[0], responsable_id: s.store.usuario.id,
      descripcion: 'Act con prioridad propia', comprometida: true, estado_la: 'trasladada', extra: { prioridad: 'media' } }); return x.id; });
  await p.goto(B + '?demo#/lookahead'); await p.waitForTimeout(2500);
  const pm = await celda('Act con prioridad propia');
  const naranja = c => { if (vacio(c.fondo)) return false; const [r, g, bl] = rgb(c.fondo); return r > g && g - bl > 12 && r - bl > 25; };
  chk(naranja(pm), 'Lookahead: prioridad propia Media → celda naranja');
  const fila = p.locator('[data-grilla] .tabulator-row', { hasText: 'Act suelta' }).first();
  chk(await fila.locator('[tabulator-field="_prioridad"]').count() === 1, 'Lookahead: columna «Prioridad» presente');
  await fila.locator('[tabulator-field="_prioridad"]').dblclick(); await p.waitForTimeout(400);
  await p.locator('.tabulator-edit-list-item', { hasText: 'Baja' }).first().click(); await p.waitForTimeout(1500);
  const cs = await celda('Act suelta');
  const guardada = await p.evaluate(async () => { const { api } = await import('./js/data/api.js'); return (await api.list('actividades', {})).find(x => x.descripcion === 'Act suelta')?.extra?.prioridad; });
  console.log('  elegida:', JSON.stringify({ cs, guardada }));
  chk(verdoso(cs) && guardada === 'baja', 'al elegir «Baja» en la columna: celda verde y guardada en la actividad');
  await p.goto(B + '?demo#/plan'); await p.waitForTimeout(2000);
  await p.evaluate(async () => { const s = await import('./js/core/store.js'); });
  const pl = await celda('Plan desde item alta').catch(() => null);
  console.log('  plan:', JSON.stringify(pl));
  chk(pl && rojizo(pl) && blanco(pl), 'Plan semanal: misma actividad → roja, letras blancas');
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
