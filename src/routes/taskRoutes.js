const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const auth = require('../middleware/auth');
const { validateTask } = require('../middleware/validate');

// Protect entire route file with auth
router.use(auth);

router.post('/', validateTask, taskController.createTask);
router.get('/', taskController.getTasks);

module.exports = router;