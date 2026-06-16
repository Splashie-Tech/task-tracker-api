const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const jwt = require('jsonwebtoken');

// Mock Redis so tests don't require an active running Redis server
jest.mock('../src/config/redis', () => ({
  redisClient: {
    get: jest.fn().mockResolvedValue(null),
    setEx: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1)
  }
}));

let token;
let userId;

beforeAll(async () => {
  process.env.JWT_SECRET = 'testsecret';
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/testdb');
  
  // Clear any existing users and create a test user
  await User.deleteMany({});
  const user = new User({ name: 'Tester', email: 'test@test.com', password: 'password123' });
  await user.save();
  
  userId = user._id;
  token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET);
});

afterAll(async () => {
  await mongoose.connection.close();
});

describe('POST /api/tasks', () => {
  it('should prevent access if unauthenticated', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'No Token Task' });
    expect(res.statusCode).toEqual(401);
  });

  it('should enforce validation rules (fail on short title)', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'ab' });
    expect(res.statusCode).toEqual(400);
  });

  it('should successfully create a task with a valid token', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Valid Test Task', description: 'Testing pipeline flow' });
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('_id');
  });
});