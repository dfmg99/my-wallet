import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { currentYm, money } from '../lib/month';
import Sheet, { Seg, CatField } from '../components/Sheet';

const sum = list => list.reduce((s, r) => s + Number(r.amount), 0);

function RuleSheet({ rule, onClose, notify }) {
  const { categories, saveRule, endRule } = useApp();
  const [type, setType]     = useState(rule.type || 'expense');
  const [desc, setDesc]     = useState(rule.desc || '');
  const [amount, setAmount] = useState(rule.amount ? String(rule.amount) : '');
  const [day, setDay]       = useState(String(rule.day || 1));
  const [cat, setCat]       = useState(rule.cat || 'Otros');
  const [error, setError]   = useState('');

  function save(e) {
    e.preventDefault();
    const n = Number(String(amount).replace(',', '.'));
    const d = Number(day);
    if (!desc.trim()) return setError('Escribe la descripción.');
    if (!(n > 0)) return setError('Escribe un monto mayor que cero.');
    if (!(d >= 1 && d <= 31)) return setError('El día debe ser del 1 al 31.');
    saveRule({ ...rule, type, desc: desc.trim(), amount: Math.round(n * 100) / 100, day: d, cat: cat.trim() || 'Otros' });
    notify(rule.id ? 'Fijo actualizado' : 'Fijo agregado');
    onClose();
  }

  function remove() {
    if (!window.confirm('¿Quitar este fijo? Deja de aparecer desde este mes; lo ya anotado se conserva.')) return;
    endRule(rule.id);
    notify('Fijo quitado');
    onClose();
  }

  return (
    <Sheet title={rule.id ? 'Editar fijo' : 'Nuevo fijo mensual'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field"><Seg value={type} onChange={v => { setType(v); if (v === 'income' && cat === 'Otros') setCat('Ingresos'); }} options={[['expense', 'Gasto fijo'], ['income', 'Ingreso fijo']]} /></div>
        <div className="field">
          <label>{type === 'income' ? 'De quién / concepto' : 'Descripción'}</label>
          <input className="input" value={desc} onChange={e => setDesc(e.target.value)} placeholder={type === 'income' ? 'Ej.: Salario, Cliente Juan' : 'Ej.: Alquiler, Luz'} autoFocus={!rule.id} />
        </div>
        <div className="grid2">
          <div className="field"><label>Monto mensual</label><input className="input num" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" /></div>
          <div className="field"><label>Día del mes</label><input className="input num" inputMode="numeric" value={day} onChange={e => setDay(e.target.value)} /></div>
        </div>
        <div className="field"><label>Categoría</label><CatField value={cat} categories={categories} onChange={setCat} /></div>
        {rule.id && <div className="hint" style={{ marginTop: -4, marginBottom: 12 }}>El cambio aplica a los meses que aún no están anotados.</div>}
        {error && <div className="hint" style={{ color: 'var(--red)', marginTop: 0, marginBottom: 10 }}>{error}</div>}
        <div className="actions">
          {rule.id && <button type="button" className="btn danger" onClick={remove}>Quitar fijo</button>}
          <button type="submit" className="btn primary">Guardar</button>
        </div>
      </form>
    </Sheet>
  );
}

function List({ title, list, onOpen, totalLabel, cls }) {
  return (
    <div className="card">
      <div className="card-h"><h2>{title}</h2><span className="side">{list.length}</span></div>
      {list.length === 0 && <div className="empty">Ninguno todavía.</div>}
      {list.map(r => (
        <button key={r.id} type="button" className="row" onClick={() => onOpen(r)}>
          <div className="row-main">
            <div className="row-title">{r.desc}</div>
            <div className="row-sub">Día {r.day} · {r.cat}</div>
          </div>
          <div className={`row-amt num ${cls}`}>{money(Number(r.amount))}</div>
        </button>
      ))}
      {list.length > 0 && <div className="total"><span>{totalLabel}</span><span className={`num ${cls}`}>{money(sum(list))}</span></div>}
    </div>
  );
}

export default function RulesPage({ notify }) {
  const { rules } = useApp();
  const [editing, setEditing] = useState(null);
  const ym = currentYm();
  const active = rules.filter(r => !r.end || r.end >= ym).sort((a, b) => a.day - b.day);
  const inc = active.filter(r => r.type === 'income');
  const exp = active.filter(r => r.type === 'expense');
  const net = sum(inc) - sum(exp);

  return (
    <>
      <div className="card hero">
        <div className="hero-label">Neto fijo mensual</div>
        <div className={`hero-num num ${net < 0 ? 'neg' : ''}`} style={{ marginBottom: 6 }}>{money(net)}</div>
        <div className="hint" style={{ marginTop: 0 }}>Lo que se repite todos los meses. Aparece solo en cada mes como pendiente hasta que lo marques.</div>
        <button type="button" className="btn primary" style={{ marginTop: 12, width: '100%' }} onClick={() => setEditing({ type: 'expense', day: Number(new Date().getDate()) })}>
          <Plus size={16} /> Nuevo fijo
        </button>
      </div>
      <List title="Ingresos fijos" list={inc} onOpen={setEditing} totalLabel="Total ingresos fijos" cls="pos" />
      <List title="Gastos fijos" list={exp} onOpen={setEditing} totalLabel="Total gastos fijos" cls="" />
      {editing && <RuleSheet rule={editing} onClose={() => setEditing(null)} notify={notify} />}
    </>
  );
}
