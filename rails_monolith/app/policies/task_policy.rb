# TaskPolicy for Pundit. Encapsulates roles and permissions:
# - Admin: Full access control.
# - Manager: Create, view, update all tasks. Can only delete tasks they created.
# - Member: View all visible tasks. Create tasks. Can only edit tasks they created or are assigned to. Cannot delete.
class TaskPolicy < ApplicationPolicy
  attr_reader :user, :record

  def initialize(user, record)
    @user = user
    @record = record
  end

  def index?
    true
  end

  def show?
    true
  end

  def create?
    # All authenticated users can create tasks
    user.present?
  end

  def update?
    return false unless user.present?

    # Admins can do anything
    return true if user.admin?

    # Managers can update any task
    return true if user.manager?

    # Members can only update tasks they created or are assigned to
    user.id == record.created_by_id || user.id == record.assigned_to_id
  end

  def destroy?
    return false unless user.present?

    # Admins can delete anything
    return true if user.admin?

    # Managers can only delete tasks they personally created
    return true if user.manager? && user.id == record.created_by_id

    # Members cannot delete any tasks
    false
  end

  # Scope to filter which records are readable
  class Scope < Scope
    def resolve
      if user.admin? || user.manager?
        scope.all
      else
        # members can only see tasks they created or are assigned to
        scope.where("created_by_id = ? OR assigned_to_id = ?", user.id, user.id)
      end
    end
  end
end
