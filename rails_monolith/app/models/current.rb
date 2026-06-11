# Rails 8 style CurrentAttributes object for thread-safe user context
class Current < ActiveSupport::CurrentAttributes
  attribute :user
end
