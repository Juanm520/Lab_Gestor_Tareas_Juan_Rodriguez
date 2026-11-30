import { request } from "./httpClient.js";

// Endpoints de excusas del backend.
export const excusesApi = {
    
    getRecent: () => request('GET', '/excuses/recent'),

    create: (taskId, payload) => request('POST', `/tasks/${taskId}/excuse`, payload),
}
