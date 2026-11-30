import { renderTodayTask } from "./renderTasks.js";
import { getTasks } from "../../services/tasksRepository.js";
import { getExcuses } from "../../services/excusesRepository.js";

export function tasksController(tasksHTML) {
    // Obtiene las tareas.
    const tasks = getTasks()
    // Obtiene las excusas (tareas eliminadas).
    const excuses = getExcuses()

    // Titulos de los Containers de las tareas y Containers.
    const containerLatestTasks = tasksHTML.querySelector('[data-latest-tasks]')
    const containerTodayTasks = tasksHTML.querySelector('[data-today-tasks]')
    const titleLatestTasks = tasksHTML.querySelector('[data-latest-title]')
    const titleTodayTasks = tasksHTML.querySelector('[data-today-title]')

    // Define el dia y la hora actual.
    const actualDate = new Date()
    const yesterday = new Date(actualDate - 1 * 24 * 60 * 60 * 1000)

    // Define los titulos.
    titleLatestTasks.innerText =
        `${yesterday.toLocaleString('es-ES', { day: 'numeric', month: 'long' })}`

    titleTodayTasks.innerText =
        `${actualDate.toLocaleString('es-ES', { day: 'numeric', month: 'long' })}`

    // tareas de ayer.
    // toDateString compara dia, mes y año (getDate solo comparaba el dia del mes).
    const latesTasks = tasks.filter(task => task.createdAt.toDateString() === yesterday.toDateString())
    const latestExcuses = excuses.filter(excuse => excuse.taskCreatedAt.toDateString() === yesterday.toDateString())
    renderTodayTask(latesTasks, containerLatestTasks, latestExcuses)

    // tareas de hoy.
    const todayTasks = tasks.filter(task => task.createdAt.toDateString() === actualDate.toDateString())
    const todayExcuses = excuses.filter(excuse => excuse.taskCreatedAt.toDateString() === actualDate.toDateString())
    renderTodayTask(todayTasks, containerTodayTasks, todayExcuses)

}
