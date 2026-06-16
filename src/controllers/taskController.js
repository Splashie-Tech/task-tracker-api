const Task = require('../models/Task');
const { redisClient } = require('../config/redis');

// CREATE Task (Write Invalidation)
exports.createTask = async (req, res) => {
  try {
    const task = new Task({ ...req.body, userId: req.user.userId });
    await task.save();

    // Clear user's list cache to force fresh read next time
    await redisClient.del(`tasks:${req.user.userId}`);

    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};

// GET All Tasks (Read-Through Cache + Pagination)
exports.getTasks = async (req, res) => {
  try {
    const userId = req.user.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const cacheKey = `tasks:${userId}:p${page}:l${limit}`;

    // 1. Try hitting Redis cache
    const cachedTasks = await redisClient.get(cacheKey);
    if (cachedTasks) {
      return res.status(200).json({ source: 'cache', data: JSON.parse(cachedTasks) });
    }

    // 2. Cache Miss - Query MongoDB using indexes & pagination
    const tasks = await Task.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // 3. Save to Redis with a 5-minute TTL (300 seconds)
    await redisClient.setEx(cacheKey, 300, JSON.stringify(tasks));

    res.status(200).json({ source: 'database', data: tasks });
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};