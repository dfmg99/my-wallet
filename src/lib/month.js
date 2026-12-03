// Meses como 'YYYY-MM'. Cada movimiento cuenta en su `month` (los fijos: el mes que cubren)
// o, si no tiene, en el mes de su fecha.

const pad = n => String(n).padStart(2, '0');

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const ymOf = date => date.slice(0, 7);
export const currentYm = () => ymOf(todayStr());

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function daysIn(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

// Día del mes, recortado a meses cortos (un fijo del 31 cae el 28 en febrero)
export const dateIn = (ym, day) => `${ym}-${pad(Math.min(day || 1, daysIn(ym)))}`;

export const monthOfTx = t => t.month || ymOf(t.date);

export const ruleActiveIn = (r, ym) => r.start <= ym && (!r.end || ym <= r.end);

// Movimientos del mes + los fijos que aún no se han registrado ese mes (virtuales, pendientes)
export function itemsForMonth(transactions, rules, ym) {
  const real = transactions.filter(t => monthOfTx(t) === ym);
  const done = new Set(real.filter(t => t.ruleId).map(t => t.ruleId));
  const virtual = rules
    .filter(r => ruleActiveIn(r, ym) && !done.has(r.id))
    .map(r => ({
      id: `v:${r.id}:${ym}`, virtual: true, ruleId: r.id, month: ym,
      type: r.type, desc: r.desc, cat: r.cat, amount: r.amount,
      date: dateIn(ym, r.day), status: 'pending',
    }));
  return [...real, ...virtual];
}

export function totals(items) {
  const t = { cobrado: 0, porCobrar: 0, pagado: 0, porPagar: 0 };
  for (const i of items) {
    if (i.status === 'skipped') continue;
    const k = i.type === 'income'
      ? (i.status === 'pending' ? 'porCobrar' : 'cobrado')
      : (i.status === 'pending' ? 'porPagar' : 'pagado');
    t[k] += Number(i.amount) || 0;
  }
  t.ingresos = t.cobrado + t.porCobrar;
  t.gastos   = t.pagado + t.porPagar;
  t.saldo    = t.cobrado - t.pagado;     // lo que de verdad entró menos lo que salió
  t.cierre   = t.ingresos - t.gastos;    // si se cobra y se paga todo
  return t;
}

// Saldo de todo lo cobrado/pagado antes de este mes
export function carryBefore(transactions, ym) {
  let s = 0;
  for (const t of transactions) {
    if (t.status !== 'done' || monthOfTx(t) >= ym) continue;
    s += t.type === 'income' ? Number(t.amount) : -Number(t.amount);
  }
  return s;
}

// Todo lo pendiente hasta `uptoYm` (incluido): movimientos pendientes y fijos sin registrar
export function pendingItems(transactions, rules, uptoYm) {
  const starts = rules.map(r => r.start).concat(transactions.filter(t => t.status === 'pending').map(monthOfTx));
  if (!starts.length) return [];
  let ym = starts.reduce((a, b) => (a < b ? a : b));
  const out = [];
  for (let guard = 0; ym <= uptoYm && guard < 240; ym = addMonths(ym, 1), guard++) {
    out.push(...itemsForMonth(transactions, rules, ym).filter(i => i.status === 'pending'));
  }
  // Pendientes con fecha futura también cuentan (ej. "Juan me debe" anotado para el próximo mes)
  out.push(...transactions.filter(t => t.status === 'pending' && monthOfTx(t) > uptoYm));
  return out;
}

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const monthLabel = ym => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const monthShort = ym => `${MONTHS_SHORT[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;
export const dayLabel = date => `${Number(date.slice(8, 10))} ${MONTHS_SHORT[Number(date.slice(5, 7)) - 1]}`;

export function money(n, sign = false) {
  const v = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? '−' : sign && n > 0 ? '+' : '') + '$' + v;
}
