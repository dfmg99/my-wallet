import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { itemsForMonth, totals, addMonths, monthShort, money } from '../lib/month';
import ItemRow from '../components/ItemRow';

const strip = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function groupSum(items, key) {
  const m = {};
  for (const i of items) m[key(i)] = (m[key(i)] || 0) + Number(i.amount);
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

function ShareTable({ title, rows, total, cls }) {
  return (
    <div className="card">
      <div className="card-h"><h2>{title}</h2><span className="side">incluye pendientes</span></div>
      {rows.length === 0 ? <div className="empty">Sin movimientos.</div> : (
        <table className="t">
          <tbody>
            {rows.map(([name, v]) => (
              <tr key={name}>
                <td>
                  <div style={{ fontWeight: 500 }}>{name}</div>
                  <div className="bar" style={{ marginTop: 5 }}><i style={{ width: (total ? (v / total) * 100 : 0) + '%', background: cls === 'pos' ? 'var(--green)' : 'var(--accent)' }} /></div>
                </td>
                <td className="muted" style={{ width: 52 }}>{total ? Math.round((v / total) * 100) : 0}%</td>
                <td style={{ width: 110 }} className={cls}>{money(v)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td>Total</td><td /><td className={cls}>{money(total)}</td></tr></tfoot>
        </table>
      )}
    </div>
  );
}

export default function SummaryPage({ onOpen, notify }) {
  const { transactions, rules, viewYm, toggleStatus } = useApp();
  const [q, setQ] = useState('');

  const items = useMemo(() => itemsForMonth(transactions, rules, viewYm).filter(i => i.status !== 'skipped'), [transactions, rules, viewYm]);
  const exp = items.filter(i => i.type === 'expense');
  const inc = items.filter(i => i.type === 'income');

  const history = useMemo(() => Array.from({ length: 6 }, (_, k) => {
    const ym = addMonths(viewYm, k - 5);
    return { ym, ...totals(itemsForMonth(transactions, rules, ym)) };
  }), [transactions, rules, viewYm]);
  const hIn = history.reduce((s, h) => s + h.cobrado, 0);
  const hOut = history.reduce((s, h) => s + h.pagado, 0);

  const results = useMemo(() => {
    const k = strip(q.trim());
    if (!k) return [];
    return transactions.filter(t => strip(`${t.desc} ${t.cat}`).includes(k)).sort((a, b) => b.date.localeCompare(a.date));
  }, [q, transactions]);
  const rIn = results.filter(r => r.type === 'income' && r.status === 'done').reduce((s, r) => s + Number(r.amount), 0);
  const rOut = results.filter(r => r.type === 'expense' && r.status === 'done').reduce((s, r) => s + Number(r.amount), 0);

  function toggle(item) { toggleStatus(item); notify('Estado cambiado'); }

  return (
    <>
      <div className="search">
        <Search size={16} />
        <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar en todos los movimientos" aria-label="Buscar" />
      </div>

      {q.trim() ? (
        <div className="card">
          <div className="card-h"><h2>Resultados</h2><span className="side">{results.length}</span></div>
          {results.length === 0 && <div className="empty">No hay movimientos con “{q.trim()}”.</div>}
          {results.slice(0, 50).map(i => <ItemRow key={i.id} item={i} onToggle={toggle} onOpen={onOpen} showMonth />)}
          {results.length > 50 && <div className="empty">Se muestran 50 de {results.length}. Escribe algo más preciso.</div>}
          {results.length > 0 && (
            <div className="total"><span>Total (cobrado / pagado)</span><span className="num"><span className="pos">+{money(rIn)}</span> · {money(rOut)}</span></div>
          )}
        </div>
      ) : (
        <>
          <ShareTable title="Gastos por categoría" rows={groupSum(exp, i => i.cat || 'Otros')} total={exp.reduce((s, i) => s + Number(i.amount), 0)} cls="" />
          <ShareTable title="Ingresos por origen" rows={groupSum(inc, i => i.desc || i.cat || 'Ingreso')} total={inc.reduce((s, i) => s + Number(i.amount), 0)} cls="pos" />
          <div className="card">
            <div className="card-h"><h2>Últimos 6 meses</h2><span className="side">cobrado y pagado</span></div>
            <table className="t compact">
              <thead><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th><th>Saldo</th></tr></thead>
              <tbody>
                {history.map(h => (
                  <tr key={h.ym} style={h.ym === viewYm ? { fontWeight: 600 } : undefined}>
                    <td>{monthShort(h.ym)}</td>
                    <td className="pos">{money(h.cobrado)}</td>
                    <td>{money(h.pagado)}</td>
                    <td className={h.saldo < 0 ? 'neg' : ''}>{money(h.saldo)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td>Total</td><td className="pos">{money(hIn)}</td><td>{money(hOut)}</td><td className={hIn - hOut < 0 ? 'neg' : ''}>{money(hIn - hOut)}</td></tr></tfoot>
            </table>
          </div>
        </>
      )}
    </>
  );
}
