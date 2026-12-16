# Datos y despliegue

El frontend Next.js actúa como una capa de aplicación: sus rutas validan la
sesión y se comunican con la API ASP.NET Core. El backend es quien usa Entity
Framework Core para acceder a PostgreSQL en las funciones de viajes,
reservas, usuarios, vehículos y mensajes.

## Variables de entorno

En Vercel configura:

| Variable | Uso |
| --- | --- |
| `VITE_API_URL` | URL pública HTTPS del backend ASP.NET Core, sin agregar `/api`. |
| `SESSION_SECRET` | Secreto privado para firmar las sesiones del frontend. Mínimo 32 caracteres aleatorios; con menos, el inicio de sesión falla. |
| `INTERNAL_API_KEY` | Clave compartida entre Next.js y el backend. El backend la exige en todas las rutas `/api`. |
| `ORIGENES_PERMITIDOS` | Opcional. Orígenes adicionales (separados por coma) desde los que se aceptan POST/PUT/DELETE a `/api`. Solo hace falta si un proxy cambia el `Host` y las solicitudes legítimas reciben 403. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Credenciales OAuth de Google para el inicio de sesión con Google. |
| `GOOGLE_REDIRECT_URI` | URL de callback registrada en Google. En producción: la URL pública de DomisRous, por ejemplo `https://domisrous.vercel.app/api/auth/google/callback`. Su origen también se usa para las redirecciones finales. Si falta, se usa el origen de la solicitud. |
| `SIGNALR_HUB_URL` | Opcional. URL pública del Hub de tiempo real; por defecto `VITE_API_URL` + `/hubs/tiempo-real`. `off` lo desactiva (la app sigue con sus consultas HTTP). Solo HTTPS en producción. Entra en la CSP al compilar: si cambia, vuelve a desplegar. Ver [`README_TIEMPO_REAL.md`](../README_TIEMPO_REAL.md). |

En Google Cloud Console (APIs y servicios > Credenciales > ID de cliente OAuth)
agrega el dominio público de DomisRous, por ejemplo `https://domisrous.vercel.app`, en "Orígenes autorizados de JavaScript" y
`https://domisrous.vercel.app/api/auth/google/callback` en "URI de redireccionamiento
autorizados". Si usas también `www`, agrégalo igual y redirige uno al otro.

El flujo pide los scopes `openid`, `email` y `profile` (no sensibles; en la
pantalla de consentimiento basta con tenerlos listados). Con Google también se
puede crear una cuenta con cualquier correo que Google haya verificado: la identidad
pendiente viaja en la cookie `google_registro`, firmada con una clave derivada
de `SESSION_SECRET`. No requiere variables nuevas.

En el backend, `Cors__OrigenesPermitidos` es opcional y está vacío por defecto:
el navegador no llama a la API directamente, así que no hace falta abrir CORS.

La única conexión directa del navegador al backend es el WebSocket de tiempo
real (`/hubs/tiempo-real`, fuera de `/api`), autenticado con un ticket de un solo
uso que entrega Next.js. Configura en el backend `TiempoReal__OrigenesPermitidos`
con el origen público del frontend (por ejemplo `https://domisrous.vercel.app`); si queda
vacío, ningún navegador conecta y la app usa solo HTTP. No hace falta CORS: el
cliente usa WebSocket sin negociación.

Al desplegar una versión del backend que protege rutas nuevas, publica primero
el frontend: una versión anterior que no envíe la clave en esas rutas recibiría
401.

Configúralas para los entornos de Vercel que uses (Production y Preview) y
vuelve a desplegar después de modificarlas. No uses `localhost` como URL del
backend en Vercel. Configura la misma `INTERNAL_API_KEY` como variable privada
en el servicio del backend; genera una clave aleatoria y no la publiques.

El backend se despliega en Render y configura su conexión a PostgreSQL mediante
`ConnectionStrings__Supabase`; ver [`Backend/README_RENDER.md`](../Backend/README_RENDER.md).
El frontend no se conecta a PostgreSQL: todo acceso a datos pasa por la API.

## Viajes y reservas

Las rutas de Next.js conservan las comprobaciones de sesión y reenvían las
operaciones a la API:

- `GET` y `POST /api/Viajes`: listar, filtrar y publicar viajes.
- `PUT` y `DELETE /api/Viajes/{id}`: editar y eliminar viajes.
- `POST /api/Viajes/{id}/reservar`: aceptar un viaje.
- `GET` y `DELETE /api/Viajes/reserva-activa/{idUsuario}`: consultar y cancelar
  la reserva activa.

La API aplica los filtros y escribe los viajes y reservas en PostgreSQL.

## Migraciones

El esquema parte de una sola migración inicial (`Inicial`). En desarrollo el
backend aplica las migraciones al arrancar, y en Render también, porque
`Migraciones__AplicarAlIniciar=true`.

Las migraciones nuevas no se generan en local: se generan con GitHub Actions
([`.github/workflows/migracion.yml`](../.github/workflows/migracion.yml)).

1. Haz los cambios del modelo en una rama llamada `migracion/<Nombre>`
   (por ejemplo, `migracion/AgregarPedidos`) y súbela.
2. El flujo genera la migración `<Nombre>`, corre las pruebas y la sube como un
   commit nuevo en la misma rama.
3. Abre el pull request hacia `Main`. La CI falla si un cambio del modelo no
   tiene su migración.

Para aplicarlas a mano desde un equipo con .NET, configura
`ConnectionStrings__Supabase` y ejecuta desde la raíz:

```powershell
dotnet tool restore
dotnet dotnet-ef database update --project Backend\Backend.csproj --startup-project Backend\Backend.csproj
```

## Comprobaciones locales

Desde la raíz del repositorio:

```powershell
dotnet build Backend\Backend.csproj
npm --prefix Frontend run build
```
