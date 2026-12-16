// Pedido 180: la celda «Actividad» toma el color de la prioridad (solo el fondo; el texto sigue negro)
// en el Backlog, el Look Ahead y el Plan semanal (estos dos, según el ítem del Backlog del que salió la actividad).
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
  const negro = c => { const [r, g, bl] = rgb(c.texto); return r < 90 && g < 90 && bl < 90; };
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2500);
  const ba = await celda('Item alta'), bb = await celda('Item baja');
  console.log('  backlog:', JSON.stringify({ ba, bb }));
  chk(rojizo(ba) && negro(ba), 'Backlog: prioridad Alta → celda Actividad rojiza, texto oscuro');
  chk(verdoso(bb), 'Backlog: prioridad Baja → celda Actividad verdosa');
  await p.goto(B + '?demo#/lookahead'); await p.waitForTimeout(2500);
  const la = await celda('Act desde item alta'), ls = await celda('Act suelta');
  console.log('  look ahead:', JSON.stringify({ la, ls }));
  chk(rojizo(la) && negro(la), 'Look Ahead: actividad que salió de un ítem Alta → rojiza');
  chk(!rojizo(ls) && !verdoso(ls), 'Look Ahead: actividad sin ítem del Backlog → sin color');
  await p.goto(B + '?demo#/plan'); await p.waitForTimeout(2000);
  await p.evaluate(async () => { const s = await import('./js/core/store.js'); });
  const pl = await celda('Plan desde item alta').catch(() => null);
  console.log('  plan:', JSON.stringify(pl));
  chk(pl && rojizo(pl) && negro(pl), 'Plan semanal: misma actividad → rojiza');
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
