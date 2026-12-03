import { useMemo, useRef, useState } from 'react';
import { CalendarDays, HandCoins, Repeat, ChartPie, ChevronLeft, ChevronRight, EllipsisVertical, Sun, Moon, Download, Upload, Lock } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { monthLabel, pendingItems, currentYm } from './lib/month';
import LoginPage from './pages/LoginPage';
import MonthPage from './pages/MonthPage';
import PendingPage from './pages/PendingPage';
import RulesPage from './pages/RulesPage';
import SummaryPage from './pages/SummaryPage';
import EntrySheet from './components/EntrySheet';

const TABS = [
  ['month',   'Mes',        CalendarDays],
  ['pending', 'Por cobrar', HandCoins],
  ['rules',   'Fijos',      Repeat],
  ['summary', 'Resumen',    ChartPie],
];

function Menu({ onClose, notify }) {
  const { currentUser, theme, toggleTheme, exportData, importData, logout } = useApp();
  const file = useRef(null);

  function download() {
    const blob = new Blob([JSON.stringify(exportData(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mywallet-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    onClose();
  }

  async function restore(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!window.confirm('Esto reemplaza todos tus datos de este usuario por los del respaldo. ¿Continuar?')) return;
      importData(d);
      notify('Respaldo restaurado');
    } catch (err) {
      notify(err.message.startsWith('El archivo') ? err.message : 'No se pudo leer el archivo.');
    }
    onClose();
  }

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 30 }} onClick={onClose} />
      <div className="menu">
        <div className="who">{currentUser.email}</div>
        <button type="button" onClick={() => { toggleTheme(); onClose(); }}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
        </button>
        <button type="button" onClick={download}><Download size={16} /> Descargar respaldo</button>
        <button type="button" onClick={() => file.current.click()}><Upload size={16} /> Restaurar respaldo</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={restore} />
        <button type="button" onClick={logout} style={{ color: 'var(--red)' }}><Lock size={16} /> Bloquear</button>
      </div>
    </>
  );
}

function AppInner() {
  const { currentUser, transactions, rules, viewYm, changeMonth } = useApp();
  const [tab, setTab]       = useState('month');
  const [menu, setMenu]     = useState(false);
  const [sheet, setSheet]   = useState(null); // { item } o { draft }
  const [toast, setToast]   = useState(null);
  const timer = useRef(null);

  const pendingCount = useMemo(
    () => (currentUser ? pendingItems(transactions, rules, currentYm()).filter(i => i.type === 'income').length : 0),
    [currentUser, transactions, rules],
  );

  if (!currentUser) return <LoginPage />;

  function notify(msg, undo) {
    clearTimeout(timer.current);
    setToast({ msg, undo });
    timer.current = setTimeout(() => setToast(null), undo ? 5000 : 2500);
  }

  const openItem = item => setSheet({ item });
  const openDraft = draft => setSheet({ draft: { type: 'expense', status: 'done', ...draft } });
  const monthTabs = tab === 'month' || tab === 'summary';

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-in">
          <span className="brand">My Wallet</span>
          {monthTabs ? (
            <div className="monthnav">
              <button type="button" className="iconbtn" onClick={() => changeMonth(-1)} aria-label="Mes anterior"><ChevronLeft size={18} /></button>
              <span className="label">{monthLabel(viewYm)}</span>
              <button type="button" className="iconbtn" onClick={() => changeMonth(1)} aria-label="Mes siguiente"><ChevronRight size={18} /></button>
            </div>
          ) : <span style={{ marginLeft: 'auto', fontWeight: 600 }}>{TABS.find(t => t[0] === tab)[1]}</span>}
          <button type="button" className="iconbtn" onClick={() => setMenu(m => !m)} aria-label="Menú"><EllipsisVertical size={18} /></button>
        </div>
        {menu && <Menu onClose={() => setMenu(false)} notify={notify} />}
      </header>

      <main className="content">
        {tab === 'month'   && <MonthPage onOpen={openItem} onMore={openDraft} notify={notify} />}
        {tab === 'pending' && <PendingPage onOpen={openItem} notify={notify} />}
        {tab === 'rules'   && <RulesPage notify={notify} />}
        {tab === 'summary' && <SummaryPage onOpen={openItem} notify={notify} />}
      </main>

      <nav className="tabbar">
        <div className="tabbar-in">
          {TABS.map(([id, label, Icon]) => (
            <button key={id} type="button" className={`tab ${tab === id ? 'on' : ''}`} onClick={() => { setTab(id); window.scrollTo(0, 0); }}>
              <Icon size={20} strokeWidth={tab === id ? 2.2 : 1.8} />
              {label}
              {id === 'pending' && pendingCount > 0 && <span className="dot">{pendingCount}</span>}
            </button>
          ))}
        </div>
      </nav>

      {sheet && <EntrySheet key={sheet.item?.id || 'new'} item={sheet.item} draft={sheet.draft} onClose={() => setSheet(null)} onDone={notify} />}

      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && <button type="button" onClick={() => { toast.undo(); setToast(null); }}>Deshacer</button>}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  );
}
