# Task model representing tasks in SQLite database
class Task < ApplicationRecord
  # Statuses
  enum :status, { unstarted: "unstarted", in_progress: "in_progress", completed: "completed" }, default: "unstarted"

  belongs_to :creator, class_name: "User", foreign_key: "created_by_id"
  belongs_to :assignee, class_name: "User", foreign_key: "assigned_to_id", optional: true

  validates :title, presence: true, length: { maximum: 100 }
  validates :status, presence: true
end
