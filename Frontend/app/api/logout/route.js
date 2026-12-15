// Cierra la sesión eliminando la cookie (y bloquea la central si estaba abierta).
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { NOMBRE_COOKIE_SESION } from '../../../src/lib/auth';
import { NOMBRE_COOKIE_CENTRAL } from '../../../src/lib/central/seguridadCentral';

export async function POST() {
  const almacen = await cookies();
  almacen.delete(NOMBRE_COOKIE_SESION);
  almacen.delete(NOMBRE_COOKIE_CENTRAL);
  return NextResponse.json({ ok: true });
}
