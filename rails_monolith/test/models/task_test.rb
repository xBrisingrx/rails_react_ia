require "test_helper"

class TaskTest < ActiveSupport::TestCase
  setup do
    @user = User.create!(
      name: "Test User",
      email: "test@example.com",
      password: "password123",
      role: "member"
    )
  end

  test "should be valid with valid attributes" do
    task = Task.new(title: "Hacer café", status: :unstarted, creator: @user)
    assert task.valid?
  end

  test "should be invalid without title" do
    task = Task.new(status: :unstarted, creator: @user)
    assert_not task.valid?
    assert_includes task.errors[:title], "no puede estar en blanco"
  end

  test "should default status to unstarted" do
    task = Task.create!(title: "Nueva tarea sin estado", creator: @user)
    assert_equal "unstarted", task.status
  end

  test "should support status transitions" do
    task = Task.create!(title: "Tarea en progreso", creator: @user)
    task.in_progress!
    assert task.completed?
  end
end
