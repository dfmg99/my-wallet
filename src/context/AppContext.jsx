import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { normEmail } from '../utils/format';
import { currentYm, ymOf, addMonths } from '../lib/month';

// Todo se guarda en este dispositivo (localStorage); cada usuario es un correo con su PIN cifrado.
const STORE_KEY    = 'mywallet_local';
const REMEMBER_KEY = 'mywallet_email';

// { [correo]: { user, transactions, categories } }. La versión anterior guardaba un solo usuario
// sin correo: queda bajo '' hasta que alguien entra con su PIN y le asigna un correo.
function readStore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY));
    if (d?.accounts) return d.accounts;
    if (d?.user) return { '': { user: d.user, transactions: d.transactions || [], categories: d.categories || [] } };
  } catch { /* datos dañados o sin acceso: empezar vacío */ }
  return {};
}

function writeStore(accounts) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify({ accounts })); } catch { /* sin espacio o sin acceso */ }
}

// Usuarios guardados: se cargan una vez y se guardan con writeStore en cada cambio
const accounts = readStore();

function readRemembered() {
  try { return localStorage.getItem(REMEMBER_KEY) || ''; } catch { return ''; }
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

async function hashPin(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mywallet:' + pin));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const DEFAULT_CATEGORIES = ['Ingresos', 'Alimentación', 'Restaurantes', 'Transporte', 'Servicios', 'Vivienda', 'Salud', 'Compras', 'Entretenimiento', 'Deudas', 'Otros'];

// Las categorías se guardan como nombres; la versión anterior las guardaba como objetos
const catNames = list => {
  const names = (list || []).map(c => (typeof c === 'string' ? c : c?.name)).filter(Boolean);
  return [...new Set([...DEFAULT_CATEGORIES, ...names])];
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser]   = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [rules, setRules]               = useState([]); // fijos mensuales
  const [categories, setCategories]     = useState(DEFAULT_CATEGORIES);
  const loading = false;

  const [viewYm, setViewYm] = useState(currentYm);
  const changeMonth = useCallback(delta => setViewYm(ym => addMonths(ym, delta)), []);

  const [theme, setTheme] = useState(() => {
    let t = 'light';
    try { t = localStorage.getItem('mywallet_theme') || 'light'; } catch { /* sin acceso */ }
    document.documentElement.setAttribute('data-theme', t);
    return t;
  });
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);
  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('mywallet_theme', next); } catch { /* sin acceso */ }
  }, [theme]);

  // ── Datos guardados en este dispositivo ─────────────
  const [remembered, setRememberedState] = useState(readRemembered);
  const setRemembered = useCallback((email) => {
    try { email ? localStorage.setItem(REMEMBER_KEY, email) : localStorage.removeItem(REMEMBER_KEY); } catch { /* sin acceso */ }
    setRememberedState(email || '');
  }, []);

  // Guardar cada cambio del usuario con sesión abierta
  useEffect(() => {
    if (!currentUser) return;
    accounts[currentUser.email] = { user: currentUser, transactions, categories, rules };
    writeStore(accounts);
  }, [currentUser, transactions, categories, rules]);

  const open = useCallback((acc) => {
    setTransactions(acc.transactions || []); setRules(acc.rules || []);
    setCategories(catNames(acc.categories)); setViewYm(currentYm()); setCurrentUser(acc.user);
  }, []);

  const lock = useCallback(() => {
    setCurrentUser(null); setTransactions([]); setRules([]); setCategories(DEFAULT_CATEGORIES);
  }, []);

  // Pedir el PIN cada vez que se vuelve a abrir la app
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') lock(); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [lock]);

  // ── Usuario (correo) y PIN ────────────────────────────
  // exact = sin contar el usuario sin correo de la versión anterior
  const hasAccount = useCallback((email, exact = false) => !!accounts[normEmail(email)] || (!exact && !!accounts['']), []);
  const hasAnyAccount = useCallback(() => Object.keys(accounts).length > 0, []);

  const register = useCallback(async (email, pin) => {
    email = normEmail(email);
    if (accounts[email]) throw new Error('Ya existe un usuario con ese correo.');
    const user = { id: newId(), name: email.split('@')[0], email, pinHash: await hashPin(pin) };
    accounts[email] = { user, transactions: [], categories: DEFAULT_CATEGORIES, rules: [] };
    writeStore(accounts);
    open(accounts[email]);
  }, [open]);

  const unlock = useCallback(async (email, pin) => {
    email = normEmail(email);
    const h = await hashPin(pin);
    let acc = accounts[email];
    if (!acc && accounts['']?.user.pinHash === h) {
      // Usuario de la versión anterior: se queda con este correo
      acc = { ...accounts[''], user: { ...accounts[''].user, email } };
      delete accounts['']; accounts[email] = acc; writeStore(accounts);
    }
    if (!acc || acc.user.pinHash !== h) return false;
    open(acc);
    return true;
  }, [open]);

  const logout = lock;

  const deleteUser = useCallback((email) => {
    email = normEmail(email);
    delete accounts[accounts[email] ? email : '']; // '' = usuario de la versión anterior
    writeStore(accounts);
    if (remembered === email) setRemembered('');
    lock();
  }, [remembered, setRemembered, lock]);

  // ── Movimientos ───────────────────────────────────────
  const rememberCat = useCallback(cat => {
    if (cat) setCategories(prev => (prev.includes(cat) ? prev : [...prev, cat]));
  }, []);

  // Anotar: si es fijo, crea la regla mensual y el movimiento de ese mes. Devuelve lo creado (para deshacer).
  const addEntry = useCallback((e) => {
    const tx = {
      id: newId(), type: e.type, desc: e.desc || '', amount: Number(e.amount), cat: e.cat,
      date: e.date, status: e.status || 'done', createdAt: Date.now(),
    };
    let rule = null;
    if (e.recurring) {
      rule = { id: newId(), type: e.type, desc: tx.desc, amount: tx.amount, cat: e.cat, day: Number(e.date.slice(8, 10)), start: ymOf(e.date), end: null };
      tx.ruleId = rule.id; tx.month = rule.start;
      setRules(prev => [...prev, rule]);
    }
    setTransactions(prev => [tx, ...prev]);
    rememberCat(e.cat);
    return { txId: tx.id, ruleId: rule?.id };
  }, [rememberCat]);

  const undoEntry = useCallback(({ txId, ruleId }) => {
    setTransactions(prev => prev.filter(t => t.id !== txId));
    if (ruleId) setRules(prev => prev.filter(r => r.id !== ruleId));
  }, []);

  // Cambiar un renglón del mes. Si es un fijo aún sin registrar, se registra con los cambios.
  const updateItem = useCallback((item, changes) => {
    if (item.virtual) {
      const base = { ...item };
      delete base.id; delete base.virtual;
      setTransactions(prev => [{ ...base, ...changes, id: newId(), amount: Number(changes.amount ?? base.amount), createdAt: Date.now() }, ...prev]);
    } else {
      setTransactions(prev => prev.map(t => (t.id === item.id ? { ...t, ...changes } : t)));
    }
    rememberCat(changes.cat);
  }, [rememberCat]);

  const toggleStatus = useCallback(item => {
    updateItem(item, { status: item.status === 'pending' ? 'done' : 'pending' });
  }, [updateItem]);

  const deleteItem = useCallback(item => {
    if (item.virtual) return updateItem(item, { status: 'skipped' });
    setTransactions(prev => prev.filter(t => t.id !== item.id));
  }, [updateItem]);

  // ── Fijos ─────────────────────────────────────────────
  const saveRule = useCallback((rule) => {
    const r = { ...rule, amount: Number(rule.amount), day: Number(rule.day) || 1 };
    if (r.id) setRules(prev => prev.map(x => (x.id === r.id ? { ...x, ...r } : x)));
    else setRules(prev => [...prev, { ...r, id: newId(), start: r.start || currentYm(), end: null }]);
    rememberCat(r.cat);
  }, [rememberCat]);

  // Quitar un fijo: deja de aparecer desde este mes; lo ya anotado se conserva
  const endRule = useCallback((id) => {
    const end = addMonths(currentYm(), -1);
    setRules(prev => prev.flatMap(r => (r.id !== id ? [r] : r.start > end ? [] : [{ ...r, end }])));
  }, []);

  // ── Respaldo ──────────────────────────────────────────
  const exportData = useCallback(() => ({ app: 'mywallet', version: 2, exportedAt: new Date().toISOString(), transactions, rules, categories }), [transactions, rules, categories]);
  const importData = useCallback((d) => {
    if (!d || !Array.isArray(d.transactions)) throw new Error('El archivo no es un respaldo de My Wallet.');
    setTransactions(d.transactions); setRules(Array.isArray(d.rules) ? d.rules : []); setCategories(catNames(d.categories));
  }, []);

  return (
    <AppContext.Provider value={{
      currentUser, transactions, rules, categories, loading,
      register, unlock, hasAccount, hasAnyAccount, remembered, setRemembered, logout, deleteUser,
      addEntry, undoEntry, updateItem, toggleStatus, deleteItem,
      saveRule, endRule, exportData, importData,
      theme, toggleTheme, viewYm, setViewYm, changeMonth,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
