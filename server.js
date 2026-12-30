import crypto from 'crypto';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from './src/models/User.js';
import { Resource } from './src/models/Resource.js';
import { Session } from './src/models/Session.js';
import { Message } from './src/models/Message.js';
import { Assignment } from './src/models/Assignment.js';
import { Submission } from './src/models/Submission.js';
import { Class } from './src/models/Class.js';
import { Attendance } from './src/models/Attendance.js';
import { Announcement } from './src/models/Announcement.js';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex');
if (!process.env.JWT_SECRET) {
    console.warn('⚠️ JWT_SECRET is not set in .env — using a random per-process secret (sessions reset on restart).');
}

const app = express();
app.use(cors({
    origin: function (origin, callback) {
        if (!origin) return callback(null, true);
        // Allow local dev hosts and any vercel.app subdomain
        if (origin.includes('localhost') || origin.includes('127.0.0.1') || origin.includes('vercel.app')) {
            return callback(null, true);
        }
        return callback(new Error('CORS Policy: Origin not allowed'), false);
    },
    credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const PORT = 5000;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
    console.error("❌ MONGODB_URI is extremely missing from your .env file!");
    process.exit(1);
}

// ==========================================
// 🧰 SHARED HELPERS
// ==========================================

const ALLOWED_ROLES = ['Student', 'Teacher'];

const isValidObjectId = (value) => Boolean(value) && mongoose.Types.ObjectId.isValid(String(value));

const escapeRegex = (value = '') => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const cleanText = (value, maxLength = 500) => {
    if (typeof value !== 'string') return '';
    return value.trim().slice(0, maxLength);
};

const normalizeEmail = (value) => cleanText(value, 254).toLowerCase();

const normalizeDueDate = (value) => {
    if (value === undefined) return { ok: true, skip: true };
    if (value === null || value === '') return { ok: true, value: null };
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return { ok: false };
    return { ok: true, value: date };
};

const parsePagination = (req, defaultLimit = 20, maxLimit = 50) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || defaultLimit, 1), maxLimit);
    return { page, limit };
};

const getAccessibleClasses = async (userId, role) => {
    if (role === 'Teacher') return Class.find({ teacherId: userId });
    if (role === 'Student') return Class.find({ enrolledStudents: userId });
    return [];
};

const getAccessibleClassNames = async (userId, role) => {
    const classes = await getAccessibleClasses(userId, role);
    return {
        classes,
        ids: classes.map((cls) => cls._id),
        names: classes.map((cls) => cls.courseName)
    };
};

const findOwnedClass = async (classId, teacherId) => {
    if (!isValidObjectId(classId)) return null;
    return Class.findOne({ _id: classId, teacherId });
};

const isClassMember = async (cls, userId) => {
    if (!cls) return false;
    if (String(cls.teacherId) === String(userId)) return true;
    return cls.enrolledStudents.some((id) => String(id._id || id) === String(userId));
};

const assignmentBelongsToTeacher = async (assignment, teacherId) => {
    if (assignment.createdBy && String(assignment.createdBy) === String(teacherId)) return true;
    if (assignment.classId && isValidObjectId(assignment.classId)) {
        const cls = await Class.findOne({ _id: assignment.classId, teacherId });
        if (cls) return true;
    }
    if (assignment.className) {
        const cls = await Class.findOne({ teacherId, courseName: assignment.className });
        if (cls) return true;
    }
    return false;
};

const canStudentAccessAssignment = async (assignment, studentId) => {
    if (assignment.classId && isValidObjectId(assignment.classId)) {
        const cls = await Class.findById(assignment.classId);
        if (!cls) return false;
        return cls.enrolledStudents.some((id) => String(id._id || id) === String(studentId));
    }
    if (!assignment.className) return false;
    const cls = await Class.findOne({ courseName: assignment.className, enrolledStudents: studentId });
    return Boolean(cls);
};

const sanitizeAssignmentForStudent = (assignment, studentId) => {
    const plain = typeof assignment.toObject === 'function' ? assignment.toObject() : { ...assignment };
    plain.submissions = (plain.submissions || [])
        .filter((sub) => String(sub.studentId?._id || sub.studentId) === String(studentId))
        .map((sub) => ({
            ...sub,
            studentId: sub.studentId?._id || sub.studentId
        }));
    return plain;
};

const assignmentAccessFilter = (ids, names) => {
    const clauses = [];
    if (ids.length > 0) clauses.push({ classId: { $in: ids } });
    if (names.length > 0) clauses.push({ className: { $in: names } });
    return clauses.length > 0 ? { $or: clauses } : null;
};

const resourceAccessFilter = async (userId, role) => {
    const { names } = await getAccessibleClassNames(userId, role);
    const clauses = [{ classGroup: 'General' }];
    if (names.length > 0) clauses.push({ classGroup: { $in: names } });
    return { names, filter: { $or: clauses } };
};

const canManageSession = (session, userId) =>
    !session.createdBy || String(session.createdBy) === String(userId);

const displayNameFor = (user) => `${user.fullName || user.name || 'User'} (${user.role})`;

const JITSI_DOMAIN = cleanText(process.env.JITSI_DOMAIN, 200) || 'jitsi.riot.im';

