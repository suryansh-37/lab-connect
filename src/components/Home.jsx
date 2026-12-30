import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  FolderOpen,
  Hash,
  MessageSquare,
  Sparkles,
  User,
} from 'lucide-react';
import Button from './ui/Button';
import Card from './ui/Card';
import Logo from './ui/Logo';
import { staggerContainer, staggerItem, viewportOnce } from '../lib/motion';

const studentFeatures = [
  'Join a class with a 6-character code',
  'Submit assignments and follow your grades',
  'See attendance, resources, and announcements',
];

const teacherFeatures = [
  'Create classes and share join codes',
  'Post assignments and grade submissions',
  'Track attendance, resources, and class insights',
];

const features = [
  {
    icon: <Hash size={18} />,
    title: 'Class streams & join codes',
    desc: 'Create a class, share its 6-character code, and keep every announcement and assignment in one stream.',
  },
  {
    icon: <ClipboardList size={18} />,
    title: 'Assignments & grading',
    desc: 'Post work with file attachments, collect student submissions, and grade them from a single queue.',
  },
  {
    icon: <CheckCircle2 size={18} />,
    title: 'Attendance tracking',
    desc: 'Take attendance by class and date. Students and teachers see clear attendance and grade stats.',
  },
  {
    icon: <FolderOpen size={18} />,
    title: 'Resource library',
    desc: 'Share links and files by class group so reading materials stay organized and easy to find.',
  },
  {
    icon: <MessageSquare size={18} />,
    title: 'Group chat & sessions',
    desc: 'Chat with file attachments, presence, and typing indicators. Guests can join sessions with an OTP.',
  },
  {
    icon: <BrainCircuit size={18} />,
    title: 'AI study assistant',
    desc: 'Ask questions and get structured explanations with a built-in Gemini-powered study assistant.',
  },
];

const subjects = [
  { name: 'Physics', meta: 'Lab diagrams & formulas', src: '/physics_illustration.png' },
  { name: 'Biology', meta: 'Microscopy & genetics', src: '/biology_illustration.png' },
  { name: 'Design', meta: 'Critique & portfolios', src: '/design_illustration.png' },
  { name: 'Poetry', meta: 'Writing workshops', src: '/poetry_illustration.png' },
];

const steps = [
  {
    num: '01',
    title: 'Choose your portal',
    desc: 'Students join classes and submit work. Teachers create classes and manage their stream.',
  },
  {
    num: '02',
    title: 'Connect with a code',
    desc: 'Teachers share a 6-character class code. Students join instantly — no complicated setup.',
  },
  {
    num: '03',
    title: 'Run the class',
    desc: 'Post assignments, take attendance, share resources, chat in groups, and study with the AI assistant.',
  },
];

