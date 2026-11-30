import { EVENTS, on } from "../../utils/events.js";

// Tiempo que se muestra un error de sincronizacion.
const ERROR_VISIBLE_MS = 6000

// Componente <sync-status>: estado de la conexion con el servidor.
// Escucha EVENTS.SYNC_STATUS ({ online, pending, syncing }) y EVENTS.SYNC_ERROR ({ message }).
class SyncStatus extends HTMLElement {

    connectedCallback() {
        this.innerHTML = `
            <span class="sync-status" role="status" aria-live="polite" data-sync-pill>
                <span class="sync-dot" aria-hidden="true"></span>
                <span data-sync-text>Conectando…</span>
            </span>`

        this.pill = this.querySelector('[data-sync-pill]')
        this.text = this.querySelector('[data-sync-text]')
        this.status = { online: navigator.onLine, pending: 0, syncing: true }

        this.offStatus = on(EVENTS.SYNC_STATUS, (status) => {
            this.status = status
            if (!this.errorTimer) this.render()
        })

        this.offError = on(EVENTS.SYNC_ERROR, ({ message }) => this.showError(message))
    }

    disconnectedCallback() {
        this.offStatus?.()
        this.offError?.()
        clearTimeout(this.errorTimer)
    }

    render() {
        const { online, pending, syncing } = this.status
        const changes = `${pending} ${pending === 1 ? 'cambio pendiente' : 'cambios pendientes'}`

        let state, text
        if (!online) {
            state = 'offline'
            text = pending > 0 ? `Sin conexión · ${changes}` : 'Sin conexión'
        } else if (pending > 0 || syncing) {
            state = 'pending'
            text = pending > 0 ? `Sincronizando · ${changes}` : 'Sincronizando…'
        } else {
            state = 'online'
            text = 'Sincronizado'
        }

        this.pill.dataset.state = state
        this.pill.title = state === 'offline'
            ? 'Los cambios se guardan en este navegador y se enviarán al volver la conexión.'
            : ''
        this.text.textContent = text
    }

    // Muestra el error unos segundos y vuelve al estado normal.
    showError(message) {
        this.pill.dataset.state = 'error'
        this.pill.title = message
        this.text.textContent = 'Cambio rechazado por el servidor'

        clearTimeout(this.errorTimer)
        this.errorTimer = setTimeout(() => {
            this.errorTimer = null
            this.render()
        }, ERROR_VISIBLE_MS)
    }
}

customElements.define('sync-status', SyncStatus)
