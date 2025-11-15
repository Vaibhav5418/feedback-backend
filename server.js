const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Feedback = require('./models/Feedback');
const User = require('./models/User');
const { authenticateToken, JWT_SECRET } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://sonivaibhav037_db_user:ChHKxyXp9m6XfKIz@feedback.wcgntkk.mongodb.net/?appName=feedback';

mongoose.connect(MONGODB_URI)
.then(() => {
  console.log('Connected to MongoDB');
  // Create default admin user if it doesn't exist
  createDefaultUser();
})
.catch((err) => {
  console.error('MongoDB connection error:', err);
  process.exit(1);
});

// Create default admin user
async function createDefaultUser() {
  try {
    const existingUser = await User.findOne({ username: 'admin' });
    if (!existingUser) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      const adminUser = new User({
        username: 'admin',
        password: hashedPassword
      });
      await adminUser.save();
      console.log('Default admin user created (username: admin, password: admin123)');
    }
  } catch (error) {
    console.error('Error creating default user:', error);
  }
}

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Validation helper
const validateFeedback = (req, res, next) => {
  const { name, email, message, rating } = req.body;
  
  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'Name is required' });
  }
  
  if (!message || message.trim() === '') {
    return res.status(400).json({ error: 'Message is required' });
  }
  
  if (!email || email.trim() === '') {
    return res.status(400).json({ error: 'Email is required' });
  }
  
  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be between 1 and 5' });
  }
  
  next();
};

// Public Routes

// POST /api/auth/login - Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, {
      expiresIn: '24h'
    });
    
    res.json({ token, username: user.username });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// POST /api/feedback - Add feedback (public, no auth required)
app.post('/api/feedback', validateFeedback, async (req, res) => {
  try {
    const { name, email, message, rating } = req.body;
    
    const feedback = new Feedback({
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
      rating: parseInt(rating)
    });
    
    const savedFeedback = await feedback.save();
    
    res.status(201).json({
      id: savedFeedback._id,
      name: savedFeedback.name,
      email: savedFeedback.email,
      message: savedFeedback.message,
      rating: savedFeedback.rating,
      createdAt: savedFeedback.createdAt
    });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ error: 'Failed to save feedback' });
  }
});

// Protected Routes (require authentication)

// GET /api/feedback - Fetch all feedback with optional rating filter
app.get('/api/feedback', authenticateToken, async (req, res) => {
  try {
    const { rating } = req.query;
    let query = {};
    
    // Filter by rating if provided
    if (rating) {
      const ratingNum = parseInt(rating);
      if (!isNaN(ratingNum) && ratingNum >= 1 && ratingNum <= 5) {
        query.rating = ratingNum;
      }
    }
    
    const feedbacks = await Feedback.find(query).sort({ createdAt: -1 });
    
    // Transform MongoDB _id to id for consistency
    const transformedFeedbacks = feedbacks.map(feedback => ({
      id: feedback._id,
      name: feedback.name,
      email: feedback.email,
      message: feedback.message,
      rating: feedback.rating,
      createdAt: feedback.createdAt
    }));
    
    res.json(transformedFeedbacks);
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ error: 'Failed to fetch feedbacks' });
  }
});

// GET /api/stats - Get analytics data
app.get('/api/stats', authenticateToken, async (req, res) => {
  try {
    const feedbacks = await Feedback.find({}, 'rating');
    
    const total = feedbacks.length;
    const sum = feedbacks.reduce((acc, feedback) => acc + feedback.rating, 0);
    const average = total > 0 ? (sum / total).toFixed(2) : 0;
    const positive = feedbacks.filter(f => f.rating >= 4).length;
    const negative = feedbacks.filter(f => f.rating < 3).length;
    
    res.json({
      total,
      average: parseFloat(average),
      positive,
      negative
    });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// GET /api/feedback/export - Export feedbacks to CSV
app.get('/api/feedback/export', authenticateToken, async (req, res) => {
  try {
    const { rating } = req.query;
    let query = {};
    
    // Filter by rating if provided
    if (rating) {
      const ratingNum = parseInt(rating);
      if (!isNaN(ratingNum) && ratingNum >= 1 && ratingNum <= 5) {
        query.rating = ratingNum;
      }
    }
    
    const feedbacks = await Feedback.find(query).sort({ createdAt: -1 });
    
    // Generate CSV
    const csvHeader = 'Name,Email,Rating,Message,Created At\n';
    const csvRows = feedbacks.map(feedback => {
      const name = `"${feedback.name.replace(/"/g, '""')}"`;
      const email = `"${feedback.email.replace(/"/g, '""')}"`;
      const message = `"${feedback.message.replace(/"/g, '""')}"`;
      const createdAt = new Date(feedback.createdAt).toISOString();
      return `${name},${email},${feedback.rating},${message},${createdAt}`;
    }).join('\n');
    
    const csv = csvHeader + csvRows;
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=feedbacks.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Failed to export feedbacks' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  try {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
    process.exit(0);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
});
