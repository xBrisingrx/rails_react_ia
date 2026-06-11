# User model for Rails 8 custom authenticators
class User < ApplicationRecord
  has_secure_password

  # Active Storage attachment for profile picture
  has_one_attached :avatar

  # Roles supporting Pundit policies
  enum :role, { admin: "admin", manager: "manager", member: "member" }, default: "member"

  has_many :tasks, foreign_key: :created_by_id, dependent: :destroy

  validates :email, presence: true, uniqueness: true, format: { with: URI::MailTo::EMAIL_REGEXP }
  validates :name, presence: true
  validates :password, presence: true, length: { minimum: 6 }, if: -> { new_record? || password.present? }
end
