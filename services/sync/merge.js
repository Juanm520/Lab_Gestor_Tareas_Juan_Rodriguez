// Mezcla los datos del servidor con los cambios locales que aun no se envian.
// Regla: gana el servidor, excepto en las tareas con operaciones pendientes,
// para que lo hecho sin conexion nunca desaparezca de la pantalla.
import { readJSON } from "../storage.js";
import { getOps } from "./outbox.js";
import { ITEM_TASKS, replaceTasksCache } from "../tasksRepository.js";
import { ITEM_EXCUSES, replaceExcusesCache } from "../excusesRepository.js";

export function mergeServerData(serverTasks, serverExcuses) {
    const ops = getOps()
    // Tareas creadas o editadas localmente que el servidor aun no conoce.
    const pendingTaskIds = new Set(ops.filter(op => op.type !== 'excuseTask').map(op => op.entityId))
    // Tareas eliminadas con excusa localmente.
    const excusedTaskIds = new Set(ops.filter(op => op.type === 'excuseTask').map(op => op.entityId))

    // ---- Tareas ----
    const localTasks = readJSON(ITEM_TASKS, [])
    const localTaskById = new Map(localTasks.map(task => [task.id, task]))
    const serverTaskIds = new Set()
    const tasks = []

    for (const task of serverTasks) {
        serverTaskIds.add(task.id)
        if (excusedTaskIds.has(task.id)) continue
        const pendingLocal = pendingTaskIds.has(task.id) && localTaskById.get(task.id)
        tasks.push(pendingLocal || task)
    }
    // Creadas sin conexion: aun no estan en el servidor.
    for (const task of localTasks) {
        if (!serverTaskIds.has(task.id) && pendingTaskIds.has(task.id) && !excusedTaskIds.has(task.id)) {
            tasks.push(task)
        }
    }
    replaceTasksCache(tasks)

    // ---- Excusas ----
    const serverExcuseIds = new Set(serverExcuses.map(excuse => excuse.id))
    const pendingExcuses = readJSON(ITEM_EXCUSES, [])
        .filter(excuse => excusedTaskIds.has(excuse.taskId) && !serverExcuseIds.has(excuse.id))
    replaceExcusesCache([...serverExcuses, ...pendingExcuses])
}
