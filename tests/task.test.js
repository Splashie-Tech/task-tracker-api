const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Task = require('../src/models/Task');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server'); 

jest.setTimeout(15000);

// 1. MOCK REDIS: Intercepts Redis before it connects in server setup
jest.mock('../src/config/redis', () => ({
  redisClient: {
    get: jest.fn().mockResolvedValue(null),       // Pretend it's always a cache miss initially
    setEx: jest.fn().mockResolvedValue('OK'),     // Pretend saving to cache worked
    del: jest.fn().mockResolvedValue(1)           // Pretend clearing cache worked
  },
  connectRedis: jest.fn().mockResolvedValue(true) // Prevent actual connection attempts
}));

let token;
let userId;
let mongoServer;

// 2. SETUP: Run before any tests start
beforeAll(async () => {
  process.env.JWT_SECRET = 'super_secret_test_key';
  
  // Connect to an isolated test database
  mongoServer = await MongoMemoryServer.create({
    download: { skipMD5Check: true }
  });
  const testMongoUri = mongoServer.getUri();
  await mongoose.connect(testMongoUri);
  
  // Wipe test database clean to ensure consistent states
  await User.deleteMany({});
  await Task.deleteMany({});

  // Seed a test user so we can generate valid auth signatures
  const testUser = new User({
    name: 'Jessica Tester',
    email: 'jessica@test.com',
    password: 'password123'
  });
  await testUser.save();
  
  userId = testUser._id;
  // Create a valid JWT payload mimicking our auth middleware requirements
  token = jwt.sign({ userId: testUser._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
}, 60000);

// 3. TEARDOWN: Clean up after all tests are finished
afterAll(async () => {
  await User.deleteMany({});
  await Task.deleteMany({});
  await mongoose.connection.close(); // Prevent Jest from hanging
  if (mongoServer) await mongoServer.stop();
});

describe('Task Tracker Integration Flow', () => {

  // Test Layer 1: Security & Auth Blocking
  it('should reject requests without a Bearer Token (Auth Middleware)', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'Unauthorized task' });
      
    expect(res.statusCode).toEqual(401);
    expect(res.body.message).toEqual(expect.stringContaining('Access denied'));
  });

  // Test Layer 2: Input Validation Routing
  it('should reject malformed payloads failing Joi schemas (Validation Middleware)', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'ab' }); // Too short based on Joi rules (.min(3))

    expect(res.statusCode).toEqual(400);
  });

  // Test Layer 3 & 4: Successful Write & Cache Invalidation
  it('should parse valid auth/data, write to Mongo, and invalidate Redis cache', async () => {
    const { redisClient } = require('../src/config/redis');
    
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ 
        title: 'Complete Week 15 Backend',
        description: 'Ensure caching layer handles write-through invalidation.' 
      });

    // Check HTTP layer response
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('_id');
    expect(res.body.title).toEqual('Complete Week 15 Backend');

    // Confirm it reached MongoDB by asserting database state
    const databaseTask = await Task.findOne({ userId });
    expect(databaseTask).toBeTruthy();
    expect(databaseTask.title).toEqual('Complete Week 15 Backend');

    // Verify Write Invalidation: Did our controller try to wipe the old cache?
    expect(redisClient.del).toHaveBeenCalledWith(`tasks:${userId}`);
  });

  // Test Layer 5: Pagination and Read Handling
  it('should retrieve page and limit paginated data correctly', async () => {
    const res = await request(app)
      .get('/api/tasks?page=1&limit=5')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toEqual(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});