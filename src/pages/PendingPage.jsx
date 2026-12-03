import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { pendingItems, currentYm, money } from '../lib/month';
import ItemRow from '../components/ItemRow';

const sum = list => list.reduce((s, i) => s + Number(i.amount), 0);

// Me deben: agrupado por persona (la descripción del ingreso). Debo: lista simple.
export default function PendingPage({ onOpen, notify }) {
  const { transactions, rules, toggleStatus } = useApp();
  const pending = useMemo(() => pendingItems(transactions, rules, currentYm()), [transactions, rules]);
  const [open, setOpen] = useState({});

  const owedToMe = pending.filter(i => i.type === 'income');
  const iOwe = pending.filter(i => i.type === 'expense').sort((a, b) => a.date.localeCompare(b.date));

  const groups = Object.values(owedToMe.reduce((acc, i) => {
    const name = i.desc || 'Sin nombre';
    (acc[name] ||= { name, items: [] }).items.push(i);
    return acc;
  }, {})).map(g => ({ ...g, total: sum(g.items), items: g.items.sort((a, b) => a.date.localeCompare(b.date)) }))
    .sort((a, b) => b.total - a.total);

  function toggle(item) {
    toggleStatus(item);
    notify(item.type === 'income' ? `Cobrado: ${item.desc || 'ingreso'} ${money(Number(item.amount))}` : `Pagado: ${item.desc || 'gasto'} ${money(Number(item.amount))}`);
  }

  return (
    <>
      <div className="card hero">
        <div className="grid2">
          <div>
            <div className="hero-label">Me deben</div>
            <div className={`hero-num num ${owedToMe.length ? 'debt' : ''}`} style={{ marginBottom: 0, fontSize: 26 }}>{money(sum(owedToMe))}</div>
          </div>
          <div>
            <div className="hero-label">Debo</div>
            <div className={`hero-num num ${iOwe.length ? 'debt' : ''}`} style={{ marginBottom: 0, fontSize: 26 }}>{money(sum(iOwe))}</div>
          </div>
        </div>
        <div className="hint">Incluye meses anteriores. Toca el círculo cuando te paguen o pagues.</div>
      </div>

      <div className="card">
        <div className="card-h"><h2>Me deben</h2><span className="side">{groups.length} {groups.length === 1 ? 'persona' : 'personas'}</span></div>
        {groups.length === 0 && <div className="empty">Nadie te debe. Todo cobrado.</div>}
        {groups.map(g => (
          <div key={g.name}>
            <button type="button" className="row" onClick={() => setOpen(o => ({ ...o, [g.name]: !o[g.name] }))}>
              {open[g.name] ? <ChevronDown size={18} className="muted" /> : <ChevronRight size={18} className="muted" />}
              <div className="row-main">
                <div className="row-title">{g.name}</div>
                <div className="row-sub">{g.items.length} {g.items.length === 1 ? 'pago pendiente' : 'pagos pendientes'}</div>
              </div>
              <div className="row-amt num debt">{money(g.total)}</div>
            </button>
            {open[g.name] && (
              <div style={{ background: 'var(--surface2)' }}>
                {g.items.map(i => <ItemRow key={i.id} item={i} onToggle={toggle} onOpen={onOpen} showMonth />)}
              </div>
            )}
          </div>
        ))}
        {groups.length > 0 && <div className="total"><span>Total por cobrar</span><span className="num debt">{money(sum(owedToMe))}</span></div>}
      </div>

      <div className="card">
        <div className="card-h"><h2>Debo</h2><span className="side">{iOwe.length} {iOwe.length === 1 ? 'pendiente' : 'pendientes'}</span></div>
        {iOwe.length === 0 && <div className="empty">No debes nada. Todo pagado.</div>}
        {iOwe.slice(0, 50).map(i => <ItemRow key={i.id} item={i} onToggle={toggle} onOpen={onOpen} showMonth />)}
        {iOwe.length > 0 && <div className="total"><span>Total por pagar</span><span className="num debt">{money(sum(iOwe))}</span></div>}
      </div>
    </>
  );
}
