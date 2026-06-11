# SessionsController managing Rails authentication session creation and deletion
class SessionsController < ApplicationController
  skip_before_action :authenticate_user!, only: [:create, :show_current]

  # GET /api/sessions/current
  def show_current
    if current_user
      render json: { authenticated: true, user: current_user.as_json(only: [:id, :name, :email, :role]) }
    else
      render json: { authenticated: false }
    end
  end

  # POST /api/sessions
  def create
    user = User.find_by(email: params[:email])

    if user&.authenticate(params[:password])
      session[:user_id] = user.id
      render json: { 
        message: "Autenticación exitosa", 
        user: user.as_json(only: [:id, :name, :email, :role]) 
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
end
