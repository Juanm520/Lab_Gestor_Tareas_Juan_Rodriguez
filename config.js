// Configuracion de la conexion con el backend.

// URL base de la API (Spring Boot).
export const API_BASE_URL = 'https://gestor-de-tareas-backend-ou3r.onrender.com/api/'

// Tiempo maximo de espera de una peticion antes de considerarla sin conexion.
export const REQUEST_TIMEOUT_MS = 8000

// Cada cuanto se intenta sincronizar con el servidor.
export const SYNC_INTERVAL_MS = 30000

// Esperas entre reintentos cuando el servidor no responde (se usa la ultima si hay mas fallos).
export const RETRY_DELAYS_MS = [5000, 15000, 60000]

// Zona horaria del navegador: el backend la usa para calcular "hoy" y "ayer".
export const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone
