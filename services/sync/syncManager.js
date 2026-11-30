// Sincronizacion con el servidor.
// 1. Envia en orden la cola de cambios pendientes (Outbox).
// 2. Descarga las tareas y excusas recientes y las mezcla con la cache local.
// Se ejecuta al iniciar, al volver la red, al encolar un cambio y cada SYNC_INTERVAL_MS.
import { SYNC_INTERVAL_MS, RETRY_DELAYS_MS } from "../../config.js";
import { EVENTS, emit, on } from "../../utils/events.js";
import { NetworkError } from "../api/httpClient.js";
import { tasksApi } from "../api/tasksApi.js";
import { excusesApi } from "../api/excusesApi.js";
import { peek, removeOp, removeOpsFor, markAttempt, lock, count } from "./outbox.js";
import { mergeServerData } from "./merge.js";
import { migrateLocalData } from "./migration.js";
import { removeTaskFromCache } from "../tasksRepository.js";
import { removeExcusesOfTask } from "../excusesRepository.js";

let started = false
let syncing = false
let serverReachable = navigator.onLine
let failures = 0
let retryTimer = null

export function startSync() {
    if (started) return
    started = true

    migrateLocalData()

    // Cambio local: intenta enviarlo de inmediato.
    on(EVENTS.OUTBOX_CHANGED, () => {
        emitStatus()
        if (!syncing) requestSync()
    })

    window.addEventListener('online', () => requestSync())
    window.addEventListener('offline', () => {
        serverReachable = false
        emitStatus()
    })

    setInterval(() => requestSync(), SYNC_INTERVAL_MS)
    requestSync()
}

export async function requestSync() {
    if (syncing) return
    syncing = true
    emitStatus()

    try {
        // Repite si llegaron cambios nuevos mientras se descargaban los datos.
        do {
            const flushed = await flushOutbox()
            if (!flushed) break
            await pullFromServer()
        } while (count() > 0 && serverReachable)
    } finally {
        syncing = false
        emitStatus()
    }
}

// Envia las operaciones en orden. Retorna false si el servidor no esta disponible.
async function flushOutbox() {
    let op
    while ((op = peek())) {
        lock(op.opId)
        try {
            await send(op)
            removeOp(op.opId)
        } catch (error) {
            if (isRetryable(error)) {
                markAttempt(op.opId)
                markUnreachable()
                return false
            }
            handleRejected(op, error)
        } finally {
            lock(null)
        }
    }
    markReachable()
    return true
}

function send(op) {
    switch (op.type) {
        case 'createTask':
            return tasksApi.create(op.payload)
        case 'patchTask':
            return tasksApi.patch(op.entityId, op.payload)
        case 'excuseTask':
            return excusesApi.create(op.entityId, op.payload)
        default:
            console.warn('Operación desconocida en la cola, se descarta.', op)
            return Promise.resolve()
    }
}

async function pullFromServer() {
    try {
        const [tasks, excuses] = await Promise.all([tasksApi.getRecent(), excusesApi.getRecent()])
        mergeServerData(tasks, excuses)
        markReachable()
        emit(EVENTS.DATA_SYNCED)
    } catch (error) {
        if (isRetryable(error)) {
            markUnreachable()
        } else {
            console.error('No se pudieron descargar los datos del servidor.', error)
        }
    }
}

// Sin red, timeout o falla del servidor: se reintenta despues.
function isRetryable(error) {
    return error instanceof NetworkError
        || error.status >= 500
        || error.status === 408
        || error.status === 429
}

// El servidor rechazo la operacion (4xx): no tiene sentido reintentarla.
// Se descarta y la cache se ajusta a lo que el servidor acepta.
function handleRejected(op, error) {
    console.warn('El servidor rechazó un cambio y se descartó.', op, error)

    if (op.type === 'createTask') {
        // Sin la tarea en el servidor, sus ediciones y excusa tambien fallarian.
        removeOpsFor(op.entityId)
        removeTaskFromCache(op.entityId)
        removeExcusesOfTask(op.entityId)
    } else {
        removeOp(op.opId)
        if (error.status === 404) {
            // La tarea ya no existe en el servidor.
            removeTaskFromCache(op.entityId)
            if (op.type === 'excuseTask') removeExcusesOfTask(op.entityId)
        }
    }

    emit(EVENTS.SYNC_ERROR, { message: describeRejection(op, error) })
    emit(EVENTS.DATA_SYNCED)
}

function describeRejection(op, error) {
    const actions = {
        createTask: 'crear la tarea',
        patchTask: 'actualizar la tarea',
        excuseTask: 'guardar la excusa',
    }
    return `No se pudo ${actions[op.type] ?? 'sincronizar un cambio'}: ${error.message}`
}

function markReachable() {
    serverReachable = true
    failures = 0
    clearTimeout(retryTimer)
    retryTimer = null
}

// Programa un reintento con espera creciente.
function markUnreachable() {
    serverReachable = false
    failures += 1
    if (retryTimer) return
    const delay = RETRY_DELAYS_MS[Math.min(failures, RETRY_DELAYS_MS.length) - 1]
    retryTimer = setTimeout(() => {
        retryTimer = null
        requestSync()
    }, delay)
}

function emitStatus() {
    emit(EVENTS.SYNC_STATUS, {
        online: serverReachable && navigator.onLine,
        pending: count(),
        syncing,
    })
}
