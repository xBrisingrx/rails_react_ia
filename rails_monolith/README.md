# Monolito Ruby on Rails + React con SQLite y Pundit

Este directorio contiene la arquitectura del monolito de Rails y React solicitado.

## Características de la Arquitectura
- **Ruby on Rails 8:** Motor del backend con API JSON y renderizado de activos.
- **React Frontend:** Interfaz de usuario interactiva montada con Vite y estilizada con clases de Tailwind CSS y componentes visuales estilo Shadcn.
- **Autenticación Nativa (Rails Authenticator):** Basada en `has_secure_password` y gestión segura de sesiones sobre `session[:user_id]`.
- **SQLite3:** Configurado para persistencia de datos liviana y eficiente en entornos de contenedores locales.
- **Pundit (Roles y Permisos):** Sistema de control de acceso que asegura que los roles de `admin`, `manager` y `member` tengan sus respectivas delimitaciones al consultar o modificar tareas.
- **Minitest:** Casos de prueba exhaustivos para validar la integridad de los modelos de datos, las reglas de permisos de Pundit y las respuestas de controladores.
- **Docket & Docker Compose:** Construcción multi-etapada para empaquetar activos de Node y correr el servidor de rieles de forma aislada y persistente.

## Estructura del Proyecto
- `/app/models/user.rb` - Modelo de usuario con enums de roles y autenticación.
- `/app/models/task.rb` - Modelo de tareas.
- `/app/policies/task_policy.rb` - Centro de permisos Pundit para tareas.
- `/app/controllers/sessions_controller.rb` - Autenticación y creación de sesiones.
- `/app/controllers/tasks_controller.rb` - Acciones de tareas autorizadas mediante `authorize @task`.
- `/test/...` - Casos de pruebas unitarias y de integración de Minitest.
- `/Dockerfile` y `/docker-compose.yml` - Configuración para despliegue productivo.

## Cómo Utilizar Localmente
1. Clona el repositorio.
2. Levanta los contenedores con Docker:
   ```bash
   docker compose up --build
   ```
3. El monolito se iniciará en `http://localhost:3000`. Las migraciones iniciales de SQLite se ejecutarán automáticamente.
