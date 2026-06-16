require('dotenv').config();
const app = require('./src/app');
const mongoose = require('mongoose');
const { connectRedis } = require('./src/config/redis'); // We will build this next

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('🍃 Connected to MongoDB');
    
    await connectRedis();
    
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
};

startServer();