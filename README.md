# Personal Finance Tracker

A full-stack personal finance tracking application built with React, Node.js, Express, PostgreSQL, and JWT authentication. Features include transaction management, category organization, budget tracking, and comprehensive financial statistics with Chart.js visualizations.

## Features

- **User Authentication**: Secure JWT-based authentication with refresh tokens
- **Transaction Management**: Add, edit, delete, and filter income and expense transactions
- **Category Management**: Organize transactions with custom categories
- **Budget Tracking**: Set and monitor budgets for categories or overall spending
- **Dashboard**: Overview of financial metrics, recent transactions, and budget progress
- **Statistics**: Visual charts showing income vs expenses, spending by category, and monthly trends
- **Security**: Rate limiting, input validation, audit logging, and secure password hashing

## Tech Stack

### Backend
- Node.js + Express
- PostgreSQL
- JWT (jsonwebtoken)
- bcrypt for password hashing
- express-validator for input validation
- Helmet for security headers

### Frontend
- React 18
- React Router for navigation
- Chart.js + react-chartjs-2 for data visualization
- Vite for build tooling
- Lucide React for icons

## Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
cd finance-tracker
npm run install:all
```

### 2. Database Setup

Create a PostgreSQL database:

```bash
createdb finance_tracker
```

Or using psql:

```sql
CREATE DATABASE finance_tracker;
```

### 3. Backend Configuration

Copy the example environment file and configure it:

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` with your configuration:

```env
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://user:password@localhost:5432/finance_tracker
JWT_SECRET=your-secret-key-minimum-32-characters-long
JWT_REFRESH_SECRET=your-different-refresh-secret-minimum-32-characters
ALLOWED_ORIGINS=http://localhost:3000
MAX_REQUEST_SIZE=100kb
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

**Important**: Generate secure random strings for `JWT_SECRET` and `JWT_REFRESH_SECRET` (minimum 32 characters each, and they must be different).

### 4. Run Database Migrations

```bash
npm run migrate
```

This will create all necessary database tables.

### 5. Start the Application

#### Development Mode

Terminal 1 - Backend:
```bash
npm run dev:backend
```

Terminal 2 - Frontend:
```bash
npm run dev:frontend
```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:3001

#### Production Mode

Build the frontend:
```bash
npm run build:frontend
```

Start the backend:
```bash
npm run start:backend
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout

### Transactions
- `GET /api/transactions` - Get all transactions (with filters)
- `GET /api/transactions/:id` - Get a single transaction
- `POST /api/transactions` - Create a transaction
- `PUT /api/transactions/:id` - Update a transaction
- `DELETE /api/transactions/:id` - Delete a transaction
- `GET /api/transactions/statistics` - Get transaction statistics

### Categories
- `GET /api/categories` - Get all categories
- `POST /api/categories` - Create a category
- `PUT /api/categories/:id` - Update a category
- `DELETE /api/categories/:id` - Delete a category

### Budgets
- `GET /api/budgets` - Get all budgets
- `POST /api/budgets` - Create a budget
- `PUT /api/budgets/:id` - Update a budget
- `DELETE /api/budgets/:id` - Delete a budget

### Dashboard
- `GET /api/dashboard` - Get dashboard data

## Security Features

- JWT-based authentication with access and refresh tokens
- Password hashing with bcrypt (12 rounds)
- Rate limiting to prevent abuse
- Input validation and sanitization
- CORS protection
- Security headers via Helmet
- Audit logging for important actions
- SQL injection prevention via parameterized queries

## Project Structure

```
finance-tracker/
├── backend/
│   ├── src/
│   │   ├── config/          # Configuration
│   │   ├── controllers/     # Request handlers
│   │   ├── db/              # Database setup and migrations
│   │   ├── middleware/      # Auth, validation, rate limiting
│   │   ├── routes/          # API routes
│   │   └── server.js        # Entry point
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable components
│   │   ├── contexts/        # React contexts
│   │   ├── pages/           # Page components
│   │   ├── services/        # API service layer
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
└── package.json
```

## License

MIT
