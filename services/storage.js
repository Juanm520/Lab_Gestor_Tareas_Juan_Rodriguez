// Lectura y escritura segura de JSON en localStorage.

export function readJSON(key, fallback) {
    try {
        const value = localStorage.getItem(key)
        return value === null ? fallback : JSON.parse(value)
    } catch {
        return fallback
    }
}

export function writeJSON(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value))
    } catch (error) {
        console.error(`No se pudo guardar "${key}" en localStorage.`, error)
    }
}
