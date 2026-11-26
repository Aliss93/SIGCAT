# SIGCAT · Módulo de Notificaciones

Stack del informe: TypeScript, Next.js (App Router), React, PostgreSQL, Prisma, Socket.IO.
Además: Zod (validación), node-cron (tareas programadas), Nodemailer (correo), Vitest (pruebas).
Versiones fijadas: Next 14.2.35, Prisma 6.19.3, Socket.IO 4.8.1, Zod 3.25.76.

## Casos de uso implementados (numeración provisional dcu09 a dcu13)

| Caso de uso | Dónde está |
|---|---|
| dcu09 Enviar confirmación de reserva (R-N3) | `servicio.notificarEvento` con `RESERVA_CREADA` |
| dcu10 Enviar recordatorio programado (R-N2) | `servicio.procesarRecordatorios` (corre cada minuto en `server.ts`) |
| dcu11 Notificar cambios al barbero (R-N1, R-N4) | `servicio.notificarEvento` con `RESERVA_CREADA`, `RESERVA_CANCELADA`, `RESERVA_REPROGRAMADA` |
| dcu12 Consultar notificaciones (R-N7) | /notificaciones, campana del encabezado, `GET /api/notificaciones` |
| dcu13 Configurar anticipación (R-N5) | /admin/notificaciones/configuracion |
| R-N6 correo + notificación interna | Nodemailer + bandeja + Socket.IO |
| R-N8 historial con estado | /admin/notificaciones/historial |
| R-N9 reintentos | `servicio.reintentarFallidos` (cada 5 min, máx. 3 intentos) |
| R-N10 sin duplicados | clave única por notificación |
| R-N11 privacidad | los mensajes nunca incluyen teléfono ni correo del cliente |

No incluidos (prioridad baja, quedan en el product backlog): R-N12 (aviso de retraso del siguiente turno) y R-N13 (aviso al cliente por ausencia del barbero).

## Puesta en marcha (paso a paso)

1. **Requisitos:** Node.js 20 o superior y PostgreSQL instalado y encendido.
2. `npm install`
3. En PostgreSQL: `CREATE DATABASE sigcat;`
4. Copia `.env.example` como `.env` y cambia `TU_CLAVE` por la clave de tu PostgreSQL.
5. `npx prisma db push` (crea las tablas y genera el cliente de Prisma).
6. `npm run dev` y abre http://localhost:3000
   (se usa un servidor propio, `server.ts`: ejecuta Next.js, Socket.IO y el temporizador).
7. **Probar sin el módulo de Reservas:** entra a /dev/simulador, pulsa «Crear usuarios de ejemplo», recarga y:
   - Abre dos pestañas: en una elige al **barbero** y en la otra usa el simulador.
   - «Nueva reserva» → el barbero recibe el aviso al instante (campana y mensaje emergente); el cliente recibe la confirmación.
   - «Cancelar» y «Reprogramar» → nuevos avisos al barbero.
   - Recordatorio: «Crear reserva que empieza en 45 min» y luego «Ejecutar recordatorios ahora» → el cliente recibe el recordatorio (también sale solo cada minuto).
   - Como **administrador**: /admin/notificaciones/configuracion (1 o 2 horas) y /admin/notificaciones/historial.
8. **Pruebas unitarias (sin base de datos):** `npm test`
9. **Prueba de integración con la base real (recomendada):** crea la base `sigcat_test`, ejecuta `db push` apuntando a ella y corre:
   - Linux/Mac: `TEST_DATABASE_URL="postgresql://postgres:CLAVE@localhost:5432/sigcat_test" npm test`
   - Windows PowerShell: `$env:TEST_DATABASE_URL="postgresql://postgres:CLAVE@localhost:5432/sigcat_test"; npm test`

   Esa prueba BORRA datos de usuarios, reservas y notificaciones: usa solo la base de pruebas.

## Correo

Sin `SMTP_HOST` en el `.env`, los correos NO se envían: se muestran en la consola (modo desarrollo).
Para enviarlos de verdad, completa `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` y `CORREO_REMITENTE`
con los datos de tu proveedor (por ejemplo, el SMTP de Resend o de Gmail con contraseña de aplicación).

## Cómo lo usa el módulo de Reservas

Cuando Reservas cree, cancele o reprograme una cita, debe llamar (sin `await`, para no retrasar la respuesta):

```ts
import { servicioNotificaciones } from "@/modules/notificaciones";

void servicioNotificaciones
  .notificarEvento({ tipo: "RESERVA_CREADA", reservaId: reserva.id }) // o RESERVA_CANCELADA / RESERVA_REPROGRAMADA
  .catch(console.error);
```

## Organización

```
prisma/schema.prisma                         Notificacion, ConfiguracionNotificaciones (+ Usuario y Reserva PROVISIONALES)
server.ts                                    Next.js + Socket.IO + temporizadores
src/modules/notificaciones/
  servicio.ts                                Reglas de negocio (no depende de Prisma, Next ni Socket.IO)
  mensajes.ts / schemas.ts / tipos.ts        Plantillas, validaciones y contratos
  repositorio.prisma.ts                      Acceso a datos de notificaciones
  fuente-reservas.prisma.ts                  ÚNICO archivo que lee Reserva y Usuario de otros módulos
  mensajero.ts / tiempo-real.ts              Correo y Socket.IO
  handlers.ts                                Respuestas HTTP
src/app/api/...  src/app/...                 Rutas y pantallas
tests/                                       Pruebas
```

## Autenticación temporal (importante)

Con `PERMITIR_AUTH_DE_PRUEBA="true"` la sesión se toma de las cabeceras `x-usuario-id` y `x-rol`
(y del `auth` del socket). **Es inseguro: solo sirve para desarrollar.** Cuando exista el login real (JWT):

1. En `src/lib/auth.ts`, reemplaza el cuerpo de `obtenerSesion()` y de `sesionDesdeHandshake()` para leer y verificar el JWT.
2. Pon `PERMITIR_AUTH_DE_PRUEBA="false"`; con eso se desactivan el simulador y el selector de usuario.
3. Elimina `src/app/api/dev`, `src/app/dev` y el selector de `EncabezadoApp.tsx`.

## Integrarlo al proyecto del equipo

1. Copia `src/modules/notificaciones`, `src/app/api/{notificaciones,configuracion,admin}`, las pantallas,
   `src/components`, `src/lib/{api,auth,http,errores}.ts`, `server.ts` y `tests/`.
2. Agrega a su `schema.prisma` SOLO los modelos `Notificacion`, `ConfiguracionNotificaciones` y los enums de notificación.
   NO copies `Usuario` ni `Reserva`: usa los del equipo y adapta `fuente-reservas.prisma.ts` a sus nombres de campos.
3. Instala: `npm i socket.io socket.io-client node-cron nodemailer tsx cross-env` y `npm i -D @types/node-cron @types/nodemailer`.
4. Cambia los scripts `dev` y `start` para usar `server.ts` (ver `package.json`).
5. **Despliegue en Railway:** debe ser un servicio web continuo (no sin servidor), porque Socket.IO y el temporizador necesitan un proceso siempre activo.
