// Pedido 182: filtro por Estado en la cabecera del Backlog, con casillas para elegir uno o varios. Al abrir viene marcado
// «En backlog»; se pueden ver los otros estados; pasar un ítem al Look Ahead lo saca de la vista; no se borra nada.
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
    await mk('Item pendiente'); const enla = await mk('Item en LA'), hecho = await mk('Item hecho'), pasar = await mk('Item por pasar');
    await api.insert('actividades', [
      { area_id: a, proyecto_id: G.id, semana: sem, responsable_id: yo, descripcion: 'Act LA', cartera_id: enla.id, estado: 'programado', estado_la: 'pendiente', extra: {} },
      { area_id: a, proyecto_id: G.id, semana: sem, responsable_id: yo, descripcion: 'Act hecha', cartera_id: hecho.id, estado: 'completado', comprometida: true, estado_la: 'trasladada', extra: {} }]);
    await s.cargarCatalogo(); s.seleccionarProyecto(G.id);
    return { pasar: pasar.id, total: (await api.list('cartera', {})).length };
  });
  await p.goto(B + '?demo#/backlog'); await p.waitForTimeout(2500);
  const visibles = async () => (await p.locator('[data-grilla] .tabulator-row').allInnerTexts()).join(' | ');
  const boton = p.locator('[data-grilla] .tabulator-col[tabulator-field="_estado"] .filtro-multi');
  const casilla = k => p.locator(`.filtro-multi-pop input[value="${k}"]`);
  const abrir = async () => { if (!(await p.locator('.filtro-multi-pop').count())) { await boton.click(); await p.waitForTimeout(200); } };
  const cerrar = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(200); };
  chk(await boton.count() === 1, 'la cabecera «Estado» tiene un filtro');
  chk((await boton.innerText()).includes('En backlog'), 'al abrir muestra «En backlog»');
  await abrir();
  const opciones = await p.locator('.filtro-multi-pop label').allInnerTexts();
  console.log('  opciones:', opciones.join(' | '));
  chk(opciones.map(x => x.trim()).join('|') === 'En backlog|En Look Ahead|Completada', 'opciones con casilla: En backlog, En Look Ahead, Completada');
  chk(await casilla('backlog').isChecked() && !(await casilla('la').isChecked()) && !(await casilla('completada').isChecked()), 'viene marcada solo «En backlog»');
  let t = await visibles();
  chk(t.includes('Item pendiente') && t.includes('Item por pasar') && !t.includes('Item en LA') && !t.includes('Item hecho'), 'por defecto solo se ven los «En backlog»');
  // Varias a la vez
  await casilla('completada').check(); await p.waitForTimeout(600);
  t = await visibles(); chk(t.includes('Item pendiente') && t.includes('Item hecho') && !t.includes('Item en LA'), 'marcar «Completada» además de «En backlog»: se ven ambos');
  await casilla('la').check(); await p.waitForTimeout(600);
  t = await visibles(); chk(['Item pendiente', 'Item en LA', 'Item hecho', 'Item por pasar'].every(x => t.includes(x)), 'con las tres marcadas se ven todos');
  // Solo una
  await casilla('backlog').uncheck(); await casilla('la').uncheck(); await p.waitForTimeout(600);
  t = await visibles(); chk(t.includes('Item hecho') && !t.includes('Item pendiente') && !t.includes('Item en LA'), 'solo «Completada»: se ven solo los completados');
  // Ninguna = sin filtro
  await casilla('completada').uncheck(); await p.waitForTimeout(600);
  t = await visibles(); chk(['Item pendiente', 'Item en LA', 'Item hecho', 'Item por pasar'].every(x => t.includes(x)), 'sin ninguna marcada: sin filtro (se ven todos)');
  chk((await boton.innerText()).includes('—'), 'el botón muestra «—» sin filtro');
  // Volver a «En backlog» y pasar un ítem al Look Ahead: sale de la vista
  await casilla('backlog').check(); await p.waitForTimeout(600); await cerrar();
  chk((await boton.innerText()).includes('En backlog'), 'el botón vuelve a mostrar «En backlog»');
  await p.click('[data-a="pasar"]'); await p.waitForTimeout(600);
  const m = p.locator('.modal-fondo').last(); await m.locator(`input[type=checkbox][value="${ids.pasar}"]`).check();
  await m.locator('.btn-primario').click(); await p.waitForTimeout(2000);
  t = await visibles(); chk(!t.includes('Item por pasar') && t.includes('Item pendiente'), 'al pasarlo al Look Ahead, el ítem sale de la vista');
  await abrir(); await casilla('la').check(); await p.waitForTimeout(600); await cerrar();
  t = await visibles(); chk(t.includes('Item por pasar') && t.includes('Item pendiente'), 'y aparece al marcar «En Look Ahead»');
  const fin = await p.evaluate(async () => (await (await import('./js/data/api.js')).api.list('cartera', {})).length);
  chk(fin === ids.total, `ningún ítem se borró (${fin} de ${ids.total})`);
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
