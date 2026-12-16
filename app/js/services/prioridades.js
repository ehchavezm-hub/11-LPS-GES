// Prioridad y su color (pedidos 180 y 181): la celda «Actividad» se pinta con el color de la prioridad. En el Backlog es la del
// ítem; en el Look Ahead / Plan semanal, la propia de la actividad (columna «Prioridad», extra.prioridad) o, si no tiene, la del
// ítem del Backlog del que salió (por cartera_id). Sin prioridad, sin color.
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
/** Prioridad de una actividad: la suya (extra.prioridad, elegida en el Look Ahead / Plan) o, si no tiene, la del ítem del Backlog del que salió. */
export const prioridadActividad = a => a?._prioridad !== undefined ? (a._prioridad || null)
  : a?.extra?.prioridad || (a?.cartera_id ? prioridadDeItem.get(a.cartera_id) : null) || null;
/** Color de fondo de la celda «Actividad» de una actividad del Look Ahead o del Plan. */
export const colorActividad = a => colorPrioridad(prioridadActividad(a));
