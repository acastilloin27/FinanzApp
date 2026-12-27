# FinanzApp

Aplicación responsive de finanzas personales con React, Vite, Tailwind CSS, Express, Prisma y PostgreSQL. Los datos son reales y pertenecen a la cuenta autenticada; el proyecto no crea cuentas de demostración ni precarga transacciones ficticias.

## Funcionalidades

- Registro, inicio y cierre de sesión; recuperación de contraseña mediante SMTP y cambio de clave.
- Sesión JWT en cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción. El versionado de sesión invalida los JWT anteriores al cambiar clave o cerrar sesión.
- Dashboard con balance acumulado, ingresos y gastos del mes, porcentaje de ahorro, comparación con el mes anterior, evolución semestral, gastos por categoría y movimientos recientes.
- CRUD de movimientos con fechas, descripciones, categorías y filtros combinables.
- Presupuestos mensuales por categoría, gasto calculado desde movimientos, saldo restante y alertas al 80% o al superar el límite.
- Metas de ahorro con avance, monto acumulado y fecha objetivo.
- Reportes mensuales y anuales con desglose y exportación CSV.
- Perfil con moneda, tema claro/oscuro y URL de foto opcional.
- Categorías iniciales de gastos e ingresos sincronizadas mediante el seed.
- Endpoints privados con autorización por usuario, esquemas Zod, limitación de solicitudes en autenticación y errores centralizados.

## Estructura

```text
src/
  components/        Componentes reutilizables y navegación
  contexts/          Sesión de usuario y notificaciones
  lib/               Cliente API y formato de moneda/fechas
  pages/             Autenticación, dashboard y módulos financieros
server/
  app.js             Middleware, rutas y servidor frontend/API
  auth.js            Cookies JWT y protección de endpoints
  auth-routes.js     Registro, sesión y recuperación de contraseña
  routes.js          Dashboard, movimientos, presupuestos, metas y reportes
  validation.js      Validación de datos de entrada
prisma/
  schema.prisma      Modelo PostgreSQL y relaciones
  seed.js            Catálogo inicial de categorías
```

## Requisitos y ejecución local

Necesitas Node.js 22.18+ y una instancia PostgreSQL 14+.

1. Copia `.env.example` a `.env`; configura `DATABASE_URL` con tu instancia PostgreSQL y un `JWT_SECRET` aleatorio de al menos 32 caracteres.
2. Instala las dependencias: `npm install`.
3. Crea las tablas y genera Prisma Client:

   ```powershell
   npm run db:generate
   npx prisma migrate dev --name init
   npm run db:seed
   ```

4. Para habilitar recuperación de contraseña, configura `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` y `APP_ORIGIN`.
5. Inicia frontend y API: `npm run dev`.

Frontend: http://localhost:5173 · API: http://localhost:3001/api/health

Vite reenvía `/api` a Express durante desarrollo. Para producción, configura las variables de entorno, ejecuta `npm run build` y `npm start`; Express sirve `dist/` y la API desde el mismo origen. Las migraciones de producción deben aplicarse con `npx prisma migrate deploy`. No publiques `.env`.

## Endpoints principales

| Método | Ruta | Acceso |
| --- | --- | --- |
| POST | `/api/auth/register`, `/login`, `/logout` | Público / sesión |
| POST | `/api/auth/forgot-password`, `/reset-password` | Público |
| GET | `/api/auth/me` | Sesión |
| PATCH | `/api/auth/password` | Sesión |
| GET | `/api/dashboard?month=AAAA-MM` | Sesión |
| GET, POST | `/api/transactions` | Sesión |
| GET, PUT, DELETE | `/api/transactions/:id` | Propietario |
| GET, POST, DELETE | `/api/budgets` | Sesión / propietario |
| GET, POST, PUT, DELETE | `/api/goals` | Sesión / propietario |
| GET | `/api/reports?period=month\|year&year=AAAA&month=MM` | Sesión |
| GET, PATCH | `/api/profile` | Sesión |

Los montos se guardan como `DECIMAL(14,2)` y se serializan como números en la API. Las fechas de movimientos, presupuestos y objetivos se guardan como fechas PostgreSQL sin hora. El saldo y los reportes se calculan a partir de las transacciones registradas.

## Comprobaciones

```powershell
npm test
npm run build
npx prisma validate
```
