const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String },
  status: { type: String, enum: ['Todo', 'In Progress', 'Done'], default: 'Todo' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }
}, { timestamps: true });

// Compound Index for fast user-specific pagination and sorting
TaskSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Task', TaskSchema);