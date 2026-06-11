require "test_helper"

class TasksControllerTest < ActionDispatch::IntegrationTest
  setup do
    @admin = User.create!(name: "Admin User", email: "admin@test.com", password: "password", role: "admin")
    @member = User.create!(name: "Member User", email: "member@test.com", password: "password", role: "member")
    @task = Task.create!(title: "Tarea Existente", creator: @admin)
  end

  test "should block index if unauthenticated" do
    get api_tasks_url, as: :json
    assert_response :unauthorized
  end

  test "should get index if authenticated" do
    # Authenticate via helper setting session
    sign_in_as(@member)

    get api_tasks_url, as: :json
    assert_response :success
    assert_kind_of Array, JSON.parse(response.body)
  end

  test "should create task when authenticated" do
    sign_in_as(@member)

    assert_difference("Task.count", 1) do
      post api_tasks_url, params: { task: { title: "Test Nueva Tarea", description: "Detalles" } }, as: :json
    end
    assert_response :created
  end

  test "should block member deleting another user's task" do
    sign_in_as(@member)

    delete api_task_url(@task), as: :json
    assert_response :forbidden
  end

  test "should allow admin deleting another user's task" do
    sign_in_as(@admin)

    assert_difference("Task.count", -1) do
      delete api_task_url(@task), as: :json
    end
    assert_response :ok
  end
end
