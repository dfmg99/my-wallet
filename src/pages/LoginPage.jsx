import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { normEmail } from '../utils/format';
import PINEntry from '../components/PINEntry';

const inp = {
  width: '100%', background: 'var(--surface2)', border: '1px solid var(--border)',
  borderRadius: 10, padding: '11px 14px', color: 'var(--text)',
  fontSize: 16, outline: 'none', boxSizing: 'border-box',
};

const linkBtn = { background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: 13, padding: 4, whiteSpace: 'nowrap' };
const isEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

// Como la banca en línea: correo (se puede recordar) → PIN.
// Si el correo está recordado, se va directo al PIN.
export default function LoginPage() {
  const { unlock, register, hasAccount, hasAnyAccount, remembered, setRemembered, deleteUser } = useApp();
  const startRemembered = remembered && hasAccount(remembered);
  const [step, setStep]         = useState(startRemembered ? 'pin' : hasAnyAccount() ? 'email' : 'create'); // email | pin | create | newPin | confirm
  const [email, setEmail]       = useState(remembered);
  const [remember, setRemember] = useState(true);
  const [first, setFirst]       = useState('');
  const [error, setError]       = useState('');

  function go(next) { setError(''); setStep(next); }

  function submitEmail(e) {
    e.preventDefault();
    if (!isEmail(email)) return setError('Escribe un correo válido.');
    if (step === 'create') {
      if (hasAccount(email, true)) return setError('Ya existe un usuario con ese correo. Inicia sesión.');
      return go('newPin');
    }
    if (!hasAccount(email)) return setError('No hay un usuario con ese correo en este dispositivo.');
    go('pin');
  }

  async function enter(pin) {
    if (!(await unlock(email, pin))) return false;
    setRemembered(remember ? normEmail(email) : '');
    return true;
  }

  async function create(pin) {
    if (pin !== first) return false;
    try {
      await register(email, pin);
    } catch (err) { setError(err.message); go('create'); return true; }
    setRemembered(remember ? normEmail(email) : '');
    return true;
  }

  function forgot() {
    if (window.confirm('Sin el PIN no se pueden recuperar los datos de este usuario. ¿Borrarlo y crearlo de nuevo?')) {
      deleteUser(email);
      go('create');
    }
  }

  if (step === 'pin') {
    return (
      <PINEntry
        key="pin"
        name={normEmail(email)}
        onComplete={enter}
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <button type="button" onClick={() => { setRemembered(''); setEmail(''); go('email'); }} style={linkBtn}>Cambiar usuario</button>
            <button type="button" onClick={forgot} style={linkBtn}>Olvidé mi PIN</button>
          </div>
        }
      />
    );
  }

  if (step === 'newPin') {
    return (
      <PINEntry
        key="newPin"
        name={normEmail(email)}
        title="Crea tu PIN de 4 números"
        onComplete={p => { setFirst(p); go('confirm'); return true; }}
        footer={<button type="button" onClick={() => go('create')} style={linkBtn}>← Volver</button>}
      />
    );
  }

  if (step === 'confirm') {
    return (
      <PINEntry
        key="confirm"
        name={normEmail(email)}
        title="Repite tu PIN"
        errorText="No coincide, inténtalo otra vez"
        onComplete={create}
        footer={<button type="button" onClick={() => go('newPin')} style={linkBtn}>← Cambiar PIN</button>}
      />
    );
  }

  const creating = step === 'create';

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, padding: 32, width: 400, maxWidth: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--accent)', letterSpacing: '-0.5px' }}>
            My <span style={{ color: 'var(--text)' }}>Wallet</span>
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 8 }}>{creating ? 'Crear usuario' : 'Iniciar sesión'}</div>
        </div>
        <form onSubmit={submitEmail} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>Usuario (correo)</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="correo@ejemplo.com"
              autoComplete="username" autoCapitalize="none" autoFocus style={inp} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--muted)', cursor: 'pointer' }}>
            <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ accentColor: 'var(--accent)', width: 16, height: 16 }} />
            Recordar usuario
          </label>
          {error && <div style={{ fontSize: 13, color: 'var(--red)' }}>{error}</div>}
          <button type="submit" style={{ background: 'var(--accent)', border: 'none', borderRadius: 12, color: '#fff', padding: 13, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
            Continuar
          </button>
          <button type="button" onClick={() => go(creating ? 'email' : 'create')} style={{ ...linkBtn, color: 'var(--accent)' }}>
            {creating ? '¿Ya tienes usuario? Iniciar sesión' : 'Crear usuario nuevo'}
          </button>
          <div style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
            Tus datos se guardan en este dispositivo.
          </div>
        </form>
      </div>
    </div>
  );
}
