// Pedido 183: el filtro de Estado del Plan semanal y de Estado LA del Lookahead, con casillas (una o varias), como en el Backlog.
// Sin ninguna marcada se ven todas (aquí no hay filtro inicial).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
  const p = await (await b.newContext({ viewport: { width: 2200, height: 1000 }, serviceWorkers: 'block' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 4).join(' <- ')));
  await p.route('**/fonts.g*/**', r => r.abort());
  const B = 'http://localhost:8099/';
  const fallas = []; const chk = (c, m) => { console.log((c ? 'OK    ' : 'FALLA ') + m); if (!c) fallas.push(m); };
  await p.goto(B + '?demo'); await p.evaluate(() => localStorage.clear());
  await p.goto(B + '?demo&x=1#/'); await p.waitForSelector('.usuarios-demo button'); await p.click('.usuarios-demo button:nth-child(1)'); await p.waitForTimeout(1200);
  await p.evaluate(async () => {
    const { api } = await import('./js/data/api.js'); const s = await import('./js/core/store.js'); const u = await import('./js/core/util.js');
    const P = s.store.proyectos.find(x => !x.padre_id);
    const [G] = await api.insert('proyectos', { area_id: s.store.area.id, codigo: 'G-M', nombre_corto: 'LPS Gestión', estado: 'activo', padre_id: P.id });
    const a = s.store.area.id, yo = s.store.usuario.id, hoy = u.lunes(), la = s.semanasLookAhead()[0];
    const mk = (d, semana, extra) => ({ area_id: a, proyecto_id: G.id, semana, responsable_id: yo, descripcion: d, extra: {}, ...extra });
    await api.insert('actividades', [
      mk('Plan programado', hoy, { comprometida: true, estado: 'programado', estado_la: 'trasladada' }),
      mk('Plan completado', hoy, { comprometida: true, estado: 'completado', estado_la: 'trasladada' }),
      mk('Plan cancelado', hoy, { comprometida: true, estado: 'cancelado', estado_la: 'trasladada' }),
      mk('LA pendiente', la, { comprometida: false, estado: 'programado', estado_la: 'pendiente' }),
      mk('LA lista', la, { comprometida: false, estado: 'programado', estado_la: 'lista' }),
      mk('LA cancelada', la, { comprometida: false, estado: 'programado', estado_la: 'cancelada' })]);
    await s.cargarCatalogo(); s.seleccionarProyecto(G.id);
  });
  const visibles = async () => (await p.locator('[data-grilla] .tabulator-row').allInnerTexts()).join(' | ');
  const probar = async (ruta, campo, prefijo, claves) => {
    await p.goto(B + '?demo#/' + ruta); await p.waitForTimeout(2500);
    const boton = p.locator(`[data-grilla] .tabulator-col[tabulator-field="${campo}"] .filtro-multi`);
    const casilla = k => p.locator(`.filtro-multi-pop input[value="${k}"]`);
    chk(await boton.count() === 1, `${ruta}: la cabecera tiene el filtro con casillas`);
    let t = await visibles();
    chk(claves.every(k => t.includes(`${prefijo} ${k[1]}`)), `${ruta}: sin filtro se ven todas`);
    await boton.click(); await p.waitForTimeout(200);
    const ops = (await p.locator('.filtro-multi-pop label').allInnerTexts()).map(x => x.trim());
    console.log('  opciones:', ops.join(' | '));
    chk(ops.length >= 3 && (await p.locator('.filtro-multi-pop input[type=checkbox]').count()) === ops.length, `${ruta}: opciones con casilla (${ops.length})`);
    await casilla(claves[0][0]).check(); await p.waitForTimeout(500);
    t = await visibles(); chk(t.includes(`${prefijo} ${claves[0][1]}`) && !t.includes(`${prefijo} ${claves[1][1]}`) && !t.includes(`${prefijo} ${claves[2][1]}`), `${ruta}: una casilla → solo esa`);
    await casilla(claves[2][0]).check(); await p.waitForTimeout(500);
    t = await visibles(); chk(t.includes(`${prefijo} ${claves[0][1]}`) && t.includes(`${prefijo} ${claves[2][1]}`) && !t.includes(`${prefijo} ${claves[1][1]}`), `${ruta}: dos casillas → esas dos`);
    chk((await boton.innerText()).includes(','), `${ruta}: el botón resume lo marcado`);
    await casilla(claves[0][0]).uncheck(); await casilla(claves[2][0]).uncheck(); await p.waitForTimeout(500);
    t = await visibles(); chk(claves.every(k => t.includes(`${prefijo} ${k[1]}`)), `${ruta}: sin ninguna marcada, se ven todas`);
    await p.keyboard.press('Escape');
  };
  await probar('plan', 'estado', 'Plan', [['programado', 'programado'], ['completado', 'completado'], ['cancelado', 'cancelado']]);
  await probar('lookahead', 'estado_la', 'LA', [['pendiente', 'pendiente'], ['lista', 'lista'], ['cancelada', 'cancelada']]);
  chk(!errs.length, 'sin errores de página ' + errs.join(' / '));
  await b.close(); console.log(fallas.length ? `FALLAS: ${fallas.length}` : 'SIN ERRORES'); process.exit(fallas.length ? 1 : 0);
})();