const Home = ({ onNavigate }) => {
  const reduceMotion = useReducedMotion();

  const float = (delay = 0, distance = 6, duration = 6) =>
    reduceMotion
      ? undefined
      : {
          animate: { y: [0, -distance, 0] },
          transition: { duration, repeat: Infinity, ease: 'easeInOut', delay },
        };

  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="landing-hero__inner ui-container">
          <Motion.div
            className="landing-hero__copy"
            variants={staggerContainer}
            initial="hidden"
            animate="show"
          >
            <Motion.span className="ui-badge ui-badge--accent landing-pill" variants={staggerItem}>
              <Sparkles size={13} />
              Classroom workspace for modern labs
            </Motion.span>

            <Motion.h1 className="landing-title" variants={staggerItem}>
              Teach, learn, and collaborate in one <span>calm workspace.</span>
            </Motion.h1>

            <Motion.p className="landing-lead" variants={staggerItem}>
              LabConnect brings class streams, assignments, attendance, resources, group chat, and an AI
              study assistant into a single focused place for students and teachers.
            </Motion.p>

            <Motion.div className="landing-cta" variants={staggerItem}>
              <Button
                size="lg"
                iconLeft={<User size={18} />}
                iconRight={<ArrowRight size={16} />}
                onClick={() => onNavigate('student-auth')}
              >
                Student portal
              </Button>
              <Button
                size="lg"
                variant="secondary"
                iconLeft={<BookOpen size={18} />}
                onClick={() => onNavigate('teacher-auth')}
              >
                Teacher portal
              </Button>
            </Motion.div>

            <Motion.div className="landing-meta" variants={staggerItem}>
              <span>
                <Check size={14} /> Join with a 6-character class code
              </span>
              <span>
                <Check size={14} /> Works on desktop and mobile
              </span>
            </Motion.div>
          </Motion.div>

          <Motion.div
            className="landing-visual"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
          >
            <div className="ui-card landing-shot">
              <div className="landing-shot__bar">
                <span className="landing-shot__dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="landing-shot__title">
                  <BookOpen size={13} /> Physics · Class stream
                </span>
              </div>
              <div className="landing-shot__media">
                <img src="/physics_illustration.png" alt="Illustration of a physics lab bench" />
              </div>
            </div>

            <Motion.div className="landing-float landing-float--code" {...float(0.2, 6, 6)}>
              <span className="landing-float__icon">
                <Hash size={16} />
              </span>
              <div>
                <div className="landing-float__label">Class join code</div>
                <span className="ui-code">8F2K4Q</span>
              </div>
            </Motion.div>

            <Motion.div className="landing-float landing-float--done" {...float(0.9, 5, 7)}>
              <span className="landing-float__icon">
                <CheckCircle2 size={16} />
              </span>
              <div>
                <div className="landing-float__label">Assignment submitted</div>
                <div className="landing-float__value">Physics 101 · Lab report</div>
              </div>
            </Motion.div>
          </Motion.div>
        </div>
      </section>

      <section className="landing-section ui-container">
        <Motion.div
          className="landing-section__head"
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={viewportOnce}
        >
          <Motion.span className="ui-eyebrow" variants={staggerItem}>
            Two portals, one workspace
          </Motion.span>
          <Motion.h2 className="landing-section__title" variants={staggerItem}>
            Built for the way classes actually run.
          </Motion.h2>
          <Motion.p className="landing-section__lead" variants={staggerItem}>
            Each portal keeps only what you need. Students focus on their classes and work; teachers get
            a clear view of every class they run.
          </Motion.p>
        </Motion.div>

        <Motion.div
          className="landing-portals"
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={viewportOnce}
        >
          <Card
            interactive
            variants={staggerItem}
            className="landing-portal"
            onClick={() => onNavigate('student-auth')}
          >
            <div className="landing-portal__top">
              <span className="landing-portal__icon">
                <User size={20} />
              </span>
              <span className="ui-badge ui-badge--neutral">Student</span>
            </div>
            <h3 className="landing-portal__title">Student portal</h3>
            <p className="landing-portal__desc">
              Everything you need to keep up with classes, submit work on time, and study with less
              friction.
            </p>
            <ul className="landing-portal__list">
              {studentFeatures.map((item) => (
                <li key={item}>
                  <Check size={15} />
                  {item}
                </li>
              ))}
            </ul>
            <div className="landing-portal__footer">
              <span className="landing-portal__cta">
                Open student portal <ArrowRight size={15} />
              </span>
            </div>
          </Card>

          <Card
            interactive
            variants={staggerItem}
            className="landing-portal landing-portal--teacher"
            onClick={() => onNavigate('teacher-auth')}
          >
            <div className="landing-portal__top">
              <span className="landing-portal__icon">
                <BookOpen size={20} />
              </span>
              <span className="ui-badge ui-badge--neutral">Teacher</span>
            </div>
            <h3 className="landing-portal__title">Teacher portal</h3>
            <p className="landing-portal__desc">
              Run your classes from one place: stream announcements, publish assignments, grade work, and
              review class stats.
            </p>
            <ul className="landing-portal__list">
              {teacherFeatures.map((item) => (
                <li key={item}>
                  <Check size={15} />
                  {item}
                </li>
              ))}
            </ul>
            <div className="landing-portal__footer">
              <span className="landing-portal__cta">
                Open teacher portal <ArrowRight size={15} />
              </span>
            </div>
          </Card>
        </Motion.div>
      </section>

      <section className="landing-section landing-section--subtle">
        <div className="ui-container">
          <Motion.div
            className="landing-section__head"
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={viewportOnce}
          >
            <Motion.span className="ui-eyebrow" variants={staggerItem}>
              Features
            </Motion.span>
            <Motion.h2 className="landing-section__title" variants={staggerItem}>
              Everything your class needs, without the clutter.
            </Motion.h2>
            <Motion.p className="landing-section__lead" variants={staggerItem}>
              Core classroom tools work together out of the box, so less time goes into managing tabs and
              more goes into teaching.
            </Motion.p>
          </Motion.div>

          <Motion.div
            className="landing-features"
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={viewportOnce}
          >
            {features.map((feature) => (
              <Motion.div key={feature.title} variants={staggerItem}>
                <Card className="landing-feature" style={{ height: '100%' }}>
                  <span className="landing-feature__icon">{feature.icon}</span>
                  <h3 className="landing-feature__title">{feature.title}</h3>
                  <p className="landing-feature__desc">{feature.desc}</p>
                </Card>
              </Motion.div>
            ))}
          </Motion.div>
        </div>
      </section>

      <section className="landing-section ui-container">
        <Motion.div
          className="landing-section__head"
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={viewportOnce}
        >
          <Motion.span className="ui-eyebrow" variants={staggerItem}>
            Made for every subject
          </Motion.span>
          <Motion.h2 className="landing-section__title" variants={staggerItem}>
            One workspace that fits every classroom.
          </Motion.h2>
          <Motion.p className="landing-section__lead" variants={staggerItem}>
            Use the built-in course artwork or bring your own class names and join codes. Each class gets
            its own stream, assignments, attendance, and resources.
          </Motion.p>
        </Motion.div>

        <Motion.div
          className="landing-subjects"
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={viewportOnce}
        >
          {subjects.map((subject) => (
            <Motion.div key={subject.name} variants={staggerItem}>
              <Card className="landing-subject">
                <div className="landing-subject__media">
                  <img src={subject.src} alt={`${subject.name} illustration`} loading="lazy" />
                </div>
                <div className="landing-subject__body">
                  <div>
                    <div className="landing-subject__name">{subject.name}</div>
                    <div className="landing-subject__meta">{subject.meta}</div>
                  </div>
                </div>
              </Card>
            </Motion.div>
          ))}
        </Motion.div>

        <Motion.div
          className="landing-steps"
          style={{ marginTop: 'clamp(2.5rem, 5vw, 3.5rem)' }}
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={viewportOnce}
        >
          {steps.map((step) => (
            <Motion.div key={step.num} className="landing-step" variants={staggerItem}>
              <span className="landing-step__num">{step.num}</span>
              <h3 className="landing-step__title">{step.title}</h3>
              <p className="landing-step__desc">{step.desc}</p>
            </Motion.div>
          ))}
        </Motion.div>
      </section>

      <section className="landing-section ui-container" style={{ paddingTop: 0 }}>
        <Motion.div
          className="ui-card landing-cta-band"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewportOnce}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="landing-cta-band__inner">
            <h2 className="landing-cta-band__title">Ready to run your next class?</h2>
            <p className="landing-cta-band__lead">
              Sign in to your portal, or jump straight into a session with a 6-digit room code.
            </p>
            <div className="landing-cta">
              <Button
                iconRight={<ArrowRight size={16} />}
                onClick={() => onNavigate('student-auth')}
              >
                Student portal
              </Button>
              <Button
                variant="secondary"
                onClick={() => onNavigate('teacher-auth')}
              >
                Teacher portal
              </Button>
              <Button variant="ghost" onClick={() => onNavigate('quick-join')}>
                Quick Join as guest
              </Button>
            </div>
          </div>
        </Motion.div>
      </section>

      <footer className="landing-footer">
        <div className="ui-container">
          <div className="landing-footer__inner">
            <div className="landing-footer__brand">
              <Logo />
              <p className="landing-footer__tagline">
                A focused classroom workspace for students, teachers, assignments, attendance, and study
                help.
              </p>
            </div>
            <div className="landing-footer__links">
              <Button variant="ghost" size="sm" onClick={() => onNavigate('student-auth')}>
                Student portal
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('teacher-auth')}>
                Teacher portal
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('quick-join')}>
                Quick Join
              </Button>
            </div>
          </div>
          <p className="landing-footer__copyright">
            &copy; {new Date().getFullYear()} LabConnect. Built for modern classrooms.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Home;
