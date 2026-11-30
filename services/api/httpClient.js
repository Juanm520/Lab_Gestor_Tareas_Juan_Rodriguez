import { API_BASE_URL, REQUEST_TIMEOUT_MS, ZONE } from "../../config.js";

// Sin red, servidor apagado o sin respuesta a tiempo: se puede reintentar.
export class NetworkError extends Error {
    constructor(message = 'Sin conexión con el servidor.') {
        super(message)
        this.name = 'NetworkError'
    }
}

// El servidor respondio con un error (formato ErrorResponse del backend).
export class ApiError extends Error {
    constructor(status, body) {
        super(body?.message ?? `Error ${status} del servidor.`)
        this.name = 'ApiError'
        this.status = status
        this.errors = body?.errors ?? {}
    }
}

// Peticion JSON a la API. Siempre envia la zona horaria del navegador.
export async function request(method, path, body) {
    const url = new URL(API_BASE_URL + path)
    url.searchParams.set('zone', ZONE)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    let response
    try {
        response = await fetch(url, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : {},
            body: body ? JSON.stringify(body) : undefined,
            signal: controller.signal,
        })
    } catch {
        throw new NetworkError()
    } finally {
        clearTimeout(timer)
    }

    const data = response.status === 204 ? null : await response.json().catch(() => null)

    if (!response.ok) {
        throw new ApiError(response.status, data)
    }
    return data
}
