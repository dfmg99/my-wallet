import { useState } from 'react';
import { useApp } from '../context/AppContext';
import Sheet, { Seg, CatField } from './Sheet';

// Anotar o editar un movimiento. `item` = renglón existente (puede ser un fijo aún sin registrar);
// `draft` = valores iniciales para uno nuevo.
export default function EntrySheet({ item, draft, onClose, onDone }) {
  const { categories, transactions, addEntry, updateItem, deleteItem } = useApp();
  const base = item || draft;
  const [type, setType]           = useState(base.type || 'expense');
  const [amount, setAmount]       = useState(base.amount ? String(base.amount) : '');
  const [desc, setDesc]           = useState(base.desc || '');
  const [cat, setCat]             = useState(base.cat || (base.type === 'income' ? 'Ingresos' : 'Otros'));
  const [date, setDate]           = useState(base.date);
  const [status, setStatus]       = useState(base.status === 'pending' ? 'pending' : 'done');
  const [recurring, setRecurring] = useState(!!base.recurring);
  const [error, setError]         = useState('');

  const income = type === 'income';
  const descs = [...new Set(transactions.filter(t => t.type === type && t.desc).map(t => t.desc))].slice(0, 80);

  function save(e) {
    e.preventDefault();
    const n = Number(String(amount).replace(',', '.'));
    if (!(n > 0)) return setError('Escribe un monto mayor que cero.');
    if (!date) return setError('Elige la fecha.');
    const data = { type, amount: Math.round(n * 100) / 100, desc: desc.trim(), cat: cat.trim() || 'Otros', date, status };
    if (item) updateItem(item, data);
    else addEntry({ ...data, recurring });
    onDone?.(item ? 'Cambios guardados' : 'Anotado');
    onClose();
  }

  function remove() {
    if (item.ruleId) {
      if (!window.confirm('¿Omitir este fijo solo en este mes?')) return;
      updateItem(item, { status: 'skipped' });
      onDone?.('Omitido este mes');
    } else {
      if (!window.confirm('¿Eliminar este movimiento?')) return;
      deleteItem(item);
      onDone?.('Eliminado');
    }
    onClose();
  }

  return (
    <Sheet title={item ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={onClose}>
      <form onSubmit={save}>
        <div className="field">
          <Seg value={type} onChange={setType} options={[['expense', 'Gasto'], ['income', 'Ingreso']]} />
        </div>
        <div className="grid2">
          <div className="field">
            <label>Monto</label>
            <input className="input num" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" autoFocus={!item} />
          </div>
          <div className="field">
            <label>Fecha</label>
            <input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>{income ? 'De quién / concepto' : 'Descripción'}</label>
          <input className="input" list="desc-list" value={desc} onChange={e => setDesc(e.target.value)} placeholder={income ? 'Ej.: Juan Pérez' : 'Ej.: Supermercado'} />
          <datalist id="desc-list">{descs.map(d => <option key={d} value={d} />)}</datalist>
        </div>
        <div className="field">
          <label>Categoría</label>
          <CatField value={cat} categories={categories} onChange={setCat} />
        </div>
        <div className="field">
          <label>Estado</label>
          <Seg value={status} onChange={setStatus} options={income
            ? [['done', 'Cobrado'], ['pending', 'Por cobrar']]
            : [['done', 'Pagado'], ['pending', 'Por pagar']]} />
        </div>
        {!item && (
          <div className="field">
            <label>Frecuencia</label>
            <Seg value={recurring ? 'fixed' : 'once'} onChange={v => setRecurring(v === 'fixed')} options={[['once', 'Ocasional'], ['fixed', 'Fijo mensual']]} />
          </div>
        )}
        {item?.ruleId && <div className="hint" style={{ marginTop: -4, marginBottom: 12 }}>Es un fijo mensual: estos cambios aplican solo a este mes. Para cambiarlo todos los meses, ve a Fijos.</div>}
        {error && <div className="hint" style={{ color: 'var(--red)', marginTop: 0, marginBottom: 10 }}>{error}</div>}
        <div className="actions">
          {item && item.status !== 'skipped' && (
            <button type="button" className="btn danger" onClick={remove}>{item.ruleId ? 'Omitir este mes' : 'Eliminar'}</button>
          )}
          <button type="submit" className="btn primary">Guardar</button>
        </div>
      </form>
    </Sheet>
  );
}
