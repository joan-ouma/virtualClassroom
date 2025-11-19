const express = require('express');
const auth = require('../middleware/auth');
const upload = require('../middleware/upload');
const Resource = require('../models/Resource');
const router = express.Router();

// Get all public resources
router.get('/', async (req, res) => {
    try {
        const { subject, gradeLevel, type } = req.query;
        let filter = { isPublic: true };

        if (subject) filter.subject = new RegExp(subject, 'i');
        if (gradeLevel) filter.gradeLevel = gradeLevel;
        if (type) filter.fileType = type;

        const resources = await Resource.find(filter)
            .populate('uploadedBy', 'name email')
            .sort({ createdAt: -1 });

        res.json(resources);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get resources by subject
router.get('/subject/:subject', async (req, res) => {
    try {
        const resources = await Resource.find({
            subject: new RegExp(req.params.subject, 'i'),
            isPublic: true
        })
            .populate('uploadedBy', 'name email')
            .sort({ createdAt: -1 });

        res.json(resources);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Upload new resource with file
router.post('/', auth, upload.single('file'), async (req, res) => {
    try {
        const { title, description, subject, gradeLevel, isPublic } = req.body;

        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        // Determine file type
        const getFileType = (mimetype) => {
            if (mimetype.startsWith('image/')) return 'image';
            if (mimetype.startsWith('video/')) return 'video';
            if (mimetype === 'application/pdf') return 'pdf';
            if (mimetype.includes('document') || mimetype.includes('word')) return 'document';
            return 'other';
        };

        const resource = new Resource({
            title,
            description,
            fileUrl: `/uploads/${req.file.filename}`,
            fileType: getFileType(req.file.mimetype),
            subject,
            gradeLevel,
            isPublic: isPublic !== undefined ? isPublic : true,
            uploadedBy: req.user.userId
        });

        await resource.save();
        await resource.populate('uploadedBy', 'name email');

        res.status(201).json(resource);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get user's uploaded resources
router.get('/my-resources', auth, async (req, res) => {
    try {
        const resources = await Resource.find({ uploadedBy: req.user.userId })
            .populate('uploadedBy', 'name email')
            .sort({ createdAt: -1 });

        res.json(resources);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Download resource (increment download count)
router.get('/:id/download', async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }

        // Increment download count
        resource.downloads += 1;
        await resource.save();

        // Serve the file
        const filePath = path.join(__dirname, '..', resource.fileUrl);
        res.download(filePath);
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Delete resource
router.delete('/:id', auth, async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }

        // Check if user owns the resource
        if (resource.uploadedBy.toString() !== req.user.userId && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Not authorized to delete this resource' });
        }

        // Delete the physical file
        const fs = require('fs');
        const filePath = path.join(__dirname, '..', resource.fileUrl);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        await Resource.findByIdAndDelete(req.params.id);
        res.json({ message: 'Resource deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

module.exports = router;