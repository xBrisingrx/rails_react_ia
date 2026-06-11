require "test_helper"

class TaskPolicyTest < ActiveSupport::TestCase
  setup do
    @admin = User.create!(name: "Admin User", email: "admin@example.com", password: "password", role: "admin")
    @manager = User.create!(name: "Manager User", email: "manager@example.com", password: "password", role: "manager")
    @member_a = User.create!(name: "Member A", email: "membera@example.com", password: "password", role: "member")
    @member_b = User.create!(name: "Member B", email: "memberb@example.com", password: "password", role: "member")

    @task_by_a = Task.create!(title: "Tarea de A", creator: @member_a, assigned_to_id: @member_a.id)
    @task_by_mgr = Task.create!(title: "Tarea de Manager", creator: @manager)
  end

  # Test UPDATE?Policy rules
  test "admin can update any task" do
    assert TaskPolicy.new(@admin, @task_by_a).update?
    assert TaskPolicy.new(@admin, @task_by_mgr).update?
  end

  test "manager can update any task" do
    assert TaskPolicy.new(@manager, @task_by_a).update?
    assert TaskPolicy.new(@manager, @task_by_mgr).update?
  end

  test "member can update own task" do
    assert TaskPolicy.new(@member_a, @task_by_a).update?
  end

  test "member cannot update someone else's task" do
    refute TaskPolicy.new(@member_b, @task_by_a).update?
  end

  # Test DESTROY?Policy rules
  test "admin can destroy any task" do
    assert TaskPolicy.new(@admin, @task_by_a).destroy?
    assert TaskPolicy.new(@admin, @task_by_mgr).destroy?
  end

  test "manager can destroy own task but not others" do
    assert TaskPolicy.new(@manager, @task_by_mgr).destroy?
    refute TaskPolicy.new(@manager, @task_by_a).destroy?
  end

  test "member cannot destroy any task" do
    refute TaskPolicy.new(@member_a, @task_by_a).destroy?
    refute TaskPolicy.new(@member_b, @task_by_a).destroy?
  end
end
