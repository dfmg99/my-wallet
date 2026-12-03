import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { itemsForMonth, totals, carryBefore, money, todayStr, currentYm, dateIn } from '../lib/month';
import QuickEntry from '../components/QuickEntry';
import ItemRow from '../components/ItemRow';

const LIMIT = 50;

// Pendientes primero; luego lo más reciente
const order = (a, b) => (b.status === 'pending') - (a.status === 'pending') || b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0);

function Meter({ label, done, total, color }) {
  const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  return (
    <div className="meter">
      <div className="meter-top">
        <span>{label}</span>
        <span className="num"><b>{money(done)}</b> <span className="muted">de {money(total)}</span></span>
      </div>
      <div className="bar"><i style={{ width: pct + '%', background: color }} /></div>
    </div>
  );
}

function Section({ title, items, footLabel, footDone, footTotal, doneWord, onToggle, onOpen }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <div className="card">
      <div className="card-h"><h2>{title}</h2><span className="side">{items.length} {items.length === 1 ? 'movimiento' : 'movimientos'}</span></div>
      {items.length === 0 && <div className="empty">Nada anotado este mes.</div>}
      {shown.map(i => <ItemRow key={i.id} item={i} onToggle={onToggle} onOpen={onOpen} />)}
      {items.length > shown.length && (
        <button type="button" className="row" style={{ justifyContent: 'center', color: 'var(--accent)', fontWeight: 600 }} onClick={() => setAll(true)}>
          Ver los {items.length}
        </button>
      )}
      {items.length > 0 && (
        <div className="total">
          <span>{footLabel}</span>
          <span className="num">{money(footTotal)} <span className="muted">· {doneWord} {money(footDone)}</span></span>
        </div>
      )}
    </div>
  );
}

export default function MonthPage({ onOpen, onMore, notify }) {
  const { transactions, rules, viewYm, toggleStatus, undoEntry } = useApp();
  const items = useMemo(() => itemsForMonth(transactions, rules, viewYm), [transactions, rules, viewYm]);
  const t = totals(items);
  const carry = useMemo(() => carryBefore(transactions, viewYm), [transactions, viewYm]);
  const today = viewYm === currentYm() ? todayStr() : dateIn(viewYm, Number(todayStr().slice(8, 10)));

  const incomes  = items.filter(i => i.type === 'income').sort(order);
  const expenses = items.filter(i => i.type === 'expense').sort(order);

  function toggle(item) {
    toggleStatus(item);
    const income = item.type === 'income';
    notify(item.status === 'pending' ? (income ? 'Marcado como cobrado' : 'Marcado como pagado') : 'Marcado como pendiente');
  }

  function added(p, created) {
    const what = p.type === 'income' ? 'Ingreso' : 'Gasto';
    notify(`${what} ${money(p.amount)}${p.desc ? ' · ' + p.desc : ''}`, () => undoEntry(created));
  }

  return (
    <>
      <div className="card hero">
        <div className="hero-label">Saldo del mes</div>
        <div className={`hero-num num ${t.saldo < 0 ? 'neg' : ''}`}>{money(t.saldo)}</div>
        <Meter label="Ingresos cobrados" done={t.cobrado} total={t.ingresos} color="var(--green)" />
        <Meter label="Gastos pagados" done={t.pagado} total={t.gastos} color="var(--accent)" />
        <div className="hero-foot">
          <div>Por cobrar<b className={`num ${t.porCobrar ? 'debt' : ''}`}>{money(t.porCobrar)}</b></div>
          <div>Por pagar<b className={`num ${t.porPagar ? 'debt' : ''}`}>{money(t.porPagar)}</b></div>
          <div>Al cierre, si todo se cumple<b className={`num ${t.cierre < 0 ? 'neg' : ''}`}>{money(t.cierre)}</b></div>
          <div>Acumulado con meses anteriores<b className={`num ${carry + t.saldo < 0 ? 'neg' : ''}`}>{money(carry + t.saldo)}</b></div>
        </div>
      </div>

      <QuickEntry today={today} onAdded={added} onMore={p => onMore({ ...(p || {}), date: p?.date || today })} />

      <Section title="Ingresos" items={incomes} footLabel="Total ingresos" footTotal={t.ingresos} footDone={t.cobrado} doneWord="cobrado" onToggle={toggle} onOpen={onOpen} />
      <Section title="Gastos" items={expenses} footLabel="Total gastos" footTotal={t.gastos} footDone={t.pagado} doneWord="pagado" onToggle={toggle} onOpen={onOpen} />
    </>
  );
}
