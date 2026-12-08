# Flujo de sesión

La sesión del navegador se gestiona en el frontend:

1. La interfaz de login está en `Frontend/src/features/login`.
2. La ruta `Frontend/app/api/login/route.ts` atiende el inicio de sesión.
3. `Frontend/src/lib/auth.ts` firma y verifica JWT con `jose`.
4. El token se guarda en la cookie `sesion`, con una duración definida en ese módulo.
5. Las rutas protegidas consultan la sesión antes de procesar acciones.

El registro está en `Frontend/src/features/register` y `Frontend/app/api/registro/route.ts`. La entidad de cuenta es [[Dominio - Usuario]].

Relacionado con [[Mapa - Frontend]], [[Mapa - Backend]] y [[Mapa - Arquitectura]].

