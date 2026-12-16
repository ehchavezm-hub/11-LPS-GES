// Prioridad de los ítems del Backlog y su color (pedido 180): la celda «Actividad» se pinta con el color de la prioridad,
// en el Backlog (prioridad del ítem) y en el Look Ahead / Plan semanal (prioridad del ítem del Backlog del que salió la
// actividad, por cartera_id). Las actividades que no vienen del Backlog quedan sin color.
import { api } from '../data/api.js';
import { store } from '../core/store.js';

export const PRIORIDADES = [{ value: 'alta', label: 'Alta', color: '#E15759' }, { value: 'media', label: 'Media', color: '#F28E2B' }, { value: 'baja', label: 'Baja', color: '#59A14F' }];
export const colorPrioridad = p => PRIORIDADES.find(x => x.value === p)?.color || null;

const prioridadDeItem = new Map();   // cartera.id → 'alta' | 'media' | 'baja'
/** Lee la prioridad de los ítems del Backlog de la empresa (solo id y extra). Si falla, las celdas quedan sin color. */
export async function cargarPrioridades() {
  try {
    const items = await api.list('cartera', { eq: { area_id: store.area.id }, select: 'id,extra' });
    prioridadDeItem.clear();
    for (const c of items) if (c.extra?.prioridad) prioridadDeItem.set(c.id, c.extra.prioridad);
  } catch { /* sin color */ }
}
/** Color de fondo de la celda «Actividad» de una actividad del Look Ahead o del Plan. */
export const colorActividad = a => (a?.cartera_id ? colorPrioridad(prioridadDeItem.get(a.cartera_id)) : null);
