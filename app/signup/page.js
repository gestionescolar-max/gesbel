'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import Header from '@/components/Header';

export default function SignupPage() {
  const [dni, setDni] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState(null);
  const router = useRouter();

  async function registrarse() {
    if (!dni.trim() || !email.trim() || password.length < 6) {
      setStatus({ tipo: 'error', mensaje: 'Completá tu DNI, un email válido y una contraseña de al menos 6 caracteres.' });
      return;
    }
    setStatus({ tipo: 'loading', mensaje: 'Verificando tu DNI…' });

    const { data: filas, error: errProfesor } = await supabase.rpc('buscar_profesor_por_dni', { p_dni: dni.trim() });
    if (errProfesor) { setStatus({ tipo: 'error', mensaje: `Error de conexión: ${errProfesor.message}` }); return; }
    const profesor = filas?.[0];
    if (!profesor) { setStatus({ tipo: 'error', mensaje: 'No encontramos ningún profesor con ese DNI en el sistema. Pedile al equipo directivo que te den de alta antes de registrarte.' }); return; }
    const nombreMostrado = [profesor.apellido, profesor.nombre].filter(Boolean).join(', ');
    if (profesor.tiene_cuenta) { setStatus({ tipo: 'error', mensaje: `Ya existe una cuenta creada para ${nombreMostrado}. Si sos vos y olvidaste la contraseña, usá "¿Olvidaste tu contraseña?" en el login.` }); return; }

    setStatus({ tipo: 'loading', mensaje: 'Creando tu cuenta…' });
    const { data: authData, error: errAuth } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { dni: dni.trim() } },
    });
    if (errAuth) { setStatus({ tipo: 'error', mensaje: `No se pudo crear la cuenta: ${errAuth.message}` }); return; }
    if (!authData.user) { setStatus({ tipo: 'error', mensaje: 'No se pudo crear la cuenta — es posible que ese email ya esté registrado. Probá con "¿Olvidaste tu contraseña?" en el login.' }); return; }

    if (authData.session) { router.push('/materias'); }
    else { setStatus({ tipo: 'ok', mensaje: `¡Listo, ${nombreMostrado}! Te enviamos un email de confirmación — abrilo y después ingresá con tu email y contraseña.` }); }
  }

  return (
    <>
      <Header docente={null} />
      <main>
        <div className="center-card">
          <h2>Crear mi cuenta</h2>
          <p className="hint">Solo hace falta una vez. Usamos tu DNI para encontrarte entre los profesores ya cargados en el sistema y vincular tu cuenta nueva con tus materias.</p>
          <div className="field"><label>DNI</label><input type="text" value={dni} onChange={(e) => setDni(e.target.value)} placeholder="Ej: 24665069" /></div>
          <div className="field"><label>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu-email@ejemplo.com" /></div>
          <div className="field"><label>Contraseña</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" /></div>
          <button className="btn block" onClick={registrarse}>Crear cuenta</button>
          {status && <div className={`status ${status.tipo}`}>{status.mensaje}</div>}
          <p className="hint" style={{ marginTop: 16, marginBottom: 0 }}>¿Ya tenés cuenta? <Link href="/" style={{ color: 'var(--accent)', fontWeight: 600 }}>Ingresá acá</Link></p>
        </div>
      </main>
    </>
  );
}
