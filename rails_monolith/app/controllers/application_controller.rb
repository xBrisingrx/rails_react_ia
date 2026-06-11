# ApplicationController containing Rails authentication and Pundit permissions checks
class ApplicationController < ActionController::API
  include Pundit::Authorization

  before_action :authenticate_user!
  
  # Set Current user context
  before_action :set_current_user

  # Handle Pundit authorization errors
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

  def user_not_authorized(exception)
    policy_name = exception.policy.class.to_s.underscore
    render json: { 
      error: "Pundit: No tienes permisos para realizar la acción #{exception.query} según la política #{policy_name}." 
    }, status: :forbidden
  end
end
