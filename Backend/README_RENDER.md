# Desplegar la API en Render

La API corre en Render como servicio web con Docker, a partir de `Backend/Dockerfile`.
La base de datos y los archivos siguen en Supabase. La configuración del servicio
está en [`render.yaml`](../render.yaml), en la raíz del repo.

```text
Navegador ──> Vercel (Next.js) ──X-Internal-Api-Key──> Render (API) ──> Supabase (PostgreSQL + Storage)
     └───────────── WebSocket /hubs/tiempo-real ──────────┘
```

## 1. Preparar Supabase

1. Crea un proyecto para DomisRous. No reutilices ninguna base heredada.
2. En **Storage**, crea dos buckets:
   - uno **privado** para los documentos de los vehículos (por ejemplo, `documentos`);
   - uno **público** para las fotos de perfil (por ejemplo, `perfiles`).
3. En **Connect**, copia la cadena del **Session pooler** (puerto 5432). La conexión
   directa (`db.<ref>.supabase.co`) solo funciona por IPv6, y Render no la alcanza.
   Escríbela en el formato de Npgsql:

   ```text
   Host=aws-0-<region>.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.<ref>;Password=<contraseña>;SSL Mode=Require
   ```

4. En **Project Settings > API**, copia la **URL** del proyecto y la clave **service_role**.
   Esa clave salta todas las reglas de acceso: guárdala solo en Render.

## 2. Crear el servicio en Render

1. Entra a **Dashboard > New > Blueprint** y conecta el repositorio `DomisRous`.
   Render lee `render.yaml` y propone el servicio `domisrous-api`.
2. Te pedirá las variables marcadas con `sync: false`:

| Variable | Valor |
| --- | --- |
| `ConnectionStrings__Supabase` | La cadena del paso 1.3 |
| `Supabase__Url` | `https://<ref>.supabase.co` |
| `Supabase__ServiceKey` | La clave `service_role` |
| `Supabase__Storage__Bucket` | El nombre del bucket privado |
| `Supabase__Storage__BucketPerfiles` | El nombre del bucket público |
| `TiempoReal__OrigenesPermitidos` | El origen del frontend, por ejemplo `https://domisrous.vercel.app` (sin `/` al final). Si hay varios, sepáralos con comas. |

`INTERNAL_API_KEY` la genera Render. `ASPNETCORE_ENVIRONMENT=Production` y
`Migraciones__AplicarAlIniciar=true` ya vienen en el Blueprint.

3. Aplica el Blueprint. En el primer arranque, la API crea las tablas en Supabase.
4. Comprueba que responde: `https://<servicio>.onrender.com/salud` debe devolver
   `{"estado":"ok"}`. Las rutas `/api/...` responden `401` sin la clave interna: es lo esperado.

Cada push a `Main` que cambie `Backend/` (sin contar `Backend/Tests/`) vuelve a desplegar el servicio.

## 3. Conectar el frontend (Vercel)

En el proyecto de Vercel (con **Root Directory** = `Frontend`):

| Variable | Valor |
| --- | --- |
| `VITE_API_URL` | `https://<servicio>.onrender.com` (sin `/api`) |
| `INTERNAL_API_KEY` | La misma que generó Render (en **Environment** del servicio) |

Las demás variables del frontend están en
[`Frontend/README_BASE_DATOS.md`](../Frontend/README_BASE_DATOS.md). Vuelve a desplegar
Vercel después de cambiarlas.

## 4. Dar el rol de administrador

El comando `--hacer-administrador` necesita una consola, y el plan gratuito de Render no la
tiene. Usa el **SQL Editor** de Supabase:

```sql
UPDATE "Usuarios" SET es_administrador = true WHERE lower("Correo") = lower('correo@dominio.com');
```

## Límites del plan gratuito

- El servicio **se suspende tras 15 minutos sin tráfico**, y la siguiente petición tarda
  alrededor de un minuto en despertarlo. Mientras está suspendido se cierran las
  conexiones de tiempo real, y la app sigue funcionando con consultas HTTP.
- No hay paso previo al despliegue ni consola. Por eso las migraciones se aplican al
  arrancar (`Migraciones__AplicarAlIniciar`).
- Para producción usa el plan `starter` o superior: en `render.yaml`, cambia `plan`.
- La API guarda en memoria los tickets de tiempo real y el límite de intentos de login:
  mantenla en **una sola instancia**.
