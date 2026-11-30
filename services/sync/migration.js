// Migracion unica: sube al servidor lo que existia solo en localStorage
// antes de conectar el front con la API.
import { Task } from "../../models/Task.js";
import { Excuse } from "../../models/Excuse.js";
import { readJSON, writeJSON } from "../storage.js";
import { enqueue } from "./outbox.js";
import { ITEM_TASKS, toCreatePayload, statusOf } from "../tasksRepository.js";
import { ITEM_EXCUSES } from "../excusesRepository.js";

const ITEM_MIGRATED = 'SyncMigrated'

// El servidor solo acepta tareas creadas hoy o ayer.
function startOfYesterday() {
    const date = new Date()
    date.setDate(date.getDate() - 1)
    date.setHours(0, 0, 0, 0)
    return date
}

export function migrateLocalData() {
    if (readJSON(ITEM_MIGRATED, false)) return

    const tasksJSON = readJSON(ITEM_TASKS, [])
    const excusesJSON = readJSON(ITEM_EXCUSES, [])

    // Copia de seguridad: lo anterior a ayer no se sube y deja de mostrarse.
    if (tasksJSON.length > 0 || excusesJSON.length > 0) {
        writeJSON(`${ITEM_TASKS}_backup`, tasksJSON)
        writeJSON(`${ITEM_EXCUSES}_backup`, excusesJSON)
    }

    const since = startOfYesterday()
    const tasks = tasksJSON.map(taskJSON => Task.fromJSON(taskJSON))
    const taskIds = new Set(tasks.map(task => task.id))

    for (const task of tasks) {
        if (task.getCreatedAt() < since) continue

        enqueue({ type: 'createTask', entityId: task.id, payload: toCreatePayload(task) })

        // POST no recibe estado: se envia aparte con la hora real del cambio.
        if (task.completed || task.inProgress) {
            enqueue({
                type: 'patchTask',
                entityId: task.id,
                payload: {
                    status: statusOf(task),
                    changedAt: (task.completedAt ?? new Date()).toISOString(),
                },
            })
        }
    }

    // La tarea de una excusa ya no existe. El servidor necesita la tarea para registrar
    // la excusa, asi que se recrea con los datos guardados y luego se excusa.
    for (const excuse of excusesJSON.map(excuseJSON => Excuse.fromJSON(excuseJSON))) {
        if (excuse.taskCreatedAt < since || taskIds.has(excuse.taskId)) continue

        enqueue({
            type: 'createTask',
            entityId: excuse.taskId,
            payload: {
                id: excuse.taskId,
                title: excuse.taskTitle,
                description: 'Tarea eliminada con excusa antes de conectar con el servidor.',
                priority: excuse.taskPriority,
                deadline: excuse.taskCreatedAt.toISOString(),
                createdAt: excuse.taskCreatedAt.toISOString(),
            },
        })
        enqueue({
            type: 'excuseTask',
            entityId: excuse.taskId,
            payload: { id: excuse.id, text: excuse.text, createdAt: excuse.createdAt.toISOString() },
        })
    }

    writeJSON(ITEM_MIGRATED, true)
}
