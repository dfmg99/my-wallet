import { Check } from 'lucide-react';
import { money, dayLabel, monthShort } from '../lib/month';

// Un renglón: círculo para marcar cobrado/pagado, descripción y monto.
// Los pendientes van en rojo (me deben / debo).
export default function ItemRow({ item, onToggle, onOpen, showMonth = false }) {
  const pending = item.status === 'pending';
  const skipped = item.status === 'skipped';
  const income = item.type === 'income';
  const amtClass = skipped ? 'strike' : pending ? 'debt' : income ? 'pos' : '';
  const label = item.desc || (income ? 'Ingreso' : 'Gasto');

  return (
    <div className="row">
      <button
        type="button"
        className={`check ${pending ? 'pend' : skipped ? '' : 'done'}`}
        onClick={() => !skipped && onToggle(item)}
        aria-label={pending ? (income ? 'Marcar cobrado' : 'Marcar pagado') : 'Marcar pendiente'}
        disabled={skipped}
      >
        <Check size={15} strokeWidth={3} />
      </button>
      <button type="button" onClick={() => onOpen(item)} style={{ all: 'unset', flex: 1, minWidth: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="row-main">
          <div className={`row-title ${skipped ? 'strike' : ''}`}>{label}</div>
          <div className="row-sub">
            <span>{item.cat}</span>
            <span>·</span>
            <span>{showMonth ? monthShort(item.month || item.date.slice(0, 7)) : dayLabel(item.date)}</span>
            {item.ruleId && <span className="badge fixed">Fijo</span>}
            {pending && <span className="badge pend">{income ? 'Por cobrar' : 'Por pagar'}</span>}
            {skipped && <span className="badge skip">Omitido</span>}
          </div>
        </div>
        <div className={`row-amt num ${amtClass}`}>
          {income && !pending && !skipped ? '+' : ''}{money(Number(item.amount))}
        </div>
      </button>
    </div>
  );
}
