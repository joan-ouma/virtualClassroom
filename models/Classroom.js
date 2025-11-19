const mongoose = require('mongoose');

const classroomSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: String,
    subject: { type: String, required: true },
    gradeLevel: String,
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    students: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    schedule: {
        days: [String],
        startTime: String,
        endTime: String
    },
    resources: [{
        title: String,
        description: String,
        fileUrl: String,
        fileType: String,
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        uploadedAt: { type: Date, default: Date.now }
    }],
    assignments: [{
        title: String,
        description: String,
        dueDate: Date,
        maxPoints: Number,
        submissions: [{
            student: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            fileUrl: String,
            submittedAt: Date,
            grade: Number,
            feedback: String
        }],
        createdAt: { type: Date, default: Date.now }
    }],
    isActive: { type: Boolean, default: true },
    classroomCode: { type: String, unique: true },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// Generate unique classroom code before saving
classroomSchema.pre('save', async function(next) {
    if (this.isNew) {
        this.classroomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    }
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('Classroom', classroomSchema);