import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { DEFAULT_CATEGORIES } from '../utils/format';

// Todo se guarda en este dispositivo (localStorage); el PIN se guarda cifrado.
const STORE_KEY = 'mywallet_local';

function readStore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY));
    if (d?.user) return { user: d.user, transactions: d.transactions || [], categories: d.categories || [] };
  } catch { /* datos dañados o sin acceso: empezar vacío */ }
  return { user: null, transactions: [], categories: [] };
}

function writeStore(d) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(d)); } catch { /* sin espacio o sin acceso */ }
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

async function hashPin(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mywallet:' + pin));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser]   = useState(null);
  const [stored] = useState(readStore);
  const [transactions, setTransactions] = useState(stored.transactions);
  const [categories, setCategories]     = useState(stored.categories);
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
  const [account, setAccount] = useState(stored.user); // usuario guardado (exista o no sesión abierta)

  // Guardar cada cambio
  useEffect(() => {
    if (account) writeStore({ user: account, transactions, categories });
  }, [account, transactions, categories]);

  // Pedir el PIN cada vez que se vuelve a abrir la app
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') setCurrentUser(null); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  // ── Usuario y PIN ─────────────────────────────────────
  const register = useCallback(async (name, pin) => {
    const user = { id: newId(), name, email: '', avatarColor: '#6c63ff', bio: '', pinHash: await hashPin(pin) };
    const cats = DEFAULT_CATEGORIES.map(c => ({ ...c, id: newId(), userId: user.id, budget: 0 }));
    setAccount(user); setTransactions([]); setCategories(cats);
    writeStore({ user, transactions: [], categories: cats });
    setCurrentUser(user);
  }, []);

  const unlock = useCallback(async (pin) => {
    if (!account || (await hashPin(pin)) !== account.pinHash) return false;
    setCurrentUser(account);
    return true;
  }, [account]);

  const logout = useCallback(() => setCurrentUser(null), []);

  const updateUser = useCallback(async (changes) => {
    const next = { ...account, ...changes };
    if (changes.pin) { next.pinHash = await hashPin(changes.pin); delete next.pin; }
    setAccount(next); setCurrentUser(next);
  }, [account]);

  const deleteUser = useCallback(() => {
    localStorage.removeItem(STORE_KEY);
    setAccount(null); setCurrentUser(null); setTransactions([]); setCategories([]);
  }, []);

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
      account, register, unlock, logout, updateUser, deleteUser,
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
