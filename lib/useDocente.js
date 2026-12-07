'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

export function useDocente() {
  const [docente, setDocente] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let activo = true;
    let saliendo = false;

    async function salirPorMotivo(motivo) {
      saliendo = true;
      await supabase.auth.signOut();
      router.push(`/?motivo=${motivo}`);
    }

    async function cargar() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!activo) return;

      if (!session) {
        if (pathname !== '/' && pathname !== '/signup') router.push('/');
        else setCargando(false);
        return;
      }

      const { data: perfil, error: errPerfil } = await supabase
        .from('perfiles')
        .select(`
          profesor_id, rol, es_admin, es_directivo, es_secretaria, es_legajos, es_preceptor,
          profesores ( id, nombre, apellido, legajo, categoria, es_docente )
        `)
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (!activo) return;

      // Error técnico (RLS, red, columna inexistente): NO redirigir, mostrarlo
      if (errPerfil) {
        console.error('Error cargando perfil:', errPerfil);
        setError('No se pudo cargar tu perfil. Recargá la página; si sigue, avisá a dirección.');
        setCargando(false);
        return;
      }

      // Usuario de Auth sin fila en perfiles: cerrar sesión para cortar el loop
      if (!perfil) {
        if (pathname !== '/') await salirPorMotivo('sin-perfil');
        else setCargando(false);
        return;
      }

      const puedeAdministrar = Boolean(perfil.es_admin || perfil.es_directivo || perfil.es_secretaria);
      const flags = {
        rol: perfil.rol,
        esAdmin: Boolean(perfil.es_admin),
        esDirectivo: Boolean(perfil.es_directivo),
        esSecretaria: Boolean(perfil.es_secretaria),
        esLegajos: Boolean(perfil.es_legajos),
        esPreceptor: Boolean(perfil.es_preceptor),
        puedeAdministrar,
      };

      if (perfil.profesores) {
        const p = perfil.profesores;
        setDocente({
          ...p,
          nombreCompleto: [p.apellido, p.nombre].filter(Boolean).join(', '),
          ...flags,
        });
      } else if (puedeAdministrar || perfil.es_preceptor) {
        setDocente({ id: null, nombre: session.user.email, nombreCompleto: session.user.email, ...flags });
      } else {
        await salirPorMotivo('sin-vinculo');
        return;
      }
      setCargando(false);
    }

    cargar();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !saliendo) router.push('/');
    });
    return () => { activo = false; sub.subscription.unsubscribe(); };
  }, [router, pathname]);

  return { docente, cargando, error };
}