import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { DEFAULT_CATEGORIES, normEmail } from '../utils/format';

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

// Categorías guardadas solo como nombre (versión del 3 dic) → objetos con ícono y color
function fixCats(list, userId) {
  const out = [];
  for (const c of list || []) {
    if (typeof c !== 'string') { out.push(c); continue; }
    const def = DEFAULT_CATEGORIES.find(d => d.name === c);
    if (def) out.push({ ...def, id: newId(), userId, budget: 0 });
    else out.push({ name: c, icon: c === 'Ingresos' ? '💵' : '📦', color: c === 'Ingresos' ? '#10b981' : '#8b90a7', type: c === 'Ingresos' ? 'income' : 'expense', isDefault: false, id: newId(), userId, budget: 0 });
  }
  return out.length ? out : DEFAULT_CATEGORIES.map(d => ({ ...d, id: newId(), userId, budget: 0 }));
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser]   = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories]     = useState([]);
  const loading = false;

  const [viewYear, setViewYear]   = useState(new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(new Date().getMonth());
  const changeMonth = useCallback((delta) => {
    setViewMonth(prev => {
      let m = prev + delta;
      if (m > 11) { setViewYear(y => y + 1); return 0; }
      if (m < 0)  { setViewYear(y => y - 1); return 11; }
      return m;
    });
  }, []);

  const [theme, setTheme] = useState(() => {
    const t = localStorage.getItem('mywallet_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', t);
    return t;
  });
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, [theme]);
  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next); localStorage.setItem('mywallet_theme', next);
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
    accounts[currentUser.email] = { ...accounts[currentUser.email], user: currentUser, transactions, categories };
    writeStore(accounts);
  }, [currentUser, transactions, categories]);

  const lock = useCallback(() => {
    setCurrentUser(null); setTransactions([]); setCategories([]);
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
    const user = { id: newId(), name: email.split('@')[0], email, avatarColor: '#6c63ff', bio: '', pinHash: await hashPin(pin) };
    const cats = DEFAULT_CATEGORIES.map(c => ({ ...c, id: newId(), userId: user.id, budget: 0 }));
    accounts[email] = { user, transactions: [], categories: cats };
    writeStore(accounts);
    setTransactions([]); setCategories(cats); setCurrentUser(user);
  }, []);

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
    setTransactions(acc.transactions || []); setCategories(fixCats(acc.categories, acc.user.id)); setCurrentUser(acc.user);
    return true;
  }, []);

  const logout = lock;

  const updateUser = useCallback(async (changes) => {
    const next = { ...currentUser, ...changes };
    if (changes.pin) { next.pinHash = await hashPin(changes.pin); delete next.pin; }
    setCurrentUser(next);
  }, [currentUser]);

  const deleteUser = useCallback((email) => {
    email = normEmail(email);
    delete accounts[accounts[email] ? email : '']; // '' = usuario de la versión anterior
    writeStore(accounts);
    if (remembered === email) setRemembered('');
    lock();
  }, [remembered, setRemembered, lock]);

  // ── Transactions ──────────────────────────────────────
  const addTransaction = useCallback(async (tx) => {
    const newTx = { status: 'done', method: '', ...tx, id: newId(), userId: currentUser.id, amount: Number(tx.amount) };
    setTransactions(prev => [newTx, ...prev]);
  }, [currentUser]);

  const deleteTransaction = useCallback(async (id) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  }, []);

  const updateTransaction = useCallback(async (id, changes) => {
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...changes } : t));
  }, []);

  // ── Categories ────────────────────────────────────────
  const addCategory = useCallback(async (cat) => {
    const newCat = { budget: 0, type: 'expense', isDefault: false, ...cat, id: newId(), userId: currentUser.id };
    setCategories(prev => [...prev, newCat]);
  }, [currentUser]);

  const updateCategory = useCallback(async (id, changes) => {
    setCategories(prev => prev.map(c => c.id === id ? { ...c, ...changes } : c));
  }, []);

  const deleteCategory = useCallback(async (id) => {
    setCategories(prev => prev.filter(c => c.id !== id));
  }, []);

  return (
    <AppContext.Provider value={{
      currentUser, transactions, categories, loading,
      register, unlock, hasAccount, hasAnyAccount, remembered, setRemembered, logout, updateUser, deleteUser,
      addTransaction, deleteTransaction, updateTransaction,
      addCategory, updateCategory, deleteCategory,
      theme, toggleTheme,
      viewYear, viewMonth, changeMonth,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