const generateJitsiLink = () => {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let suffix = '';
    for (let i = 0; i < 10; i += 1) {
        suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return `https://${JITSI_DOMAIN}/labconnect-${suffix}`;
};

const roomPresence = {};

const prunePresence = (roomId) => {
    if (!roomPresence[roomId]) return;
    const now = Date.now();
    for (const key in roomPresence[roomId]) {
        if (now - roomPresence[roomId][key].lastSeen > 6000) {
            delete roomPresence[roomId][key];
        }
    }
};

const authorizeMessageRoom = async (roomId, req) => {
    if (!roomId || typeof roomId !== 'string' || roomId.length > 200) {
        return { allowed: false, status: 400, message: 'Invalid room.' };
    }
    if (req.user) {
        if (roomId === 'global-stream' || roomId === 'General') {
            return { allowed: true, session: null };
        }
        const session = await Session.findOne({ title: roomId });
        if (session) return { allowed: true, session };
        return { allowed: false, status: 404, message: 'Room not found.' };
    }
    const session = await Session.findOne({ title: roomId });
    if (!session) {
        return {
            allowed: false,
            status: 403,
            message: 'Guest access is only available for active shared sessions.'
        };
    }
    return { allowed: true, session };
};

const seedDemoUsers = async () => {
    try {
        const studentExists = await User.findOne({ email: 'alexander@example.com' });
        if (!studentExists) {
            const studentPassword = await bcrypt.hash('password123', 10);
            const demoStudent = new User({
                fullName: 'Alexander Student',
                email: 'alexander@example.com',
                password: studentPassword,
                role: 'Student',
                courses: [
                    { id: 1, title: 'Advanced Physics', code: 'Dr. Aris Thorne • Room 402', session: '04', progress: 65, status: 'A- GRADE', iconType: 'target', banner: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?q=80&w=600' },
                    { id: 2, title: 'Modernist Poetry', code: 'Prof. Elena Vance • Online', session: '02', progress: 42, status: 'B+ GRADE', iconType: 'book', banner: 'https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?q=80&w=600' }
                ],
                credits: 94,
                totalCreditsGoal: 120,
                classRank: 12,
                totalStudents: 450,
                weeklyStudyProgress: 18.5,
                weeklyStudyGoal: 25
            });
            await demoStudent.save();
            console.log('✅ Demo student seeded');
        }

        const teacherExists = await User.findOne({ email: 'jenkins@example.com' });
        if (!teacherExists) {
            const teacherPassword = await bcrypt.hash('password123', 10);
            const demoTeacher = new User({
                fullName: 'Professor Jenkins',
                email: 'jenkins@example.com',
                password: teacherPassword,
                role: 'Teacher',
                classes: [
                    { id: 1, title: 'Cell Theory: Biol 101', code: 'BIOL 101', session: '04', iconType: 'beaker', progress: 75, banner: 'https://images.unsplash.com/photo-1532187643603-ba119ca4109e?q=80&w=600' },
                    { id: 2, title: 'Visual Hierarchy Essay', code: 'DS II', session: '02', iconType: 'book', progress: 60, banner: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?q=80&w=600' }
                ],
                assignmentsToGrade: 12,
                classesTodayCount: 3,
                nextClass: 'Bio 101',
                avgAttendance: 94.2,
                avgClassGrade: 'B+',
                activeStudentsCount: 165
            });
            await demoTeacher.save();
            console.log('✅ Demo teacher seeded');
        }
    } catch (err) {
        console.error('❌ Error seeding demo users:', err);
    }
};

mongoose.connect(MONGODB_URI)
    .then(async () => {
        console.log("✅ SUCCESS: Successfully connected to MongoDB Database!");
        await seedDemoUsers();
        app.listen(PORT, () => console.log(`🚀 Backend Server is running efficiently on http://localhost:${PORT}`));
    })
    .catch((error) => console.error("❌ ERROR: Failed to connect!", error));

// ==========================================
// 🔐 AUTHENTICATION ROUTES
// ==========================================

app.post('/api/auth/register', async (req, res) => {
    try {
        const fullName = cleanText(req.body.fullName, 120);
        const email = normalizeEmail(req.body.email);
        const password = typeof req.body.password === 'string' ? req.body.password : '';
        const role = req.body.role;

        if (fullName.length < 2) {
            return res.status(400).json({ message: "Full name is required." });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ message: "A valid email address is required." });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: "Password must be at least 6 characters." });
        }
        if (!ALLOWED_ROLES.includes(role)) {
            return res.status(400).json({ message: "Role must be Student or Teacher." });
        }

        const exists = await User.findOne({ email: new RegExp(`^${escapeRegex(email)}$`, 'i') });
        if (exists) return res.status(400).json({ message: "Account already exists!" });

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({ fullName, email, password: hashedPassword, role });
        await newUser.save();

        return res.status(201).json({ message: "Registration absolute success!" });
    } catch (err) {
        if (err?.code === 11000) {
            return res.status(400).json({ message: "Account already exists!" });
        }
        return res.status(500).json({ message: "Server fault during registration." });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const email = normalizeEmail(req.body.email);
        const password = typeof req.body.password === 'string' ? req.body.password : '';
        const role = req.body.role;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required." });
        }

        const lookup = { email: new RegExp(`^${escapeRegex(email)}$`, 'i') };
        if (role) lookup.role = role;
        const user = await User.findOne(lookup);

        if (!user) return res.status(404).json({ message: "Account entirely not found." });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: "Invalid credentials." });

        const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });

        return res.status(200).json({
            message: "Login actively verified!",
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role
            }
        });
    } catch (err) {
        return res.status(500).json({ message: "Server error at login phase." });
    }
});

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ message: "Access token required" });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: "Invalid or expired token" });
        req.user = user;
        next();
    });
};

const optionalAuth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return next();
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (!err && user) req.user = user;
        next();
    });
};

const requireRole = (...roles) => (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Access token required" });
    if (!roles.includes(req.user.role)) {
        return res.status(403).json({ message: `Only ${roles.join(' or ')} accounts can perform this action.` });
    }
    return next();
};

const getRequestUser = async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) {
        res.status(404).json({ message: "User not found" });
        return null;
    }
    return user;
};

app.get('/api/users/profile', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: "User not found" });

        return res.status(200).json({
            id: user._id,
            _id: user._id,
            fullName: user.fullName,
            email: user.email,
            role: user.role,
            courses: user.courses || [],
            credits: user.credits || 0,
            totalCreditsGoal: user.totalCreditsGoal || 120,
            classRank: user.classRank || 0,
            totalStudents: user.totalStudents || 450,
            weeklyStudyProgress: user.weeklyStudyProgress || 0,
            weeklyStudyGoal: user.weeklyStudyGoal || 25,
            classes: user.classes || [],
            assignmentsToGrade: user.assignmentsToGrade || 0,
            classesTodayCount: user.classesTodayCount || 0,
            nextClass: user.nextClass || "",
            avgAttendance: user.avgAttendance || 0,
            avgClassGrade: user.avgClassGrade || "",
            activeStudentsCount: user.activeStudentsCount || 0,
        });
    } catch (err) {
        return res.status(500).json({ message: "Server error retrieving profile." });
    }
});

// ==========================================
// 🏫 CLASS / COURSE ROUTES
// ==========================================

