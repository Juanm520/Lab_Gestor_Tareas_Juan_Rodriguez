import { readJSON, writeJSON } from "../storage.js";
import { EVENTS, emit } from "../../utils/events.js";

const ITEM_OUTBOX = 'Outbox'

// Operacion que se esta enviando: no se le pueden juntar cambios nuevos.
let lockedOpId = null

export function getOps() {
    return readJSON(ITEM_OUTBOX, [])
}

function saveOps(ops) {
    writeJSON(ITEM_OUTBOX, ops)
    emit(EVENTS.OUTBOX_CHANGED, { pending: ops.length })
}

// Agrega una operacion. Junta ediciones seguidas de la misma tarea en una sola.
export function enqueue({ type, entityId, payload }) {
    const ops = getOps()
    const last = [...ops].reverse().find(op => op.entityId === entityId)
    const canMerge = last && last.opId !== lockedOpId && type === 'patchTask'

    // Edicion sobre otra edicion pendiente: gana el valor mas reciente de cada campo.
    if (canMerge && last.type === 'patchTask') {
        last.payload = { ...last.payload, ...payload }
        return saveOps(ops)
    }

    // Edicion de campos sobre una tarea que aun no se ha creado en el servidor:
    // se envia ya editada. Los cambios de estado van aparte (POST no recibe estado).
    if (canMerge && last.type === 'createTask' && payload.status === undefined) {
        last.payload = { ...last.payload, ...payload }
        return saveOps(ops)
    }

    ops.push({ opId: crypto.randomUUID(), type, entityId, payload, attempts: 0 })
    saveOps(ops)
}

// Primera operacion pendiente (la mas antigua).
export function peek() {
    return getOps()[0] ?? null
}

export function removeOp(opId) {
    saveOps(getOps().filter(op => op.opId !== opId))
}

// Quita todas las operaciones de una tarea (ej. el servidor rechazo su creacion).
export function removeOpsFor(entityId) {
    saveOps(getOps().filter(op => op.entityId !== entityId))
}

export function markAttempt(opId) {
    const ops = getOps()
    const op = ops.find(o => o.opId === opId)
    if (!op) return
    op.attempts += 1
    writeJSON(ITEM_OUTBOX, ops)
}

export function lock(opId) {
    lockedOpId = opId
}

export function count() {
    return getOps().length
}
