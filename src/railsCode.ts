export interface CodeFile {
  name: string;
  path: string;
  category: "Models" | "Controllers" | "Policies" | "Tests" | "Docker";
  language: "ruby" | "dockerfile" | "yaml" | "markdown";
  content: string;
}

export const RAILS_FILES: CodeFile[] = [
  {
    name: "user.rb",
    path: "app/models/user.rb",
    category: "Models",
    language: "ruby",
    content: `# Modelo de Usuario en Rails 8
class User < ApplicationRecord
  has_secure_password

  # Adjunto de Foto de Perfil con Active Storage de Rails
  has_one_attached :avatar

  # Roles admitidos y controlados mediante Pundit
  enum :role, { admin: "admin", manager: "manager", member: "member" }, default: "member"

  has_many :tasks, foreign_key: :created_by_id, dependent: :destroy

  validates :email, presence: true, uniqueness: true, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :name, presence: true
  validates :password, presence: true, length: { minimum: 6 }, if: -> { new_record? || password.present? }
end`
  },
  {
    name: "task.rb",
    path: "app/models/task.rb",
    category: "Models",
    language: "ruby",
    content: `# Modelo de Tarea en SQLite
class Task < ApplicationRecord
  # Estados soportados por canban / listados
  enum :status, { unstarted: "unstarted", in_progress: "in_progress", completed: "completed" }, default: "unstarted"

  belongs_to :creator, class_name: "User", foreign_key: "created_by_id"
  belongs_to :assignee, class_name: "User", foreign_key: "assigned_to_id", optional: true

  validates :title, presence: true, length: { maximum: 100 }
  validates :status, presence: true
end`
  },
  {
    name: "current.rb",
    path: "app/models/current.rb",
    category: "Models",
    language: "ruby",
    content: `# Rails 8 para mantener contexto de usuario e hilos seguros (CurrentAttributes)
class Current < ActiveSupport::CurrentAttributes
  attribute :user
end`
  },
  {
    name: "application_controller.rb",
    path: "app/controllers/application_controller.rb",
    category: "Controllers",
    language: "ruby",
    content: `# ApplicationController centralizador de filtros de autenticación y Pundit
class ApplicationController < ActionController::API
  include Pundit::Authorization

  before_action :authenticate_user!
  before_action :set_current_user

  # Captura automática de denegación de permisos de Pundit
  rescue_from Pundit::NotAuthorizedError, with: :user_not_authorized

  private

  def authenticate_user!
    unless current_user
      render json: { error: "Debe iniciar sesión para continuar" }, status: :unauthorized
    end
  end

  def current_user
    @current_user ||= if session[:user_id]
      User.find_by(id: session[:user_id])
    end
  end
  helper_method :current_user

  def set_current_user
    Current.user = current_user
  end

  # Respuesta estándar y rastreable ante fallos de autorización
  def user_not_authorized(exception)
    policy_name = exception.policy.class.to_s.underscore
    render json: { 
      error: "Pundit: No tienes permisos para realizar la acción #{exception.query} según la política #{policy_name}." 
    }, status: :forbidden
  end
end`
  },
  {
    name: "sessions_controller.rb",
    path: "app/controllers/sessions_controller.rb",
    category: "Controllers",
    language: "ruby",
    content: `# SessionsController para gestión del autenticador Rails nativo
class SessionsController < ApplicationController
  skip_before_action :authenticate_user!, only: [:create, :show_current]

  # GET /api/sessions/current
  def show_current
    if current_user
      render json: { 
        authenticated: true, 
        user: current_user.as_json(only: [:id, :name, :email, :role]).merge(
          avatar_url: current_user.avatar.attached? ? url_for(current_user.avatar) : nil
        )
      }
    else
      render json: { authenticated: false }
    end
  end

  # POST /api/sessions
  def create
    user = User.find_by(email: params[:email])

    # Verifica bcrypt password hash
    if user&.authenticate(params[:password])
      session[:user_id] = user.id
      render json: { 
        message: "Autenticación exitosa", 
        user: user.as_json(only: [:id, :name, :email, :role]).merge(
          avatar_url: user.avatar.attached? ? url_for(user.avatar) : nil
        )
      }, status: :created
    else
      render json: { error: "Credenciales de correo o contraseña inválidas" }, status: :unprocessable_entity
    end
  end

  # DELETE /api/sessions
  def destroy
    session[:user_id] = nil
    @current_user = nil
    render json: { message: "Sesión cerrada correctamente" }, status: :ok
  end
end`
  },
  {
    name: "tasks_controller.rb",
    path: "app/controllers/tasks_controller.rb",
    category: "Controllers",
    language: "ruby",
    content: `# TasksController gestiona tareas. Autorizado con Pundit Policy
class TasksController < ApplicationController
  before_action :set_task, only: [:show, :update, :destroy]

  # GET /api/tasks (Usa policy_scope para filtrar según rol)
  def index
    @tasks = policy_scope(Task).order(created_at: :desc)
    render json: @tasks.as_json(include: { 
      creator: { only: [:id, :name, :role] },
      assignee: { only: [:id, :name, :role] }
    })
  end

  # GET /api/tasks/:id
  def show
    authorize @task
    render json: @task.as_json(include: { 
      creator: { only: [:id, :name, :role] },
      assignee: { only: [:id, :name, :role] }
    })
  end

  # POST /api/tasks
  def create
    @task = current_user.tasks.new(task_params)
    authorize @task

    if @task.save
      render json: @task.as_json(include: { creator: { only: [:id, :name, :role] } }), status: :created
    else
      render json: { errors: @task.errors.full_messages }, status: :unprocessable_entity
    end
  end

  # PATCH/PUT /api/tasks/:id
  def update
    authorize @task

    if @task.update(task_params)
      render json: @task.as_json(include: { 
        creator: { only: [:id, :name, :role] },
        assignee: { only: [:id, :name, :role] }
      })
    else
      render json: { errors: @task.errors.full_messages }, status: :unprocessable_entity
    end
  end

  # DELETE /api/tasks/:id
  def destroy
    authorize @task
    @task.destroy
    render json: { message: "Tarea eliminada exitosamente" }, status: :ok
  end

  private

  def set_task
    @task = Task.find(params[:id])
  end

  def task_params
    params.require(:task).permit(:title, :description, :status, :assigned_to_id)
  end
end`
  },
  {
    name: "task_policy.rb",
    path: "app/policies/task_policy.rb",
    category: "Policies",
    language: "ruby",
    content: `# TaskPolicy para Pundit. Reglas de control de acceso granulares:
# - Admin: Control absoluto sobre todas las tareas
# - Manager: Crea, asocía y modifica todo. Solo borra si él mismo creó la tarea
# - Member: Crea y lee tareas asignadas/propias. Modifica si es creador o asignatario. No borra nada
class TaskPolicy < ApplicationPolicy
  attr_reader :user, :record

  def initialize(user, record)
    @user = user
    @record = record
  end

  def create?
    user.present? # Cualquier usuario logeado
  end

  def update?
    return false unless user.present?

    return true if user.admin?     # Admins autorizados
    return true if user.manager?   # Managers autorizados para editar todo
    
    # Miembros editan si es creador o asignatario
    user.id == record.created_by_id || user.id == record.assigned_to_id
  end

  def destroy?
    return false unless user.present?

    return true if user.admin?     # Admins borran todo
    
    # Manager borra si creó
    return true if user.manager? && user.id == record.created_by_id

    # Miembros no pueden borrar nada
    false
  end

  # Scope para consultas SQL en SQLite filtradas
  class Scope < Scope
    def resolve
      if user.admin? || user.manager?
        scope.all # Controladores ven todo
      else
        # Miembros ven solo lo relacionado
        scope.where("created_by_id = ? OR assigned_to_id = ?", user.id, user.id)
      end
    end
  end
end`
  },
  {
    name: "task_policy_test.rb",
    path: "test/policies/task_policy_test.rb",
    category: "Tests",
    language: "ruby",
    content: `# Pruebas de políticas Pundit con Minitest
require "test_helper"

class TaskPolicyTest < ActiveSupport::TestCase
  setup do
    @admin = User.create!(name: "Valentina Admin", email: "admin@test.com", password: "password", role: "admin")
    @manager = User.create!(name: "Santiago Mgr", email: "mgr@test.com", password: "password", role: "manager")
    @member_a = User.create!(name: "Lucas Mem", email: "lucas@test.com", password: "password", role: "member")
    @member_b = User.create!(name: "Mateo Mem", email: "mateo@test.com", password: "password", role: "member")

    @task_by_a = Task.create!(title: "Diseño Frontend", creator: @member_a, assigned_to_id: @member_a.id)
    @task_by_mgr = Task.create!(title: "Planificación Sprint", creator: @manager)
  end

  test "admin can update any task" do
    assert TaskPolicy.new(@admin, @task_by_a).update?
    assert TaskPolicy.new(@admin, @task_by_mgr).update?
  end

  test "manager can update overall tasks" do
    assert TaskPolicy.new(@manager, @task_by_a).update?
    assert TaskPolicy.new(@manager, @task_by_mgr).update?
  end

  test "member can only update scoped assignments" do
    assert TaskPolicy.new(@member_a, @task_by_a).update?
    refute TaskPolicy.new(@member_b, @task_by_a).update?
  end

  test "manager cannot destroy others works" do
    refute TaskPolicy.new(@manager, @task_by_a).destroy?
    assert TaskPolicy.new(@manager, @task_by_mgr).destroy?
  end
end`
  },
  {
    name: "Dockerfile",
    path: "Dockerfile",
    category: "Docker",
    language: "dockerfile",
    content: `# syntax=docker/dockerfile:1
# Dockerfile optimizado para Monolito de Rails + React (Persistencia SQLite)

# Etapa 1: Compilar React Frontend (Vite)
FROM node:20-alpine AS build-node
WORKDIR /app
COPY package*.json tsconfig.json vite.config.ts ./
RUN npm ci
COPY src/ ./src/
COPY index.html ./
RUN npm run build

# Etapa 2: Aplicación Rails Monolítica
FROM ruby:3.3-slim
WORKDIR /rails

# Dependencias del sistema (Desarrollo SQLite y Librerias JS secundarias)
RUN apt-get update -qq && \\
    apt-get install --no-install-recommends -y \\
    build-essential \\
    curl \\
    libsqlite3-dev \\
    nodejs && \\
    rm -rf /var/lib/apt/lists/*

ENV RAILS_ENV="production" \\
    BUNDLE_DEPLOYMENT="1" \\
    BUNDLE_PATH="/usr/local/bundle" \\
    BUNDLE_WITHOUT="development test"

COPY Gemfile Gemfile.lock ./
RUN bundle install

COPY . .

# Copiar Assets estáticos producidos de React en la carpeta pública de Rails
COPY --from=build-node /app/dist/ ./public/

# Configurar Volumen SQLite Permanente
RUN mkdir -p /data
ENV DATABASE_URL="sqlite3:/data/production.sqlite3"

EXPOSE 3000
CMD ["bin/rails", "server", "-b", "0.0.0.0", "-p", "3000"]`
  },
  {
    name: "docker-compose.yml",
    path: "docker-compose.yml",
    category: "Docker",
    language: "yaml",
    content: `# Arquitectura de Orquestación Docker Compose para SQLite persistente
version: '3.8'

services:
  web:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - RAILS_ENV=production
      - RAILS_MAX_THREADS=5
      - DATABASE_URL=sqlite3:/data/production.sqlite3
      - SECRET_KEY_BASE=772b1a1ea034bb8f5bebc5...dbbe6a2cc5b
    volumes:
      # Volumen para persistir los cambios de SQLite al apagar o recrear contenedores
      - sqlite_data:/data
    restart: always

volumes:
  sqlite_data:`
  }
];