app.post('/api/classes/create', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'Teacher') {
            return res.status(403).json({ message: "Only teachers can create classes." });
        }
        const courseName = cleanText(req.body.courseName, 150);
        if (!courseName) {
            return res.status(400).json({ message: "Course name is required." });
        }

        const newClass = new Class({
            courseName,
            teacherId: req.user.id
        });
        await newClass.save();
        return res.status(201).json(newClass);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/classes/join', authenticateToken, async (req, res) => {
    try {
        // Fetch user from DB to verify role case-insensitively and securely fallback
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const role = user.role || req.user.role;
        if (!role || role.toLowerCase() !== 'student') {
            return res.status(403).json({ message: "Only students can join classes." });
        }

        const joinCode = cleanText(req.body.joinCode, 10);
        if (!joinCode) {
            return res.status(400).json({ message: "Join code is required." });
        }

        const targetClass = await Class.findOne({ joinCode: joinCode.toUpperCase() });
        if (!targetClass) {
            return res.status(404).json({ message: "Class not found with the provided join code." });
        }

        // Check if student is already enrolled (comparing object ID strings safely)
        const isAlreadyEnrolled = targetClass.enrolledStudents.some(
            (studentId) => studentId.toString() === user._id.toString()
        );

        if (isAlreadyEnrolled) {
            return res.status(400).json({ message: "You are already enrolled in this class." });
        }

        // Push student's mongoose ObjectId instead of raw string
        targetClass.enrolledStudents.push(user._id);
        await targetClass.save();

        return res.status(200).json(targetClass);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.get('/api/classes/me', authenticateToken, async (req, res) => {
    try {
        let classes = [];
        if (req.user.role === 'Teacher') {
            classes = await Class.find({ teacherId: req.user.id })
                .populate('teacherId', 'fullName name email')
                .populate('enrolledStudents', 'fullName name email');
        } else if (req.user.role === 'Student') {
            classes = await Class.find({ enrolledStudents: req.user.id })
                .populate('teacherId', 'fullName name email')
                .populate('enrolledStudents', 'fullName name email');
        } else {
            return res.status(400).json({ message: "Invalid user role." });
        }
        return res.status(200).json(classes);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.get('/api/classes/:classId', authenticateToken, async (req, res) => {
    try {
        if (!isValidObjectId(req.params.classId)) {
            return res.status(404).json({ message: "Class not found." });
        }
        const cls = await Class.findById(req.params.classId)
            .populate('teacherId', 'fullName name email')
            .populate('enrolledStudents', 'name fullName email');
        if (!cls) return res.status(404).json({ message: "Class not found." });
        if (!(await isClassMember(cls, req.user.id))) {
            return res.status(403).json({ message: "You do not have access to this class." });
        }
        return res.status(200).json(cls);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/classes/:classId/remove-student', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'Teacher') {
            return res.status(403).json({ message: "Only teachers can remove students from classes." });
        }
        const { classId } = req.params;
        const studentId = req.body.studentId;

        if (!studentId) {
            return res.status(400).json({ message: "Student ID is required." });
        }

        const targetClass = await findOwnedClass(classId, req.user.id);
        if (!targetClass) {
            return res.status(404).json({ message: "Class not found." });
        }

        // Pull the student from enrolledStudents array
        targetClass.enrolledStudents = targetClass.enrolledStudents.filter(
            (id) => id.toString() !== studentId.toString()
        );
        await targetClass.save();

        // Retrieve populated updated class to return to frontend
        const updatedClass = await Class.findById(classId)
            .populate('teacherId', 'fullName name email')
            .populate('enrolledStudents', 'fullName name email');

        return res.status(200).json(updatedClass);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 📅 CLASS ATTENDANCE & STATS ROUTES
// ==========================================

app.post('/api/classes/:classId/attendance', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'Teacher') {
            return res.status(403).json({ message: "Only teachers can record attendance." });
        }
        const { classId } = req.params;
        const date = cleanText(req.body.date, 20);
        const records = req.body.records;

        if (!date || !Array.isArray(records)) {
            return res.status(400).json({ message: "Date and records array are required." });
        }
        if (!isValidObjectId(classId)) {
            return res.status(404).json({ message: "Class not found." });
        }

        const cls = await findOwnedClass(classId, req.user.id);
        if (!cls) {
            return res.status(403).json({ message: "You can only record attendance for classes you teach." });
        }

        const invalidRecord = records.some(
            (record) =>
                !record ||
                !isValidObjectId(record.studentId) ||
                !['present', 'absent'].includes(record.status)
        );
        if (invalidRecord) {
            return res.status(400).json({ message: "Each record needs a valid studentId and status." });
        }

        const attendance = await Attendance.findOneAndUpdate(
            { classId, date },
            { records },
            { upsert: true, new: true }
        );
        return res.status(200).json(attendance);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.get('/api/classes/:classId/stats', authenticateToken, async (req, res) => {
    try {
        const { classId } = req.params;
        if (!isValidObjectId(classId)) {
            return res.status(404).json({ message: "Class not found." });
        }
        const cls = await Class.findById(classId);
        if (!cls) return res.status(404).json({ message: "Class not found." });
        if (!(await isClassMember(cls, req.user.id))) {
            return res.status(403).json({ message: "You do not have access to this class." });
        }

        const attendanceDocs = await Attendance.find({ classId });
        const assignments = await Assignment.find({
            $or: [{ classId: cls._id }, { className: cls.courseName }]
        });
        const assignmentIds = assignments.map(a => a._id);
        const submissions = await Submission.find({ assignmentId: { $in: assignmentIds } });

        const populatedClass = await Class.findById(classId).populate('enrolledStudents', 'fullName name email');
        const students = populatedClass.enrolledStudents || [];

        const studentStats = students.map(student => {
            const studentIdStr = student._id.toString();

            // 1. Attendance Rate Calculation
            const totalSessions = attendanceDocs.length;
            let presentSessions = 0;
            attendanceDocs.forEach(doc => {
                const record = doc.records.find(r => r.studentId.toString() === studentIdStr);
                if (record && record.status === 'present') {
                    presentSessions++;
                }
            });
            const attendanceRate = totalSessions > 0 ? (presentSessions / totalSessions) * 100 : null;

            // 2. Average Grade Calculation
            const studentSubmissions = submissions.filter(s => s.studentId && s.studentId.toString() === studentIdStr);
            let sumScores = 0;
            let totalMaxPoints = 0;

            studentSubmissions.forEach(sub => {
                const assignment = assignments.find(a => a._id.toString() === sub.assignmentId.toString());
                if (assignment && sub.score !== undefined && sub.score !== null) {
                    sumScores += sub.score;
                    totalMaxPoints += (assignment.points || 100);
                }
            });
            const avgGrade = totalMaxPoints > 0 ? (sumScores / totalMaxPoints) * 100 : null;

            return {
                studentId: student._id,
                fullName: student.fullName || student.name,
                email: student.email,
                attendanceRate: attendanceRate !== null ? Number(attendanceRate.toFixed(1)) : null,
                avgGrade: avgGrade !== null ? Number(avgGrade.toFixed(1)) : null
            };
        });

        // 3. Class Level Stats (Velocity, average attendance, average grade)
        let assignmentVelocity = null;
        if (assignments.length > 0) {
            const sortedAssignments = [...assignments].sort((a, b) => b.createdAt - a.createdAt);
            const mostRecent = sortedAssignments[0];
            const submissionsForRecent = submissions.filter(s => s.assignmentId.toString() === mostRecent._id.toString());

            const enrolledCount = students.length;
            assignmentVelocity = enrolledCount > 0 ? (submissionsForRecent.length / enrolledCount) * 100 : 0;
            assignmentVelocity = Number(assignmentVelocity.toFixed(1));
        }

        const gradedStudents = studentStats.filter(s => s.avgGrade !== null);
        const classAverageGrade = gradedStudents.length > 0
            ? Number((gradedStudents.reduce((sum, s) => sum + s.avgGrade, 0) / gradedStudents.length).toFixed(1))
            : null;

        const attendedStudents = studentStats.filter(s => s.attendanceRate !== null);
        const classAverageAttendance = attendedStudents.length > 0
            ? Number((attendedStudents.reduce((sum, s) => sum + s.attendanceRate, 0) / attendedStudents.length).toFixed(1))
            : null;

        return res.status(200).json({
            studentStats,
            classStats: {
                classAverageGrade: classAverageGrade !== null ? classAverageGrade : 'N/A',
                classAverageAttendance: classAverageAttendance !== null ? classAverageAttendance : 'N/A',
                assignmentVelocity: assignmentVelocity !== null ? assignmentVelocity : 'N/A'
            }
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 📚 RESOURCE HUB ROUTES
// ==========================================

// Get resources visible to the signed-in user (with search, filter & pagination)
app.get('/api/resources', authenticateToken, async (req, res) => {
    try {
        const { filter: accessFilter } = await resourceAccessFilter(req.user.id, req.user.role);
        const q = cleanText(req.query.q, 100);
        const group = cleanText(req.query.group, 150);
        const { page, limit } = parsePagination(req, 12, 50);

        const conditions = [accessFilter];
        if (group && group !== 'All') {
            conditions.push({ classGroup: group });
        }
        if (q) {
            const rx = new RegExp(escapeRegex(q), 'i');
            conditions.push({
                $or: [
                    { title: rx },
                    { description: rx },
                    { uploadedBy: rx },
                    { classGroup: rx }
                ]
            });
        }
        const filter = conditions.length === 1 ? conditions[0] : { $and: conditions };

        const [items, total, groupFacet] = await Promise.all([
            Resource.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
            Resource.countDocuments(filter),
            Resource.aggregate([
                { $match: accessFilter },
                { $group: { _id: '$classGroup', count: { $sum: 1 } } }
            ])
        ]);

        const groups = groupFacet
            .map((entry) => ({ classGroup: entry._id || 'General', count: entry.count }))
            .sort((a, b) => {
                if (a.classGroup === 'General') return -1;
                if (b.classGroup === 'General') return 1;
                return a.classGroup.localeCompare(b.classGroup);
            });

        res.json({
            items,
            total,
            page,
            limit,
            hasMore: page * limit < total,
            groups
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ✅ Get resources created by a specific user
app.get('/api/resources/user/:userId', authenticateToken, async (req, res) => {
    try {
        if (String(req.params.userId) !== String(req.user.id)) {
            return res.status(403).json({ message: "You can only view your own resources." });
        }
        const userResources = await Resource.find({ createdBy: req.params.userId }).sort({ createdAt: -1 });
        res.json(userResources);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Create resource tied to a teacher
app.post('/api/resources', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        const teacher = await getRequestUser(req, res);
        if (!teacher) return;

        const title = cleanText(req.body.title, 200);
        const description = cleanText(req.body.description, 2000);
        const url = cleanText(req.body.url, 2000);
        const classGroup = cleanText(req.body.classGroup, 150) || 'General';

        if (!title || !description || !url) {
            return res.status(400).json({ message: "Title, description, and URL are required." });
        }
        if (!/^https?:\/\//i.test(url)) {
            return res.status(400).json({ message: "Resource URL must start with http:// or https://." });
        }

        const { names } = await getAccessibleClassNames(req.user.id, 'Teacher');
        if (classGroup !== 'General' && !names.includes(classGroup)) {
            return res.status(400).json({ message: "Resource group must be General or one of your classes." });
        }

        const newResource = new Resource({
            title,
            description,
            url,
            classGroup,
            uploadedBy: teacher.fullName || teacher.name || 'Teacher',
            createdBy: teacher._id
        });
        await newResource.save();
        res.status(201).json(newResource);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/resources/:id', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: "Resource not found." });
        }
        const resource = await Resource.findById(req.params.id);
        if (!resource) return res.status(404).json({ message: "Resource not found." });

        const teacher = await getRequestUser(req, res);
        if (!teacher) return;
        const ownsResource = resource.createdBy
            ? String(resource.createdBy) === String(req.user.id)
            : resource.uploadedBy === (teacher.fullName || teacher.name);
        if (!ownsResource) {
            return res.status(403).json({ message: "You can only delete resources you shared." });
        }

        await resource.deleteOne();
        res.json({ message: 'Resource deleted.' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// 📝 ASSIGNMENT ROUTES
// ==========================================

const createAssignment = async (req, res) => {
    try {
        const teacher = await getRequestUser(req, res);
        if (!teacher) return;

        const cls = await findOwnedClass(req.body.classId, req.user.id);
        if (!cls) {
            return res.status(403).json({ message: "You can only post assignments to classes you teach." });
        }

        const title = cleanText(req.body.title, 200);
        if (!title) return res.status(400).json({ message: "Assignment title is required." });

        const description = cleanText(req.body.description, 5000);
        const dueDateResult = normalizeDueDate(req.body.dueDate);
        if (!dueDateResult.ok) return res.status(400).json({ message: "Due date is invalid." });

        const points = req.body.points === undefined ? 100 : Number(req.body.points);
        if (!Number.isFinite(points) || points <= 0 || points > 10000) {
            return res.status(400).json({ message: "Points must be a positive number." });
        }

        const payload = {
            title,
            description,
            classId: cls._id,
            className: cls.courseName,
            uploadedBy: teacher.fullName || teacher.name || 'Instructor',
            createdBy: teacher._id,
            points
        };
        if (!dueDateResult.skip) payload.dueDate = dueDateResult.value;
        if (typeof req.body.fileData === 'string' && req.body.fileData) {
            payload.fileName = cleanText(req.body.fileName, 255);
            payload.fileType = cleanText(req.body.fileType, 120);
            payload.fileSize = cleanText(req.body.fileSize, 60);
            payload.fileData = req.body.fileData;
        }

        const newAssignment = new Assignment(payload);
        await newAssignment.save();
        res.status(201).json(newAssignment);
    } catch (err) {
        console.error('Create assignment error:', err);
        res.status(500).json({ error: err.message });
    }
};

// Get assignments visible to the signed-in user
app.get('/api/assignments', authenticateToken, async (req, res) => {
    try {
        const { ids, names } = await getAccessibleClassNames(req.user.id, req.user.role);
        const accessFilter = assignmentAccessFilter(ids, names);
        if (!accessFilter) return res.json([]);

        const assignments = await Assignment.find(accessFilter).sort({ createdAt: -1 });
        if (req.user.role === 'Student') {
            return res.json(assignments.map((a) => sanitizeAssignmentForStudent(a, req.user.id)));
        }
        res.json(assignments);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ✅ Get assignments created by the signed-in teacher
app.get('/api/assignments/user/:userId', authenticateToken, async (req, res) => {
    try {
        if (String(req.params.userId) !== String(req.user.id)) {
            return res.status(403).json({ message: "You can only view your own assignments." });
        }
        const userAssignments = await Assignment.find({ createdBy: req.user.id }).sort({ createdAt: -1 });
        res.json(userAssignments);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/assignments/:id', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: "Assignment not found." });
        }
        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) return res.status(404).json({ message: "Assignment not found." });
        if (!(await assignmentBelongsToTeacher(assignment, req.user.id))) {
            return res.status(403).json({ message: "You can only edit assignments for your classes." });
        }

        const title = cleanText(req.body.title, 200);
        if (!title) return res.status(400).json({ message: "Assignment title is required." });

        const dueDateResult = normalizeDueDate(req.body.dueDate);
        if (!dueDateResult.ok) return res.status(400).json({ message: "Due date is invalid." });

        let points = assignment.points;
        if (req.body.points !== undefined) {
            points = Number(req.body.points);
            if (!Number.isFinite(points) || points <= 0 || points > 10000) {
                return res.status(400).json({ message: "Points must be a positive number." });
            }
        }

        assignment.title = title;
        if (req.body.description !== undefined) {
            assignment.description = cleanText(req.body.description, 5000);
        }
        if (!dueDateResult.skip) assignment.dueDate = dueDateResult.value;
        assignment.points = points;

        await assignment.save();
        res.json(assignment);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/assignments/class/:classId', authenticateToken, async (req, res) => {
    try {
        if (!isValidObjectId(req.params.classId)) {
            return res.status(404).json({ message: "Class not found." });
        }
        const cls = await Class.findById(req.params.classId);
        if (!cls) return res.status(404).json({ message: "Class not found." });
        if (!(await isClassMember(cls, req.user.id))) {
            return res.status(403).json({ message: "You do not have access to this class." });
        }

        const assignments = await Assignment.find({ classId: req.params.classId })
            .populate('submissions.studentId', 'fullName name email')
            .sort({ createdAt: -1 });
        if (req.user.role === 'Student') {
            return res.json(assignments.map((a) => sanitizeAssignmentForStudent(a, req.user.id)));
        }
        res.json(assignments);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/assignments', authenticateToken, requireRole('Teacher'), createAssignment);

app.post('/api/assignments/create', authenticateToken, requireRole('Teacher'), createAssignment);

app.get('/api/classes/:classId/assignments', authenticateToken, async (req, res) => {
    try {
        if (!isValidObjectId(req.params.classId)) {
            return res.status(404).json({ message: "Class not found." });
        }
        const cls = await Class.findById(req.params.classId);
        if (!cls) return res.status(404).json({ message: "Class not found." });
        if (!(await isClassMember(cls, req.user.id))) {
            return res.status(403).json({ message: "You do not have access to this class." });
        }

        const assignments = await Assignment.find({ classId: req.params.classId })
            .populate('submissions.studentId', 'fullName name email')
            .sort({ createdAt: -1 });
        if (req.user.role === 'Student') {
            return res.json(assignments.map((a) => sanitizeAssignmentForStudent(a, req.user.id)));
        }
        res.json(assignments);
    } catch (err) {
        console.error('Fetch class assignments error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/assignments/:assignmentId/submit', authenticateToken, requireRole('Student'), async (req, res) => {
    try {
        if (!isValidObjectId(req.params.assignmentId)) {
            return res.status(404).json({ message: "Assignment not found." });
        }
        const { fileUrl } = req.body;
        const fileName = cleanText(req.body.fileName, 255) || 'Submission.pdf';
        const studentId = req.user.id;

        if (typeof fileUrl !== 'string' || !fileUrl) {
            return res.status(400).json({ message: "File URL/Data is required." });
        }
        if (fileUrl.length > 20 * 1024 * 1024) {
            return res.status(413).json({ message: "Submission file is too large." });
        }

        const assignment = await Assignment.findById(req.params.assignmentId);
        if (!assignment) {
            return res.status(404).json({ message: "Assignment not found." });
        }
        if (!(await canStudentAccessAssignment(assignment, studentId))) {
            return res.status(403).json({ message: "You must be enrolled in this class to submit." });
        }

        // Fetch student user details to get their name
        const studentUser = await User.findById(studentId);
        if (!studentUser) return res.status(404).json({ message: "Student account not found." });
        const studentName = studentUser.fullName || studentUser.name || "Student";

        const existingIndex = assignment.submissions.findIndex(
            sub => sub.studentId.toString() === studentId.toString()
        );

        const now = new Date();
        const newSubObj = {
            studentId,
            fileUrl,
            fileName,
            submittedAt: now,
            graded: false
        };

        if (existingIndex > -1) {
            assignment.submissions[existingIndex] = newSubObj;
        } else {
            assignment.submissions.push(newSubObj);
        }

        await assignment.save();

        // Sync to Submission model (upsert) and clear any previous grade on resubmission
        await Submission.findOneAndUpdate(
            { assignmentId: assignment._id, studentId },
            {
                $set: {
                    studentName,
                    fileName,
                    fileData: fileUrl,
                    submittedAt: now,
                    graded: false
                },
                $unset: { score: '', feedback: '', gradedAt: '', gradedBy: '' }
            },
            { upsert: true, new: true }
        );

        // Populate studentId for the return payload
        const updatedAssignment = await Assignment.findById(assignment._id)
            .populate('submissions.studentId', 'fullName name email');

        res.status(200).json(sanitizeAssignmentForStudent(updatedAssignment, studentId));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/assignments/:id', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: "Assignment not found." });
        }
        const assignment = await Assignment.findById(req.params.id);
        if (!assignment) return res.status(404).json({ message: "Assignment not found." });
        if (!(await assignmentBelongsToTeacher(assignment, req.user.id))) {
            return res.status(403).json({ message: "You can only delete assignments for your classes." });
        }

        await Promise.all([
            Assignment.findByIdAndDelete(req.params.id),
            Submission.deleteMany({ assignmentId: req.params.id })
        ]);
        res.json({ message: 'Assignment deleted.' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// 📢 ANNOUNCEMENT ROUTES
// ==========================================

app.get('/api/announcements', authenticateToken, async (req, res) => {
    try {
        const { names } = await getAccessibleClassNames(req.user.id, req.user.role);
        if (names.length === 0) return res.json([]);
        const announcements = await Announcement.find({ className: { $in: names } }).sort({ createdAt: -1 });
        res.json(announcements);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/announcements', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        const teacher = await getRequestUser(req, res);
        if (!teacher) return;

        const text = cleanText(req.body.text, 2000);
        const className = cleanText(req.body.className, 150);
        if (!text || !className) {
            return res.status(400).json({ message: "Announcement text and class are required." });
        }
        const cls = await Class.findOne({ teacherId: req.user.id, courseName: className });
        if (!cls) {
            return res.status(403).json({ message: "You can only announce to classes you teach." });
        }

        const newAnnouncement = new Announcement({
            text,
            className: cls.courseName,
            classId: cls._id,
            author: teacher.fullName || teacher.name || 'Instructor',
            avatarColor: '#0284c7'
        });
        await newAnnouncement.save();
        res.status(201).json(newAnnouncement);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/classes/:classId/announcements', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        const text = cleanText(req.body.text, 2000);
        if (!text) return res.status(400).json({ message: "Announcement text is required." });

        const cls = await findOwnedClass(req.params.classId, req.user.id);
        if (!cls) {
            return res.status(403).json({ message: "You can only post announcements to classes you teach." });
        }

        const user = await getRequestUser(req, res);
        if (!user) return;
        const authorName = user.fullName || user.name || "Instructor";

        const newAnnouncement = new Announcement({
            text,
            className: cls.courseName,
            classId: cls._id,
            author: authorName,
            avatarColor: '#0284c7'
        });
        await newAnnouncement.save();
        res.status(201).json(newAnnouncement);
    } catch (err) {
        console.error('Create announcement error:', err);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/announcements/:id', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: "Announcement not found." });
        }
        const announcement = await Announcement.findById(req.params.id);
        if (!announcement) return res.status(404).json({ message: "Announcement not found." });

        let ownsAnnouncement = false;
        if (announcement.classId && isValidObjectId(announcement.classId)) {
            ownsAnnouncement = Boolean(await findOwnedClass(announcement.classId, req.user.id));
        } else {
            const cls = await Class.findOne({ teacherId: req.user.id, courseName: announcement.className });
            ownsAnnouncement = Boolean(cls);
        }
        if (!ownsAnnouncement) {
            return res.status(403).json({ message: "You can only delete announcements for your classes." });
        }

        await announcement.deleteOne();
        res.json({ message: 'Announcement deleted.' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// 📤 SUBMISSION & GRADING ROUTES
// ==========================================

// Get submissions for a specific assignment (teachers: all, students: own only)
app.get('/api/submissions/:assignmentId', authenticateToken, async (req, res) => {
    try {
        if (!isValidObjectId(req.params.assignmentId)) {
            return res.status(404).json({ message: "Assignment not found." });
        }
        const assignment = await Assignment.findById(req.params.assignmentId);
        if (!assignment) return res.status(404).json({ message: "Assignment not found." });

        const filter = { assignmentId: req.params.assignmentId };
        if (req.user.role === 'Teacher') {
            if (!(await assignmentBelongsToTeacher(assignment, req.user.id))) {
                return res.status(403).json({ message: "You can only view submissions for your classes." });
            }
        } else {
            if (!(await canStudentAccessAssignment(assignment, req.user.id))) {
                return res.status(403).json({ message: "You do not have access to this assignment." });
            }
            filter.studentId = req.user.id;
        }

        const submissions = await Submission.find(filter).sort({ createdAt: -1 });
        res.json(submissions);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ✅ Get submissions created by the signed-in student
app.get('/api/submissions/user/:userId', authenticateToken, async (req, res) => {
    try {
        if (String(req.params.userId) !== String(req.user.id)) {
            return res.status(403).json({ message: "You can only view your own submissions." });
        }
        const userSubmissions = await Submission.find({ studentId: req.params.userId }).sort({ createdAt: -1 });
        res.json(userSubmissions);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Grade a student's submission
app.put('/api/submissions/:assignmentId/students/:studentId/grade', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        const { assignmentId, studentId } = req.params;
        if (!isValidObjectId(assignmentId) || !isValidObjectId(studentId)) {
            return res.status(404).json({ message: "Submission not found." });
        }
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) return res.status(404).json({ message: "Assignment not found." });
        if (!(await assignmentBelongsToTeacher(assignment, req.user.id))) {
            return res.status(403).json({ message: "You can only grade submissions for your classes." });
        }

        const maxPoints = assignment.points || 100;
        const score = Number(req.body.score);
        if (req.body.score === '' || req.body.score === undefined || req.body.score === null || !Number.isFinite(score)) {
            return res.status(400).json({ message: "A numeric score is required." });
        }
        if (score < 0 || score > maxPoints) {
            return res.status(400).json({ message: `Score must be between 0 and ${maxPoints}.` });
        }
        const feedback = cleanText(req.body.feedback, 2000);

        const index = assignment.submissions.findIndex(
            (sub) => String(sub.studentId) === String(studentId)
        );
        if (index === -1) {
            return res.status(404).json({ message: "No submission found for this student." });
        }

        const sub = assignment.submissions[index];
        const gradedAt = new Date();
        sub.score = score;
        sub.feedback = feedback;
        sub.graded = true;
        sub.gradedAt = gradedAt;
        await assignment.save();

        const student = await User.findById(studentId);
        const studentName = student ? (student.fullName || student.name || 'Student') : 'Student';

        await Submission.findOneAndUpdate(
            { assignmentId: assignment._id, studentId },
            {
                $set: {
                    studentName,
                    fileName: sub.fileName || 'Submission',
                    fileData: sub.fileUrl,
                    score,
                    feedback,
                    graded: true,
                    gradedAt,
                    gradedBy: req.user.id
                }
            },
            { upsert: true, new: true }
        );

        res.json({
            assignmentId: assignment._id,
            studentId,
            score,
            feedback,
            graded: true,
            gradedAt,
            points: maxPoints
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Student gradebook: tasks, scores, feedback & averages across enrolled classes
app.get('/api/students/me/grades', authenticateToken, requireRole('Student'), async (req, res) => {
    try {
        const studentId = String(req.user.id);
        const classes = await Class.find({ enrolledStudents: req.user.id }).sort({ createdAt: 1 });
        const classIds = classes.map((cls) => cls._id);
        const classNames = classes.map((cls) => cls.courseName);
        const accessFilter = assignmentAccessFilter(classIds, classNames);

        if (!accessFilter) {
            return res.json({
                classes: [],
                summary: { average: null, graded: 0, submitted: 0, totalAssignments: 0, totalEarned: 0, totalPossible: 0 }
            });
        }

        const assignments = await Assignment.find(accessFilter).sort({ createdAt: -1 });
        const assignmentIds = assignments.map((a) => a._id);
        const submissions = await Submission.find({
            assignmentId: { $in: assignmentIds },
            studentId: req.user.id
        });
        const subMap = new Map(submissions.map((s) => [String(s.assignmentId), s]));

        const classGroups = classes.map((cls) => {
            const classAssignments = assignments.filter(
                (a) =>
                    (a.classId && String(a.classId) === String(cls._id)) ||
                    (!a.classId && a.className === cls.courseName)
            );

            const tasks = classAssignments.map((a) => {
                let sub = subMap.get(String(a._id));
                if (!sub) {
                    const embedded = (a.submissions || []).find(
                        (entry) => String(entry.studentId) === studentId
                    );
                    if (embedded) {
                        sub = {
                            fileName: embedded.fileName,
                            submittedAt: embedded.submittedAt,
                            score: embedded.score,
                            feedback: embedded.feedback,
                            graded: embedded.graded
                        };
                    }
                }
                const points = a.points || 100;
                const hasScore = sub && sub.score !== undefined && sub.score !== null;
                const graded = Boolean(sub && (sub.graded || hasScore));
                const score = graded && hasScore ? sub.score : null;

                return {
                    assignmentId: a._id,
                    title: a.title,
                    className: a.className,
                    dueDate: a.dueDate,
                    points,
                    submitted: Boolean(sub),
                    fileName: sub?.fileName || null,
                    submittedAt: sub?.submittedAt || null,
                    graded,
                    score,
                    feedback: sub?.feedback || '',
                    percentage: graded && score !== null
                        ? Number(((score / points) * 100).toFixed(1))
                        : null
                };
            });

            const gradedTasks = tasks.filter((t) => t.graded && t.score !== null);
            const totalEarned = gradedTasks.reduce((sum, t) => sum + t.score, 0);
            const totalPossible = gradedTasks.reduce((sum, t) => sum + t.points, 0);

            return {
                classId: cls._id,
                className: cls.courseName,
                tasks,
                summary: {
                    total: tasks.length,
                    submitted: tasks.filter((t) => t.submitted).length,
                    graded: gradedTasks.length,
                    average: totalPossible > 0 ? Number(((totalEarned / totalPossible) * 100).toFixed(1)) : null,
                    totalEarned,
                    totalPossible
                }
            };
        });

        const allGraded = classGroups.flatMap((group) =>
            group.tasks.filter((t) => t.graded && t.score !== null)
        );
        const totalEarned = allGraded.reduce((sum, t) => sum + t.score, 0);
        const totalPossible = allGraded.reduce((sum, t) => sum + t.points, 0);
        const allTasks = classGroups.flatMap((group) => group.tasks);

        res.json({
            classes: classGroups,
            summary: {
                average: totalPossible > 0 ? Number(((totalEarned / totalPossible) * 100).toFixed(1)) : null,
                graded: allGraded.length,
                submitted: allTasks.filter((t) => t.submitted).length,
                totalAssignments: allTasks.length,
                totalEarned,
                totalPossible
            }
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Create submission tied to the signed-in student
app.post('/api/submissions', authenticateToken, requireRole('Student'), async (req, res) => {
    try {
        const { assignmentId } = req.body;
        if (!isValidObjectId(assignmentId)) {
            return res.status(400).json({ message: "A valid assignmentId is required." });
        }
        const fileName = cleanText(req.body.fileName, 255);
        const fileData = typeof req.body.fileData === 'string' ? req.body.fileData : '';
        if (!fileName || !fileData) {
            return res.status(400).json({ message: "File name and data are required." });
        }

        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) return res.status(404).json({ message: "Assignment not found." });
        if (!(await canStudentAccessAssignment(assignment, req.user.id))) {
            return res.status(403).json({ message: "You must be enrolled in this class to submit." });
        }

        const student = await getRequestUser(req, res);
        if (!student) return;
        const studentName = student.fullName || student.name || 'Student';

        const newSubmission = new Submission({
            assignmentId,
            studentId: student._id,
            studentName,
            fileName,
            fileData,
            submittedAt: new Date()
        });
        await newSubmission.save();

        const existingIndex = assignment.submissions.findIndex(
            (sub) => sub.studentId.toString() === student._id.toString()
        );
        const subData = {
            studentId: student._id,
            fileUrl: fileData,
            fileName,
            submittedAt: newSubmission.submittedAt,
            graded: false
        };
        if (existingIndex > -1) {
            assignment.submissions[existingIndex] = subData;
        } else {
            assignment.submissions.push(subData);
        }
        await assignment.save();

        res.status(201).json(newSubmission);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// 🔎 GLOBAL SEARCH ROUTE
// ==========================================

app.get('/api/search', authenticateToken, async (req, res) => {
    try {
        const q = cleanText(req.query.q, 100);
        const empty = { classes: [], assignments: [], resources: [], announcements: [], messages: [] };
        if (q.length < 2) return res.json(empty);

        const rx = new RegExp(escapeRegex(q), 'i');
        const { ids, names } = await getAccessibleClassNames(req.user.id, req.user.role);

        const classQuery = req.user.role === 'Teacher'
            ? { teacherId: req.user.id }
            : { _id: { $in: ids } };
        const classConditions = [classQuery];
        if (req.user.role === 'Student' && ids.length === 0) {
            classConditions.push({ _id: { $in: [] } });
        }
        classConditions.push({ $or: [{ courseName: rx }, { joinCode: rx }] });

        const assignmentFilter = assignmentAccessFilter(ids, names);
        const resourceAccess = await resourceAccessFilter(req.user.id, req.user.role);
        const sessionTitles = await Session.distinct('title');
        const messageRooms = ['global-stream', 'General', ...sessionTitles];

        const [classes, assignments, resources, announcements, messages] = await Promise.all([
            Class.find({ $and: classConditions }).limit(5),
            assignmentFilter
                ? Assignment.find({
                    $and: [assignmentFilter, { $or: [{ title: rx }, { description: rx }, { className: rx }] }]
                }).limit(5)
                : [],
            Resource.find({
                $and: [resourceAccess.filter, { $or: [{ title: rx }, { description: rx }, { uploadedBy: rx }] }]
            }).limit(5),
            names.length > 0
                ? Announcement.find({
                    $and: [{ className: { $in: names } }, { $or: [{ text: rx }, { author: rx }] }]
                }).limit(5)
                : [],
            Message.find({ roomId: { $in: messageRooms }, text: rx }).sort({ createdAt: -1 }).limit(5)
        ]);

        res.json({
            classes: classes.map((cls) => ({
                _id: cls._id,
                courseName: cls.courseName,
                joinCode: cls.joinCode
            })),
            assignments: assignments.map((a) => ({
                _id: a._id,
                title: a.title,
                className: a.className,
                dueDate: a.dueDate
            })),
            resources: resources.map((r) => ({
                _id: r._id,
                title: r.title,
                classGroup: r.classGroup
            })),
            announcements: announcements.map((a) => ({
                _id: a._id,
                text: a.text,
                className: a.className
            })),
            messages: messages.map((m) => ({
                _id: m._id,
                sender: m.sender,
                text: m.text,
                roomId: m.roomId
            }))
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// 📅 SESSIONS & MEETINGS ROUTES
// ==========================================

app.get('/api/sessions', authenticateToken, async (req, res) => {
    try {
        const sessions = await Session.find().sort({ createdAt: -1 });
        res.json(sessions);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/sessions', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        const now = new Date();
        const defaultDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const defaultTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const baseTitle = cleanText(req.body.title, 120);
        const date = cleanText(req.body.date, 40) || defaultDate;
        const time = cleanText(req.body.time, 40) || defaultTime;
        const link = cleanText(req.body.link, 2000) || generateJitsiLink();
        const classGroup = cleanText(req.body.classGroup, 150) || 'General';
        const isTempChat = Boolean(req.body.isTempChat);

        if (!baseTitle) {
            return res.status(400).json({ message: "A meeting title is required." });
        }

        const sessionTitle = isTempChat ? `${baseTitle} [OTP: ${otpCode}]` : baseTitle;
        const newSession = new Session({
            title: sessionTitle,
            classGroup,
            date,
            time,
            link,
            isTempChat,
            otp: otpCode,
            createdBy: req.user.id
        });
        await newSession.save();
        res.status(201).json(newSession);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/sessions/:id', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: "Session not found." });
        }
        const session = await Session.findById(req.params.id);
        if (!session) return res.status(404).json({ message: "Session not found." });
        if (!canManageSession(session, req.user.id)) {
            return res.status(403).json({ message: "You can only edit sessions you created." });
        }

        const baseTitle = cleanText(req.body.title, 120);
        const date = cleanText(req.body.date, 40) || session.date;
        const time = cleanText(req.body.time, 40) || session.time;
        const link = cleanText(req.body.link, 2000) || session.link || generateJitsiLink();
        const classGroup = cleanText(req.body.classGroup, 150) || session.classGroup || 'General';

        if (!baseTitle) {
            return res.status(400).json({ message: "A meeting title is required." });
        }

        session.title = session.isTempChat ? `${baseTitle} [OTP: ${session.otp}]` : baseTitle;
        session.date = date;
        session.time = time;
        session.link = link;
        session.classGroup = classGroup;
        await session.save();
        res.json(session);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/sessions/join/:otp', async (req, res) => {
    try {
        const otp = cleanText(req.params.otp, 12);
        if (!/^\d{6}$/.test(otp)) {
            return res.status(404).json({ message: "Invalid or officially expired Session OTP code." });
        }
        const session = await Session.findOne({ otp });
        if (!session) return res.status(404).json({ message: "Invalid or officially expired Session OTP code." });
        res.json({
            title: session.title,
            isTempChat: session.isTempChat,
            link: session.isTempChat ? '' : session.link
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/sessions/status/:roomId', async (req, res) => {
    try {
        const session = await Session.findOne({ title: req.params.roomId }).select('_id');
        res.json({ active: Boolean(session) });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/sessions/:id', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        if (!isValidObjectId(req.params.id)) {
            return res.status(404).json({ message: "Session not found." });
        }
        const session = await Session.findById(req.params.id);
        if (!session) return res.status(404).json({ message: "Session not found." });
        if (!canManageSession(session, req.user.id)) {
            return res.status(403).json({ message: "You can only delete sessions you created." });
        }

        await Message.deleteMany({ roomId: session.title });
        if (roomPresence[session.title]) delete roomPresence[session.title];
        await Session.findByIdAndDelete(req.params.id);
        res.json({ message: 'Session and associated temporary chat strictly wiped.' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.delete('/api/sessions/by-title/:title', authenticateToken, requireRole('Teacher'), async (req, res) => {
    try {
        const title = decodeURIComponent(req.params.title);
        const session = await Session.findOne({ title });
        if (!session) return res.status(404).json({ message: "Session not found." });
        if (!canManageSession(session, req.user.id)) {
            return res.status(403).json({ message: "You can only terminate sessions you created." });
        }

        await Message.deleteMany({ roomId: title });
        if (roomPresence[title]) delete roomPresence[title];
        await Session.findByIdAndDelete(session._id);
        res.json({ message: 'Session terminated and all data wiped.' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
// 💬 CHAT MESSAGING ROUTES
// ==========================================

app.get('/api/messages/:roomId', optionalAuth, async (req, res) => {
    try {
        const roomId = req.params.roomId;
        const authorization = await authorizeMessageRoom(roomId, req);
        if (!authorization.allowed) {
            return res.status(authorization.status).json({ message: authorization.message });
        }

        let sessionUser = null;
        if (req.user) {
            sessionUser = await User.findById(req.user.id).select('fullName name role');
        }
        const senderKey = sessionUser ? displayNameFor(sessionUser) : cleanText(req.query.sender, 60);
        const isTyping = req.query.isTyping === 'true';

        if (senderKey) {
            if (!roomPresence[roomId]) roomPresence[roomId] = {};
            roomPresence[roomId][senderKey] = {
                lastSeen: Date.now(),
                isTyping,
                isHost: sessionUser ? sessionUser.role === 'Teacher' : false
            };
        }
        prunePresence(roomId);

        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
        const before = req.query.before;
        const filter = { roomId };
        if (before) {
            if (!isValidObjectId(before)) {
                return res.status(400).json({ message: "Invalid message cursor." });
            }
            filter._id = { $lt: before };
        }

        const docs = await Message.find(filter).sort({ _id: -1 }).limit(limit + 1);
        const hasMore = docs.length > limit;
        const messages = docs.slice(0, limit).reverse();

        res.json({
            messages,
            members: roomPresence[roomId] || {},
            hasMore
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/messages', optionalAuth, async (req, res) => {
    try {
        const roomId = cleanText(req.body.roomId, 200);
        const text = cleanText(req.body.text, 5000);
        if (!roomId) return res.status(400).json({ message: "Room is required." });
        if (!text) return res.status(400).json({ message: "Message text is required." });

        const authorization = await authorizeMessageRoom(roomId, req);
        if (!authorization.allowed) {
            return res.status(authorization.status).json({ message: authorization.message });
        }

        let sender;
        if (req.user) {
            const sessionUser = await User.findById(req.user.id).select('fullName name role');
            if (!sessionUser) return res.status(404).json({ message: "User not found." });
            sender = displayNameFor(sessionUser);
        } else {
            sender = cleanText(req.body.sender, 60);
            if (!sender) return res.status(400).json({ message: "Sender name is required." });
        }

        const fileData = typeof req.body.fileData === 'string' ? req.body.fileData : undefined;
        if (fileData && fileData.length > 20 * 1024 * 1024) {
            return res.status(413).json({ message: "Attachment is too large." });
        }

        const newMessage = new Message({
            roomId,
            sender,
            text,
            time: cleanText(req.body.time, 40) || new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            file: cleanText(req.body.file, 255) || undefined,
            fileSize: cleanText(req.body.fileSize, 60) || undefined,
            fileData,
            isSystem: false
        });
        await newMessage.save();
        res.status(201).json(newMessage);
    } catch (err) { res.status(500).json({ error: err.message }); }
});
