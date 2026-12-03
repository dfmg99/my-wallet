import { useState } from 'react';
import { useApp } from '../context/AppContext';
import PINEntry from '../components/PINEntry';

const inp = {
  width: '100%', background: 'var(--surface2)', border: '1px solid var(--border)',
  borderRadius: 10, padding: '11px 14px', color: 'var(--text)',
  fontSize: 16, outline: 'none', boxSizing: 'border-box',
};

const linkBtn = { background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: 13 };

export default function LoginPage() {
  const { account, unlock, deleteUser } = useApp();

  if (!account) return <CreateAccount />;

  function forgot() {
    if (window.confirm('Sin el PIN no se pueden recuperar los datos. ¿Borrar todo y crear un usuario nuevo?')) deleteUser();
  }

  return (
    <PINEntry
      name={account.name}
      onComplete={unlock}
      footer={<button type="button" onClick={forgot} style={linkBtn}>¿Olvidaste tu PIN?</button>}
    />
  );
}

// ── Primera vez: nombre → PIN → confirmar PIN ─────────
function CreateAccount() {
  const { register } = useApp();
  const [step, setStep]   = useState('name'); // name | pin | confirm
  const [name, setName]   = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState('');

  if (step === 'pin') {
    return (
      <PINEntry
        key="pin"
        name={name}
        title="Crea tu PIN de 4 números"
        onComplete={p => { setFirst(p); setStep('confirm'); return true; }}
        footer={<button type="button" onClick={() => setStep('name')} style={linkBtn}>← Volver</button>}
      />
    );
  }

  if (step === 'confirm') {
    return (
      <PINEntry
        key="confirm"
        name={name}
        title="Repite tu PIN"
        errorText="No coincide, inténtalo otra vez"
        onComplete={async p => { if (p !== first) return false; await register(name, p); return true; }}
        footer={<button type="button" onClick={() => setStep('pin')} style={linkBtn}>← Cambiar PIN</button>}
      />
    );
  }

  function next(e) {
    e.preventDefault();
    if (!name.trim()) return setError('Escribe tu nombre.');
    setName(name.trim()); setError(''); setStep('pin');
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 20, padding: 32, width: 400, maxWidth: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--accent)', letterSpacing: '-0.5px' }}>
            My <span style={{ color: 'var(--text)' }}>Wallet</span>
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 8 }}>Crear usuario</div>
        </div>
        <form onSubmit={next} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>Nombre</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Tu nombre" autoFocus style={inp} />
          </div>
          {error && <div style={{ fontSize: 13, color: 'var(--red)' }}>{error}</div>}
          <button type="submit" style={{ background: 'var(--accent)', border: 'none', borderRadius: 12, color: '#fff', padding: 13, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
            Continuar
          </button>
          <div style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
            Tus datos se guardan en este dispositivo.
          </div>
        </form>
      </div>
    </div>
  );
}
