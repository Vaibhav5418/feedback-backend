# Feedback API

Express.js backend API for the Feedback Management Dashboard.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Run the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login and get JWT token

### Public Endpoints
- `POST /api/feedback` - Add new feedback (public, no auth required)

### Protected Endpoints (Require JWT Token)
- `GET /api/feedback` - Get all feedbacks (with optional `?rating=X` filter)
- `GET /api/stats` - Get analytics (total, average, positive, negative)
- `GET /api/feedback/export` - Export feedbacks to CSV (with optional `?rating=X` filter)
- `GET /health` - Health check

## Database

Uses MongoDB with Mongoose ODM. The `feedbacks` collection is created automatically.

### MongoDB Setup

**Local Development:**
1. Install MongoDB locally or use MongoDB Atlas (free cloud database)
2. Set the connection string in environment variable:
   ```bash
   MONGODB_URI=mongodb://localhost:27017/feedback-db
   ```

**MongoDB Atlas (Recommended for Deployment):**
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free cluster
3. Get your connection string
4. Set `MONGODB_URI` environment variable with your Atlas connection string

## Environment Variables

- `PORT` - Server port (default: 3001)
- `MONGODB_URI` - MongoDB connection string (default: mongodb://localhost:27017/feedback-db)
- `JWT_SECRET` - Secret key for JWT tokens (default: development key - change in production!)

## Default Credentials

A default admin user is automatically created on first run:
- **Username:** `admin`
- **Password:** `admin123`

**Important:** Change the default password in production!

## Deployment

The backend can be deployed to Render, Railway, or Cyclic. Make sure to:
- Set the `PORT` environment variable (usually auto-set by platform)
- Set the `MONGODB_URI` environment variable with your MongoDB Atlas connection string

