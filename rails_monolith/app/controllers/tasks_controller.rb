# TasksController managing Task mutations and index. Authorized by Pundit.
class TasksController < ApplicationController
  before_action :set_task, only: [:show, :update, :destroy]

  # GET /api/tasks
  def index
    # Resolve index list via policy scoping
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
      render json: @task.as_json(include: { 
        creator: { only: [:id, :name, :role] }
      }), status: :created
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
end
