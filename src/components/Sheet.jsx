import { X } from 'lucide-react';

export default function Sheet({ title, onClose, children }) {
  return (
    <div className="sheet-bg" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-label={title}>
        <h3>
          {title}
          <button type="button" className="iconbtn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
        </h3>
        {children}
      </div>
    </div>
  );
}

export function Seg({ value, options, onChange }) {
  return (
    <div className="seg">
      {options.map(([v, label]) => (
        <button key={v} type="button" className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}

// Categoría: lista de las existentes + escribir una nueva
export function CatField({ value, categories, onChange }) {
  const listId = 'cats-list';
  return (
    <>
      <input className="input" list={listId} value={value} onChange={e => onChange(e.target.value)} placeholder="Categoría" />
      <datalist id={listId}>{categories.map(c => <option key={c} value={c} />)}</datalist>
    </>
  );
}
