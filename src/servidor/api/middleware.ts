import type { Request, Response, NextFunction } from 'express';
import { obtenerSupabase } from '../db/supabase.js';
import { obtenerJugadorPorToken } from '../db/consultas.js';
import { esCorreoProfesor, MENSAJE_DOMINIO } from './dominio.js';
import { configDeSesion } from '../../compartido/configuracion.js';
import type { ConfigSesion } from '../../compartido/configuracion.js';

export interface RequestProfesor extends Request {
  profesorId: string;
}

export interface RequestJugador extends Request {
  jugador: {
    id: string;
    nombre: string;
    sesionId: string;
    sesionEstado: string;
    grupo: string | null;
    consentimiento: boolean;
    config: ConfigSesion;
  };
}

export async function autenticarProfesor(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token requerido' });
    return;
  }

  const token = auth.slice(7);
  const sb = obtenerSupabase();
  const { data, error } = await sb.auth.getUser(token);

  if (error || !data.user) {
    res.status(401).json({ error: 'Token inválido' });
    return;
  }
  // También bloquea cuentas creadas antes de la restricción de dominio
  if (!esCorreoProfesor(data.user.email)) {
    res.status(403).json({ error: MENSAJE_DOMINIO });
    return;
  }

  (req as RequestProfesor).profesorId = data.user.id;
  next();
}

export async function autenticarJugador(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token requerido' });
    return;
  }

  const token = auth.slice(7);

  try {
    const jugador = await obtenerJugadorPorToken(token);
    if (!jugador) {
      res.status(401).json({ error: 'Token inválido' });
      return;
    }

    const sesion = jugador.sesiones_juego as Record<string, unknown>;
    (req as RequestJugador).jugador = {
      id: jugador.id,
      nombre: jugador.nombre,
      sesionId: sesion.id as string,
      sesionEstado: sesion.estado as string,
      grupo: jugador.grupo ?? null,
      consentimiento: jugador.consentimiento ?? false,
      config: configDeSesion(sesion),
    };
    next();
  } catch (err) {
    console.error(`[${new Date().toISOString()}] Error de autenticación de jugador:`, err);
    res.status(500).json({ error: 'Error de autenticación' });
  }
}

// Las rutas de juego (decisiones, ciclos, votación y cierre) no existen en el modo informativo
export function soloModoCompleto(req: Request, res: Response, next: NextFunction): void {
  if ((req as RequestJugador).jugador?.config?.modo === 'informativo') {
    res.status(403).json({ error: 'Esta función no está disponible en esta sesión.', modoInformativo: true });
    return;
  }
  next();
}

// Idempotencia: el navegador manda una clave por cada acción del participante (Idempotency-Key).
// Un envío repetido con la misma clave recibe la respuesta del primero en lugar de ejecutarse otra vez.
const TTL_IDEMPOTENCIA = 10 * 60_000;
const MAX_IDEMPOTENCIA = 5000;
const respuestas = new Map<string, { estado: number; cuerpo: unknown; vence: number } | Promise<void>>();

function limpiarIdempotencia(ahora: number) {
  if (respuestas.size < MAX_IDEMPOTENCIA) return;
  for (const [k, v] of respuestas) if (!(v instanceof Promise) && v.vence < ahora) respuestas.delete(k);
}

export async function idempotente(req: Request, res: Response, next: NextFunction): Promise<void> {
  const clave = req.headers['idempotency-key'];
  const jugador = (req as RequestJugador).jugador;
  if (typeof clave !== 'string' || !clave || clave.length > 80 || !jugador) { next(); return; }
  const k = `${jugador.id}:${req.path}:${clave}`;
  const ahora = Date.now();
  limpiarIdempotencia(ahora);

  let previa = respuestas.get(k);
  // Si el primer envío sigue en curso, se espera a que termine
  if (previa instanceof Promise) { await previa; previa = respuestas.get(k); }
  if (previa && !(previa instanceof Promise) && previa.vence >= ahora) {
    res.setHeader('Idempotent-Replay', 'true');
    res.status(previa.estado).json(previa.cuerpo);
    return;
  }

  let terminar!: () => void;
  respuestas.set(k, new Promise<void>(r => { terminar = r; }));
  const json = res.json.bind(res);
  res.json = (cuerpo: unknown) => {
    // Los errores del servidor no se guardan: el participante puede reintentar con la misma clave
    if (res.statusCode < 500) respuestas.set(k, { estado: res.statusCode, cuerpo, vence: Date.now() + TTL_IDEMPOTENCIA });
    else respuestas.delete(k);
    terminar();
    return json(cuerpo);
  };
  res.on('close', () => { if (respuestas.get(k) instanceof Promise) { respuestas.delete(k); terminar(); } });
  next();
}
