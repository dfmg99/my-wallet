// Fijos mensuales: cada regla genera un movimiento pendiente por mes
// (desde su mes de inicio hasta el mes que se está viendo) hasta que se marque pagado/cobrado.
// Regla: { id, type, desc, amount, cat, day, start: 'YYYY-MM', end: 'YYYY-MM'|null, skip: ['YYYY-MM'] }

const pad = n => String(n).padStart(2, '0');

export const ymOf = date => date.slice(0, 7);
export const currentYm = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

function dateIn(ym, day) {
  const [y, m] = ym.split('-').map(Number);
  return `${ym}-${pad(Math.min(day || 1, new Date(y, m, 0).getDate()))}`;
}

// Devuelve la lista con los movimientos de fijos que falten hasta `uptoYm` (la misma lista si no falta ninguno)
export function withRecurring(txs, rules, uptoYm, newId) {
  const have = new Set(txs.filter(t => t.ruleId).map(t => `${t.ruleId}|${t.month}`));
  const add = [];
  for (const r of rules || []) {
    const last = r.end && r.end < uptoYm ? r.end : uptoYm;
    for (let ym = r.start, guard = 0; ym <= last && guard < 240; ym = addMonths(ym, 1), guard++) {
      if (have.has(`${r.id}|${ym}`) || (r.skip || []).includes(ym)) continue;
      add.push({
        id: newId(), type: r.type, desc: r.desc, amount: Number(r.amount), cat: r.cat,
        date: dateIn(ym, r.day), status: 'pending', method: '', ruleId: r.id, month: ym,
      });
    }
  }
  return add.length ? [...add, ...txs] : txs;
}
