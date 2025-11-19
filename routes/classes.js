const express = require('express');
const auth = require('../middleware/auth');
const Classroom = require('../models/Classroom');
const User = require('../models/User');
const router = express.Router();

// Create classroom
router.post('/', auth, async (req, res) => {
    try {
        const { title, description, subject, gradeLevel, schedule } = req.body;

        const classroom = new Classroom({
            title,
            description,
            subject,
            gradeLevel,
            teacher: req.user.userId,
            schedule,
            students: []
        });

        await classroom.save();

        // Populate teacher details
        await classroom.populate('teacher', 'name email');

        res.status(201).json(classroom);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get all classrooms for a user
router.get('/my-classrooms', auth, async (req, res) => {
    try {
        const userId = req.user.userId;
        const userRole = req.user.role;

        let classrooms;
        if (userRole === 'teacher') {
            classrooms = await Classroom.find({ teacher: userId })
                .populate('teacher', 'name email')
                .populate('students', 'name email');
        } else {
            classrooms = await Classroom.find({ students: userId })
                .populate('teacher', 'name email')
                .populate('students', 'name email');
        }

        res.json(classrooms);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get classroom by ID
router.get('/:id', auth, async (req, res) => {
    try {
        const classroom = await Classroom.findById(req.params.id)
            .populate('teacher', 'name email')
            .populate('students', 'name email')
            .populate('resources')
            .populate('assignments.submissions.student', 'name email');

        if (!classroom) {
            return res.status(404).json({ message: 'Classroom not found' });
        }

        res.json(classroom);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Join classroom
router.post('/:id/join', auth, async (req, res) => {
    try {
        const classroom = await Classroom.findById(req.params.id);

        if (!classroom) {
            return res.status(404).json({ message: 'Classroom not found' });
        }

        // Check if already joined
        if (classroom.students.includes(req.user.userId)) {
            return res.status(400).json({ message: 'Already joined this classroom' });
        }

        classroom.students.push(req.user.userId);
        await classroom.save();

        await classroom.populate('teacher', 'name email');
        await classroom.populate('students', 'name email');

        res.json(classroom);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Add resource to classroom
router.post('/:id/resources', auth, async (req, res) => {
    try {
        const { title, fileUrl, fileType } = req.body;

        const classroom = await Classroom.findById(req.params.id);
        if (!classroom) {
            return res.status(404).json({ message: 'Classroom not found' });
        }

        classroom.resources.push({
            title,
            fileUrl,
            fileType
        });

        await classroom.save();
        res.json(classroom);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;