import { request } from "./httpClient.js";

// Endpoints de tareas del backend.
export const tasksApi = {
    getRecent: () => request('GET', '/tasks/recent'),

    create: (payload) => request('POST', '/tasks', payload),

    patch: (id, changes) => request('PATCH', `/tasks/${id}`, changes),
}
