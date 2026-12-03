import { useMemo, useState } from 'react';
import { Plus, CornerDownLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { parseQuick } from '../lib/parse';
import { money, dayLabel } from '../lib/month';

// Escribir rápido: "super 25", "Juan me debe 300", "luz 60 fijo"… Se ve cómo se entendió
// y se puede corregir tocando las etiquetas antes de agregar.
export default function QuickEntry({ today, onAdded, onMore }) {
  const { transactions, categories, addEntry } = useApp();
  const [text, setText] = useState('');
  const [over, setOver] = useState({}); // correcciones hechas tocando las etiquetas

  const parsed = useMemo(() => parseQuick(text, { history: transactions, today }), [text, transactions, today]);
  const p = parsed && { ...parsed, ...over };

  function change(e) { setText(e.target.value); setOver({}); }

  function add(e) {
    e?.preventDefault();
    if (!p?.valid) return;
    const created = addEntry(p);
    onAdded(p, created);
    setText(''); setOver({});
  }

  const income = p?.type === 'income';

  return (
    <form className="card quick" onSubmit={add}>
      <div className="quick-in">
        <input
          className="input"
          value={text}
          onChange={change}
          placeholder="Ej.: super 25"
          enterKeyHint="done"
          autoComplete="off"
          aria-label="Anotar rápido"
        />
        {p?.valid
          ? <button type="submit" className="btn primary" aria-label="Agregar"><CornerDownLeft size={16} /> Agregar</button>
          : <button type="button" className="btn" onClick={() => onMore(p)} aria-label="Formulario completo"><Plus size={18} /></button>}
      </div>

      {p && (
        <div className="preview">
          <button type="button" className={`chip ${income ? 'green' : 'on'}`} onClick={() => setOver(o => ({ ...o, type: income ? 'expense' : 'income', cat: income ? (p.cat === 'Ingresos' ? 'Otros' : p.cat) : 'Ingresos' }))}>
            {income ? 'Ingreso' : 'Gasto'}
          </button>
          <button type="button" className={`chip ${p.status === 'pending' ? 'red' : ''}`} onClick={() => setOver(o => ({ ...o, status: p.status === 'pending' ? 'done' : 'pending' }))}>
            {p.status === 'pending' ? (income ? 'Por cobrar' : 'Por pagar') : (income ? 'Cobrado' : 'Pagado')}
          </button>
          <button type="button" className={`chip ${p.recurring ? 'on' : ''}`} onClick={() => setOver(o => ({ ...o, recurring: !p.recurring }))}>
            {p.recurring ? 'Fijo mensual' : 'Ocasional'}
          </button>
          <select className="chip" value={p.cat} onChange={e => setOver(o => ({ ...o, cat: e.target.value }))} aria-label="Categoría">
            {[...new Set([p.cat, ...categories])].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <span className="chip">{dayLabel(p.date)}</span>
          <span className={`num ${p.valid ? '' : 'muted'}`} style={{ marginLeft: 'auto', fontWeight: 700 }}>
            {p.valid ? money(p.amount) : 'Falta el monto'}
          </span>
        </div>
      )}
      {!p && (
        <div className="hint">
          Escribe como hablas: <b>super 25</b>, <b>cobré 300 Juan</b>, <b>María me debe 150</b>, <b>debo 40 dentista</b>, <b>alquiler 650 fijo</b>, <b>almuerzo 12 ayer</b>.
        </div>
      )}
      {p && !p.valid && <div className="hint">Agrega el monto, por ejemplo: <b>{text.trim()} 25</b></div>}
      {p?.valid && p.desc === '' && <div className="hint">Sin descripción. Puedes agregar una, por ejemplo: <b>{text.trim()} super</b></div>}
      {p?.valid && <div className="hint">{income ? (p.status === 'pending' ? `Queda en Por cobrar${p.desc ? ` (${p.desc})` : ''}.` : 'Suma al saldo del mes.') : (p.status === 'pending' ? 'Queda en Por pagar.' : 'Resta del saldo del mes.')}{p.recurring ? ' Se repetirá cada mes.' : ''}</div>}
    </form>
  );
}
