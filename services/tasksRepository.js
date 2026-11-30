// Tareas: cache local (localStorage) + cola de cambios para el servidor.
// Las lecturas son sincronas desde la cache. Las escrituras actualizan la cache
// al instante y encolan la operacion; syncManager la envia cuando hay conexion.
import { Task } from "../models/Task.js";
import { readJSON, writeJSON } from "./storage.js";
import { enqueue } from "./sync/outbox.js";

export const ITEM_TASKS = 'Tasks'

// ---- Lectura ----

export function getTasks() {
    return readJSON(ITEM_TASKS, []).map(taskJSON => Task.fromJSON(taskJSON))
}

// Busca una tarea por id. Retorna null si no existe.
export function getTaskById(id) {
    return getTasks().find(task => task.id === id) ?? null
}

// ---- Cache (usado por la sincronizacion) ----

export function replaceTasksCache(tasksJSON) {
    writeJSON(ITEM_TASKS, tasksJSON)
}

export function removeTaskFromCache(id) {
    writeJSON(ITEM_TASKS, readJSON(ITEM_TASKS, []).filter(taskJSON => taskJSON.id !== id))
}

function upsertCache(task) {
    const tasks = readJSON(ITEM_TASKS, [])
    const index = tasks.findIndex(taskJSON => taskJSON.id === task.id)
    if (index === -1) {
        tasks.push(task)
    } else {
        tasks[index] = task
    }
    writeJSON(ITEM_TASKS, tasks)
}

// ---- Escritura ----

// Datos para POST /api/tasks. El id y createdAt del navegador se conservan.
export function toCreatePayload(task) {
    return {
        id: task.id,
        title: task.getTitle(),
        description: task.getDescription(),
        priority: task.getPriority(),
        deadline: new Date(task.getDeadline()).toISOString(),
        createdAt: new Date(task.getCreatedAt()).toISOString(),
    }
}

// Estado para el PATCH: equivale a toUncompleted(), toProgress() y complete().
export function statusOf(task) {
    if (task.completed) return 'completed'
    if (task.inProgress) return 'inProgress'
    return 'open'
}

export function createTask(task) {
    upsertCache(task)
    enqueue({ type: 'createTask', entityId: task.id, payload: toCreatePayload(task) })
}

// Guarda la edicion de titulo, descripcion, prioridad y hora de finalizacion.
export function updateTaskFields(task) {
    upsertCache(task)
    enqueue({
        type: 'patchTask',
        entityId: task.id,
        payload: {
            title: task.getTitle(),
            description: task.getDescription(),
            priority: task.getPriority(),
            deadline: new Date(task.getDeadline()).toISOString(),
        },
    })
}

// Guarda el cambio de estado. changedAt conserva la hora real si se hizo sin conexion.
export function updateTaskStatus(task) {
    upsertCache(task)
    enqueue({
        type: 'patchTask',
        entityId: task.id,
        payload: {
            status: statusOf(task),
            changedAt: (task.completedAt ? new Date(task.completedAt) : new Date()).toISOString(),
        },
    })
}
