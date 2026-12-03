// Anotación rápida en lenguaje natural:
//   "super 25"              → gasto pagado, Alimentación
//   "+300 Juan" / "cobré 300 Juan" / "Juan me pagó 300" → ingreso cobrado
//   "Juan me debe 300"      → ingreso por cobrar
//   "debo 50 dentista"      → gasto por pagar
//   "luz 60 fijo"           → gasto fijo mensual
//   "ayer", "hoy", "15/12"  → fecha
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const strip = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const CAT_WORDS = {
  'Alimentación':    'super supermercado mercado comida rey riba xtra smith minisuper abarrotes carniceria verduras panaderia',
  'Restaurantes':    'restaurante almuerzo cena desayuno cafe pizza delivery pedidosya hamburguesa sushi bar comida rapida',
  'Transporte':      'gasolina combustible uber taxi peaje panapass metro bus carro taller estacionamiento parking llantas indrive',
  'Servicios':       'luz agua internet celular telefono cable claro tigo naturgy ensa gas',
  'Entretenimiento': 'netflix spotify cine disney hbo youtube juego salida concierto',
  'Vivienda':        'alquiler renta hipoteca condominio mantenimiento casa apartamento',
  'Salud':           'farmacia doctor medico medicina seguro dentista clinica gym gimnasio laboratorio',
  'Compras':         'amazon ropa zapatos tienda compra regalo shein temu',
  'Deudas':          'tarjeta prestamo cuota credito banco',
};

function guessCat(desc, type, history) {
  const key = strip(desc);
  if (key) {
    const prev = history.find(t => t.type === type && strip(t.desc || '') === key && t.cat);
    if (prev) return prev.cat;
  }
  if (type === 'income') return 'Ingresos';
  const words = key.split(/\s+/);
  for (const [cat, list] of Object.entries(CAT_WORDS)) {
    const set = list.split(' ');
    if (words.some(w => set.includes(w))) return cat;
  }
  return 'Otros';
}

function parseAmount(raw) {
  let s = raw.replace(/\$/g, '');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');        // 1,200.50
  else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 1.200,50
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

function shiftDays(date, n) {
  const d = new Date(date + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

const INCOME_RE  = /\b(cobre|cobro|cobrado|cobrar|me pago|me pagaron|recibi|ingreso|ingresos|salario|sueldo|deposito|depositaron|quincena|honorarios|venta|vendi|me debe|me deben|me transfirio|me yapearon)\b/;
const PENDING_RE = /\b(me debe|me deben|debe|deben|debo|le debo|pendiente|por cobrar|por pagar|falta)\b/;
const FIXED_RE   = /\b(fijo|fija|fijos|mensual|cada mes|todos los meses|recurrente)\b/;
const DROP_RE    = /\b(me debe|me deben|le debo|debe|deben|debo|cobre|cobro|cobrado|cobrar|me pagaron|me pago|pague|pago|pagado|recibi|ingreso|gasto|gaste|pendiente|por cobrar|por pagar|falta|fijo|fija|mensual|cada mes|todos los meses|recurrente|hoy|ayer|me transfirio|depositaron)\b/g;
const EDGE_WORDS = new Set(['de', 'a', 'en', 'por', 'para', 'el', 'la', 'los', 'las', 'me', 'le', 'que', 'y', 'del', 'al', 'con']);

// today: 'YYYY-MM-DD' de referencia (el día de hoy, o el mismo día dentro del mes que se está viendo)
export function parseQuick(text, { history = [], today = todayStr() } = {}) {
  const original = text.trim();
  if (!original) return null;
  let work = original;

  let type = null;
  if (/^\+/.test(work)) { type = 'income'; work = work.slice(1); }
  else if (/^-/.test(work)) { type = 'expense'; work = work.slice(1); }

  // "Juan pagó 300" (con tilde) es ingreso; "pagué/pago" es gasto
  const pagoTilde = /\bpag[óo]\b(?!\s*(la|el|los|las)\b)/i.test(work) && /pagó/i.test(work);

  let date = today;
  const dm = work.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? '20' + dm[3] : dm[3]) : today.slice(0, 4);
    const d = `${y}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
    if (!Number.isNaN(new Date(d + 'T12:00:00').getTime())) date = d;
    work = work.replace(dm[0], ' ');
  }

  const low = strip(work);
  if (/\bayer\b/.test(low)) date = shiftDays(todayStr(), -1);
  if (/\bhoy\b/.test(low)) date = todayStr();

  const am = work.match(/\$?\s?\d[\d.,]*/);
  const amount = am ? parseAmount(am[0].replace(/\s/g, '')) : NaN;
  if (am) work = work.replace(am[0], ' ');

  const lw = strip(work);
  if (!type) type = INCOME_RE.test(lw) || pagoTilde ? 'income' : 'expense';
  const status = PENDING_RE.test(lw) ? 'pending' : 'done';
  const recurring = FIXED_RE.test(lw);

  // Descripción: lo que queda sin palabras clave, respetando mayúsculas del texto original
  let desc = work;
  const lowered = strip(desc);
  const cut = [];
  for (const m of lowered.matchAll(DROP_RE)) cut.push([m.index, m.index + m[0].length]);
  for (const [a, b] of cut.reverse()) desc = desc.slice(0, a) + ' ' + desc.slice(b);
  let words = desc.replace(/[$:,;]/g, ' ').split(/\s+/).filter(Boolean);
  while (words.length && EDGE_WORDS.has(strip(words[0]))) words.shift();
  while (words.length && EDGE_WORDS.has(strip(words[words.length - 1]))) words.pop();
  desc = words.join(' ');
  if (desc) desc = desc[0].toUpperCase() + desc.slice(1);

  return {
    type, status, recurring, date, desc,
    amount: Number.isFinite(amount) ? amount : 0,
    cat: guessCat(desc, type, history),
    valid: Number.isFinite(amount) && amount > 0,
  };
}
