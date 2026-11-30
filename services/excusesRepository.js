// Excusas: cache local (localStorage) + cola de cambios para el servidor.
import { Excuse } from "../models/Excuse.js";
import { readJSON, writeJSON } from "./storage.js";
import { enqueue } from "./sync/outbox.js";
import { removeTaskFromCache } from "./tasksRepository.js";

export const ITEM_EXCUSES = 'Excuses'

export function getExcuses() {
    // Retorna en instancias Excuse.
    return readJSON(ITEM_EXCUSES, []).map(excuseJSON => Excuse.fromJSON(excuseJSON))
}

// ---- Cache (usado por la sincronizacion) ----

export function replaceExcusesCache(excusesJSON) {
    writeJSON(ITEM_EXCUSES, excusesJSON)
}

export function removeExcusesOfTask(taskId) {
    writeJSON(ITEM_EXCUSES, readJSON(ITEM_EXCUSES, []).filter(excuseJSON => excuseJSON.taskId !== taskId))
}

// ---- Escritura ----

// Elimina la tarea dejando una excusa. En el servidor ambas cosas pasan en una sola transaccion.
export function excuseTask(task, text) {
    const excuse = new Excuse(
        task.id,
        task.getTitle(),
        task.getPriority(),
        task.getCreatedAt(),
        text
    )

    const excuses = readJSON(ITEM_EXCUSES, [])
    excuses.push(excuse)
    writeJSON(ITEM_EXCUSES, excuses)
    removeTaskFromCache(task.id)

    enqueue({
        type: 'excuseTask',
        entityId: task.id,
        payload: { id: excuse.id, text: excuse.text, createdAt: excuse.createdAt.toISOString() },
    })

    return excuse
}
