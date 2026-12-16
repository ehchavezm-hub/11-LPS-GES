// Pedido 182: filtro por estado en el Backlog. Por defecto solo «En backlog»; se pueden marcar los otros estados;
// pasar un ítem al Look Ahead lo saca de la vista; los ítems siguen en la base (solo es un filtro de vista).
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
    const [G] = await api.insert('proyectos', { area_id: s.store.area.id, codigo: 'G-E', nombre_corto: 'LPS Gestión', estado: 'activo', padre_id: P.id });
    const a = s.store.area.id, yo = s.store.usuario.id, f = u.sumarDias(u.lunes(), 14), sem = s.semanasLookAhead()[0];
    const mk = async d => (await api.insert('cartera', { area_id: a, origen: 'interna', estado: 'abierta', responsable_id: yo, proyecto_id: G.id, descripcion: d, f_requerida: f, extra: { prioridad: 'media', hh_estimadas: 2 } }))[0];
    const pend = await mk('Item pendiente'), enla = await mk('Item en LA'), hecho = await mk('Item hecho'), pasar = await mk('Item por pasar');
    await api.insert('actividades', [
      { area_id: a, proyecto_id: G.id, semana: sem, responsable_id: yo, descripcion: 'Act LA', cartera_id: enla.id, estado: 'programado', estado_la: 'pendiente', extra: {} },
      { area_id: a, proyecto_id: G.id, semana: sem, responsable_id: yo, descripcion: 'Act hecha', cartera_id: hecho.id, estado: 'completado', comprometida: true, estado_la: 'trasladada', extra: {} }]);
    await s.cargarCatalogo(); s.seleccionarProyecto(G.id);
    return { pasar: pasar.id, total: (await api.list('cartera', {})).length };
  });
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2500);
  const visibles = async () => (await p.locator('[data-grilla] .tabulator-row').allInnerTexts()).join(' | ');
  let t = await visibles();
  chk(t.includes('Item pendiente') && t.includes('Item por pasar') && !t.includes('Item en LA') && !t.includes('Item hecho'), 'por defecto solo se ven los «En backlog»');
  const marcadas = await p.locator('[data-est]').evaluateAll(es => es.map(e => e.dataset.est + ':' + e.checked));
  console.log('  casillas:', marcadas.join(' '));
  chk(marcadas.join() === 'backlog:true,la:false,completada:false', 'casillas: solo «En backlog» marcada');
  const nums = await p.locator('.chip-estado .nota').allInnerTexts();
  chk(nums.join() === '2,1,1', `cada estado muestra cuántos ítems tiene (${nums.join(',')})`);
  // Marcar «Completada» y «En Look Ahead»
  await p.locator('[data-est="completada"]').check(); await p.waitForTimeout(800);
  t = await visibles(); chk(t.includes('Item hecho') && !t.includes('Item en LA'), 'al marcar «Completada» aparece el ítem completado');
  await p.locator('[data-est="la"]').check(); await p.waitForTimeout(800);
  t = await visibles(); chk(['Item pendiente', 'Item en LA', 'Item hecho', 'Item por pasar'].every(x => t.includes(x)), 'con los tres estados se ven todos');
  // Se recuerda al volver a abrir la pantalla
  await p.goto(B + '?demo#/plan'); await p.waitForTimeout(800); await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2200);
  chk((await p.locator('[data-est]:checked').count()) === 3, 'la elección se recuerda');
  // Dejar solo «En backlog» y pasar un ítem al Look Ahead: sale de la vista
  await p.locator('[data-est="la"]').uncheck(); await p.locator('[data-est="completada"]').uncheck(); await p.waitForTimeout(800);
  await p.click('[data-a="pasar"]'); await p.waitForTimeout(600);
  const m = p.locator('.modal-fondo').last(); await m.locator(`input[type=checkbox][value="${ids.pasar}"]`).check();
  await m.locator('.btn-primario').click(); await p.waitForTimeout(2000);
  t = await visibles(); chk(!t.includes('Item por pasar') && t.includes('Item pendiente'), 'al pasarlo al Look Ahead, el ítem sale de la vista');
  await p.locator('[data-est="la"]').check(); await p.waitForTimeout(800);
  t = await visibles(); chk(t.includes('Item por pasar'), 'y aparece al marcar «En Look Ahead»');
  const fin = await p.evaluate(async () => (await (await import('./js/data/api.js')).api.list('cartera', {})).length);
  chk(fin === ids.total, `ningún ítem se borró (${fin} de ${ids.total})`);
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
