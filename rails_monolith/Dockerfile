# syntax=docker/dockerfile:1
# Production Dockerfile for Ruby on Rails + React Integrated Monolith

# Stage 1: Build React Assets
FROM node:20-alpine AS build-node
WORKDIR /app
COPY package*.json tsconfig.json vite.config.ts ./
RUN npm ci
COPY src/ ./src/
COPY index.html ./
# Build and bundle React frontend compile assets to /app/dist (or public/assets inside rails compilation)
RUN npm run build

# Stage 2: Build Rails Monolith
FROM ruby:3.3-slim
WORKDIR /rails

# Install system dependencies (including sqlite3 and node runtime)
RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y \
    build-essential \
    curl \
    git \
    libsqlite3-dev \
    nodejs \
    pkg-config && \
    rm -rf /var/lib/apt/lists/* /var/cache/apt/archives/*

# Set rails environment variables
ENV RAILS_ENV="production" \
    BUNDLE_DEPLOYMENT="1" \
    BUNDLE_PATH="/usr/local/bundle" \
    BUNDLE_WITHOUT="development test"

# Copy Gemfile and install dependencies
COPY Gemfile Gemfile.lock ./
RUN bundle install && \
    rm -rf ~/.bundle/ "${BUNDLE_PATH}"/ruby/*/cache "${BUNDLE_PATH}"/ruby/*/bundler/gems/*/.git

# Copy Rails source code
COPY . .

# Copy compiled React frontend assets from Stage 1 into Rails public/ assets folder
COPY --from=build-node /app/dist/ ./public/

# Provision directory for SQLite persistent database
RUN mkdir -p /data
ENV DATABASE_URL="sqlite3:/data/production.sqlite3"

# Entrypoint prepares database and starts server
EXPOSE 3000
CMD ["bin/rails", "server", "-b", "0.0.0.0", "-p", "3000"]
