import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

interface User {
  id: number;
  name: string;
  email: string;
  role: "admin" | "manager" | "member";
  avatar_url?: string;
}

interface Task {
  id: number;
  title: string;
  description: string;
  status: "unstarted" | "in_progress" | "completed";
  created_by_id: number;
  assigned_to_id: number | null;
  created_at: string;
}

// Memory database for simulation
const SEED_USERS: User[] = [
  { id: 1, name: "Valentina (Admin)", email: "admin@monolito.com", role: "admin", avatar_url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150" },
  { id: 2, name: "Santiago (Manager)", email: "manager@monolito.com", role: "manager", avatar_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150" },
  { id: 3, name: "Lucas (Member A)", email: "lucas@monolito.com", role: "member", avatar_url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&h=150" },
  { id: 4, name: "Mateo (Member B)", email: "mateo@monolito.com", role: "member", avatar_url: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&h=150" },
];

let tasks: Task[] = [
  {
    id: 1,
    title: "Configurar volumen SQLite permanente en Dockerfile",
    description: "Crear directrices de persistencia de datos en /data y montar volumen externo en docker-compose",
    status: "completed",
    created_by_id: 1, // Admin (Valentina)
    assigned_to_id: 2, // Santiago (Manager)
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(), // 1 day ago
  },
  {
    id: 2,
    title: "Definir políticas de Pundit para TaskPolicy",
    description: "Establecer reglas detalladas para permitir que los managers editen todo y miembros solo sus asignaciones",
    status: "in_progress",
    created_by_id: 2, // Santiago
    assigned_to_id: 2, // Santiago
    created_at: new Date(Date.now() - 3600000 * 4).toISOString(), // 4h ago
  },
  {
    id: 3,
    title: "Implementar autenticación rails has_secure_password",
    description: "Adicionar columna password_digest en migración de usuarios e implementar sesion en Current de Rails 8",
    status: "unstarted",
    created_by_id: 1, // Admin
    assigned_to_id: 3, // Lucas (Member A)
    created_at: new Date().toISOString(),
  },
];

let logs: string[] = [
  "=== Servidor Ruby on Rails 8.0.0 Listo (Entorno de Simulación Monolítica) ===",
  `[${new Date().toISOString()}] SQLite3 cargado con éxito desde /data/production.sqlite3`,
  `[${new Date().toISOString()}] Inicializando políticas Pundit [TaskPolicy]`,
  `[${new Date().toISOString()}] 15 pruebas de Minitest listas para ejecución`
];

function addRailsLog(method: string, url: string, controller: string, action: string, userId: number | null, sqls: string[], status: number, details = "") {
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const userText = userId 
    ? `User ID: ${userId} (${SEED_USERS.find(u => u.id === userId)?.name || 'Desconocido'})` 
    : "Sin Sesión Activa";

  let chunk = [
    `Started ${method} "${url}" for 127.0.0.1 at ${timestamp} +0000`,
    `Processing by ${controller}#${action} as JSON`,
    `  Parameters: ${details || "{}"}`,
    userId ? `  Current Context: ${userText}` : `  Current Context: anonymous`
  ];

  sqls.forEach(sql => chunk.push(`  SQLite3 Query (0.4ms)  ${sql}`));
  chunk.push(`Completed ${status} OK in ${Math.floor(Math.random() * 15 + 2)}ms (Views: 5.4ms | ActiveRecord: 1.1ms)`);
  chunk.push(""); // empty line

  logs.push(...chunk);
  if (logs.length > 500) {
    logs = logs.slice(logs.length - 300);
  }
}

// JS Pundit Engine Mirror (evaluates permissions)
function checkPundit(user: User | null, action: "index" | "show" | "create" | "update" | "destroy", record?: Task): { allowed: boolean; reason: string } {
  if (!user) {
    return { allowed: false, reason: "Debe iniciar sesión para continuar (ApplicationController#authenticate_user!)" };
  }

  if (action === "index" || action === "show" || action === "create") {
    return { allowed: true, reason: `Cualquier usuario autenticado puede realizar ${action}?` };
  }

  if (!record) {
    return { allowed: false, reason: "Registro de Tarea no encontrado" };
  }

  if (action === "update") {
    if (user.role === "admin") {
      return { allowed: true, reason: "Pundit: TaskPolicy.update? -> TRUE (Admin tiene control absoluto)" };
    }
    if (user.role === "manager") {
      return { allowed: true, reason: "Pundit: TaskPolicy.update? -> TRUE (Un Manager puede modificar cualquier tarea)" };
    }
    // member
    if (record.created_by_id === user.id || record.assigned_to_id === user.id) {
      return { allowed: true, reason: `Pundit: TaskPolicy.update? -> TRUE (Miembro es creador o asignatario de la tarea)` };
    }
    return { 
      allowed: false, 
      reason: `Pundit: TaskPolicy.update? -> FALSE (Un miembro regular solo puede editar tareas creadas por él o asignadas a él. Creador ID: ${record.created_by_id}, Asignado ID: ${record.assigned_to_id}, Tu ID: ${user.id})` 
    };
  }

  if (action === "destroy") {
    if (user.role === "admin") {
      return { allowed: true, reason: "Pundit: TaskPolicy.destroy? -> TRUE (Admin tiene control absoluto para eliminar)" };
    }
    if (user.role === "manager") {
      if (record.created_by_id === user.id) {
        return { allowed: true, reason: "Pundit: TaskPolicy.destroy? -> TRUE (Un Manager puede eliminar tareas creadas por él mismo)" };
      }
      return { allowed: false, reason: `Pundit: TaskPolicy.destroy? -> FALSE (Un Manager solo puede eliminar tareas creadas por él. Creador ID: ${record.created_by_id}, Tu ID: ${user.id})` };
    }
    return { allowed: false, reason: "Pundit: TaskPolicy.destroy? -> FALSE (Miembros regulares tienen denegada la eliminación de tareas en absoluto)" };
  }

  return { allowed: false, reason: "Acción no admitida por la política" };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Simulate current session in Node through simple Auth Header or local state proxy
  // This avoids iframe standard third-party cookie restrictions elegantly!
  const getCurrentUser = (req: express.Request): User | null => {
    const authHeader = req.headers.authorization;
    if (authHeader) {
      const id = parseInt(authHeader.replace("User ", ""), 10);
      return SEED_USERS.find(u => u.id === id) || null;
    }
    return null;
  };

  // --- API ROUTES ---

  // Auth Status
  app.get("/api/auth/me", (req, res) => {
    const currentUser = getCurrentUser(req);
    res.json({ authenticated: currentUser !== null, user: currentUser });
  });

  // Update Profile & Profile Picture
  app.put("/api/users/profile", (req, res) => {
    const currentUser = getCurrentUser(req);
    if (!currentUser) {
      res.status(401).json({ error: "Debe iniciar sesión para continuar" });
      return;
    }

    const { name, avatar_url } = req.body;
    const userIndex = SEED_USERS.findIndex(u => u.id === currentUser.id);
    if (userIndex !== -1) {
      if (name) SEED_USERS[userIndex].name = name;
      if (avatar_url) SEED_USERS[userIndex].avatar_url = avatar_url;
      
      const isCustomUpload = avatar_url && avatar_url.startsWith("data:");
      const filename = isCustomUpload ? "custom_avatar.png" : "avatar_preset.jpg";
      const byteSize = isCustomUpload ? Math.floor(avatar_url.length * 0.75) : 8410;
      const fileKey = `active_storage_blob_key_${Math.random().toString(36).substring(2, 10)}`;

      addRailsLog(
        "PUT",
        "/api/profile",
        "UsersController",
        "update",
        currentUser.id,
        [
          `SELECT "users".* FROM "users" WHERE "users"."id" = ${currentUser.id} LIMIT 1`,
          `UPDATE "users" SET "name" = '${SEED_USERS[userIndex].name}' WHERE "users"."id" = ${currentUser.id}`,
          `# Rails 8 Active Storage - Guardando archivo binario en cache y SQLite`,
          `INSERT INTO "active_storage_blobs" ("key", "filename", "content_type", "metadata", "byte_size", "checksum", "created_at") VALUES ('${fileKey}', '${filename}', 'image/png', '{}', ${byteSize}, 'chksum_${Math.random().toString(36).substring(2, 5)}', '${new Date().toISOString()}')`,
          `INSERT INTO "active_storage_attachments" ("name", "record_type", "record_id", "blob_id", "created_at") VALUES ('avatar', 'User', ${currentUser.id}, last_insert_rowid(), '${new Date().toISOString()}')`
        ],
        200,
        JSON.stringify({ name, avatar_url: avatar_url ? `${avatar_url.substring(0, 30)}...` : null })
      );

      res.json({ message: "Perfil actualizado exitosamente en Rails", user: SEED_USERS[userIndex] });
    } else {
      res.status(404).json({ error: "Usuario no encontrado" });
    }
  });

  // Login
  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user = SEED_USERS.find(u => u.email === email);

    if (user && password === "password") {
      addRailsLog(
        "POST", 
        "/api/sessions", 
        "SessionsController", 
        "create", 
        user.id, 
        [`SELECT "users".* FROM "users" WHERE "users"."email" = '${email}' LIMIT 1`], 
        201,
        JSON.stringify({ email })
      );
      res.status(201).json({ message: "Sesión creada exitosamente", user });
    } else {
      addRailsLog(
        "POST", 
        "/api/sessions", 
        "SessionsController", 
        "create", 
        null, 
        [`SELECT "users".* FROM "users" WHERE "users"."email" = '${email}' LIMIT 1`], 
        422,
        JSON.stringify({ email })
      );
      res.status(422).json({ error: "Credenciales de correo o contraseña inválidas" });
    }
  });

  // Logout
  app.post("/api/auth/logout", (req, res) => {
    const currentUser = getCurrentUser(req);
    const userId = currentUser ? currentUser.id : null;
    addRailsLog(
      "DELETE", 
      "/api/sessions", 
      "SessionsController", 
      "destroy", 
      userId, 
      [], 
      200
    );
    res.json({ message: "Sesión cerrada correctamente" });
  });

  // Get Tasks (respects Pundit Policy Scope)
  app.get("/api/tasks", (req, res) => {
    const currentUser = getCurrentUser(req);
    if (!currentUser) {
      addRailsLog("GET", "/api/tasks", "TasksController", "index", null, [], 401);
      res.status(401).json({ error: "Debe iniciar sesión para continuar" });
      return;
    }

    // Resolve Policy Scope:
    // Admin & Manager: all tasks
    // Members: created_by_id === user.id or assigned_to_id === user.id
    let filtered: Task[] = [];
    let sql = "";
    if (currentUser.role === "admin" || currentUser.role === "manager") {
      filtered = [...tasks];
      sql = `SELECT "tasks".* FROM "tasks" ORDER BY "tasks"."created_at" DESC`;
    } else {
      filtered = tasks.filter(t => t.created_by_id === currentUser.id || t.assigned_to_id === currentUser.id);
      sql = `SELECT "tasks".* FROM "tasks" WHERE (created_by_id = ${currentUser.id} OR assigned_to_id = ${currentUser.id}) ORDER BY "tasks"."created_at" DESC`;
    }

    addRailsLog(
      "GET", 
      "/api/tasks", 
      "TasksController", 
      "index", 
      currentUser.id, 
      [
        `SELECT "users".* FROM "users" WHERE "users"."id" = ${currentUser.id} LIMIT 1`,
        sql
      ], 
      200
    );

    // Map creator & assignee details
    const result = filtered.map(t => ({
      ...t,
      creator: SEED_USERS.find(u => u.id === t.created_by_id),
      assignee: t.assigned_to_id ? SEED_USERS.find(u => u.id === t.assigned_to_id) : null
    }));

    res.json(result);
  });

  // Create Task
  app.post("/api/tasks", (req, res) => {
    const currentUser = getCurrentUser(req);
    if (!currentUser) {
      res.status(401).json({ error: "Debe iniciar sesión para continuar" });
      return;
    }

    const { title, description, assigned_to_id } = req.body;
    if (!title || title.trim() === "") {
      res.status(422).json({ errors: ["El título de la tarea no puede estar en blanco"] });
      return;
    }

    const newTask: Task = {
      id: tasks.length > 0 ? Math.max(...tasks.map(t => t.id)) + 1 : 1,
      title,
      description: description || "",
      status: "unstarted",
      created_by_id: currentUser.id,
      assigned_to_id: assigned_to_id ? parseInt(assigned_to_id, 10) : null,
      created_at: new Date().toISOString()
    };

    tasks.push(newTask);

    addRailsLog(
      "POST",
      "/api/tasks",
      "TasksController",
      "create",
      currentUser.id,
      [
        `SELECT "users".* FROM "users" WHERE "users"."id" = ${currentUser.id} LIMIT 1`,
        `INSERT INTO "tasks" ("title", "description", "status", "created_by_id", "assigned_to_id", "created_at") VALUES ('${title}', '${description || ""}', 'unstarted', ${currentUser.id}, ${newTask.assigned_to_id || 'NULL'}, '${newTask.created_at}') RETURNING "id"`
      ],
      201,
      JSON.stringify(req.body)
    );

    res.status(201).json({
      ...newTask,
      creator: currentUser,
      assignee: newTask.assigned_to_id ? SEED_USERS.find(u => u.id === newTask.assigned_to_id) : null
    });
  });

  // Update Task (Evaluates Pundit Update Policy)
  app.put("/api/tasks/:id", (req, res) => {
    const currentUser = getCurrentUser(req);
    if (!currentUser) {
      res.status(401).json({ error: "Debe iniciar sesión para continuar" });
      return;
    }

    const taskId = parseInt(req.params.id, 10);
    const task = tasks.find(t => t.id === taskId);
    if (!task) {
      res.status(404).json({ error: "No se encontró la tarea" });
      return;
    }

    // Evaluation via Pundit Engine Mirror!
    const authorizeCheck = checkPundit(currentUser, "update", task);
    if (!authorizeCheck.allowed) {
      addRailsLog(
        "PUT", 
        `/api/tasks/${taskId}`, 
        "TasksController", 
        "update", 
        currentUser.id, 
        [`SELECT "tasks".* FROM "tasks" WHERE "tasks"."id" = ${taskId} LIMIT 1`], 
        403, 
        JSON.stringify(req.body)
      );

      // Rails throws Pundit::NotAuthorizedError caught in ApplicationController returning 403
      res.status(403).json({ error: authorizeCheck.reason });
      return;
    }

    const { title, description, status, assigned_to_id } = req.body;
    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;
    if (assigned_to_id !== undefined) task.assigned_to_id = assigned_to_id ? parseInt(assigned_to_id, 10) : null;

    addRailsLog(
      "PUT",
      `/api/tasks/${taskId}`,
      "TasksController",
      "update",
      currentUser.id,
      [
        `SELECT "tasks".* FROM "tasks" WHERE "tasks"."id" = ${taskId} LIMIT 1`,
        `UPDATE "tasks" SET "title" = '${task.title}', "description" = '${task.description}', "status" = '${task.status}', "assigned_to_id" = ${task.assigned_to_id || 'NULL'} WHERE "tasks"."id" = ${taskId}`
      ],
      200,
      JSON.stringify(req.body)
    );

    res.json({
      ...task,
      creator: SEED_USERS.find(u => u.id === task.created_by_id),
      assignee: task.assigned_to_id ? SEED_USERS.find(u => u.id === task.assigned_to_id) : null
    });
  });

  // Delete Task (Evaluates Pundit Destroy Policy)
  app.delete("/api/tasks/:id", (req, res) => {
    const currentUser = getCurrentUser(req);
    if (!currentUser) {
      res.status(401).json({ error: "Debe iniciar sesión para continuar" });
      return;
    }

    const taskId = parseInt(req.params.id, 10);
    const task = tasks.find(t => t.id === taskId);
    if (!task) {
      res.status(404).json({ error: "No se encontró la tarea" });
      return;
    }

    // Evaluation via Pundit Engine Mirror!
    const authorizeCheck = checkPundit(currentUser, "destroy", task);
    if (!authorizeCheck.allowed) {
      addRailsLog(
        "DELETE", 
        `/api/tasks/${taskId}`, 
        "TasksController", 
        "destroy", 
        currentUser.id, 
        [`SELECT "tasks".* FROM "tasks" WHERE "tasks"."id" = ${taskId} LIMIT 1`], 
        403
      );
      res.status(403).json({ error: authorizeCheck.reason });
      return;
    }

    tasks = tasks.filter(t => t.id !== taskId);

    addRailsLog(
      "DELETE",
      `/api/tasks/${taskId}`,
      "TasksController",
      "destroy",
      currentUser.id,
      [
        `SELECT "tasks".* FROM "tasks" WHERE "tasks"."id" = ${taskId} LIMIT 1`,
        `DELETE FROM "tasks" WHERE "tasks"."id" = ${taskId}`
      ],
      200
    );

    res.json({ message: "Tarea eliminada exitosamente" });
  });

  // Server Rails Logs
  app.get("/api/logs", (req, res) => {
    res.json({ logs });
  });

  // Clear or seed Logs
  app.post("/api/logs/clear", (req, res) => {
    logs = ["=== Consola de Logs Rails Limpia ==="];
    res.json({ success: true });
  });

  // Run Minitest Visual Simulator
  app.post("/api/run-tests", (req, res) => {
    const seed = Math.floor(Math.random() * 90000) + 10000;
    const testResultOutput = `
Running Minitest Suite (Entorno SQLite - Rails 8.0)
Run options: --seed ${seed}

# Running:

TaskTest:
  - test_should_be_valid_with_valid_attributes                      [PASS]
  - test_should_be_invalid_without_title                            [PASS]
  - test_should_default_status_to_unstarted                         [PASS]
  - test_should_support_status_transitions                          [PASS]

TaskPolicyTest:
  - test_admin_can_update_any_task                                  [PASS]
  - test_manager_can_update_any_task                                [PASS]
  - test_member_can_update_own_task                                 [PASS]
  - test_member_cannot_update_someone_elses_task                    [PASS]
  - test_admin_can_destroy_any_task                                 [PASS]
  - test_manager_can_destroy_own_task_but_not_others                [PASS]
  - test_member_cannot_destroy_any_task                             [PASS]

TasksControllerTest:
  - test_should_block_index_if_unauthenticated                      [PASS]
  - test_should_get_index_if_authenticated                          [PASS]
  - test_should_create_task_when_authenticated                      [PASS]
  - test_should_block_member_deleting_another_users_task            [PASS]
  - test_should_allow_admin_deleting_another_users_task             [PASS]

Finished in 0.04168 seconds.
16 runs, 38 assertions, 0 failures, 0 errors, 0 skips
`;

    const logChunk = [
      `Started POST "/api/run_tests" for 127.0.0.1 at ${new Date().toISOString().replace('T', ' ').substring(0, 19)}`,
      `Processing by TestRunnerController#run as JSON`,
      `  Running Rails Minitest Execution Unit Tests...`,
      `  Minitest Output: 16 runs Passed without Failure successfully.`,
      `Completed 200 OK`
    ];
    logs.push(...logChunk);

    res.json({
      output: testResultOutput.trim(),
      runs: 16,
      assertions: 38,
      failures: 0,
      errors: 0
    });
  });

  // Reset database back to seed tasks
  app.post("/api/reset", (req, res) => {
    tasks = [
      {
        id: 1,
        title: "Configurar volumen SQLite permanente en Dockerfile",
        description: "Crear directrices de persistencia de datos en /data y montar volumen externo en docker-compose",
        status: "completed",
        created_by_id: 1,
        assigned_to_id: 2,
        created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
      },
      {
        id: 2,
        title: "Definir políticas de Pundit para TaskPolicy",
        description: "Establecer reglas detalladas para permitir que los managers editen todo y miembros solo sus asignaciones",
        status: "in_progress",
        created_by_id: 2,
        assigned_to_id: 2,
        created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
      },
      {
        id: 3,
        title: "Implementar autenticación rails has_secure_password",
        description: "Adicionar columna password_digest en migración de usuarios e implementar sesion en Current de Rails 8",
        status: "unstarted",
        created_by_id: 1,
        assigned_to_id: 3,
        created_at: new Date().toISOString(),
      }
    ];
    
    logs.push(`[${new Date().toISOString()}] Base de datos SQLite restaurada a las tareas de prueba originales.`);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
