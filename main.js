// Componentes personalizados.
import "./components/navbar/navbarComponent.js";
import "./components/footer/footerComponent.js";
import "./components/newTask/newTaskComponent.js";
import "./components/newTask/newTaskModal.js";
import "./components/taskDetail/showDetailTaskModal.js";
import "./components/excuse/excuseModal.js";
import "./components/tasks/tasksComponent.js";
import "./components/stats/statsComponent.js";
import "./components/feedback/feedbackComponent.js";

import { startSync } from "./services/sync/syncManager.js";

// Sincroniza con el servidor. Sin conexion, la app sigue funcionando con localStorage.
startSync();
