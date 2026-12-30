import React from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  CalendarDays,
  Download,
  FileText,
  Zap,
} from 'lucide-react';
import { students } from '../../data/mockData';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import PageHeader from '../ui/PageHeader';

const TREND = [
  { week: 'Wk 1', value: 72 },
  { week: 'Wk 2', value: 76 },
  { week: 'Wk 3', value: 74 },
  { week: 'Wk 4', value: 81 },
  { week: 'Wk 5', value: 79 },
  { week: 'Wk 6', value: 85 },
  { week: 'Wk 7', value: 88 },
];

const REPORT_DEFINITIONS = [
  {
    title: 'Term grades',
    description: 'Average grades and completion status for every student.',
    icon: FileText,
    tone: 'accent',
    buildRows: () => [
      ['Student', 'Average Grade', 'Completion %', 'Status'],
      ...students.map((student) => [student.name, student.grade, student.comp, student.status]),
    ],
  },
  {
    title: 'Attendance audit',
    description: 'Attendance rates paired with support ticket counts.',
    icon: CalendarDays,
    tone: 'success',
    buildRows: () => [
      ['Student', 'Attendance', 'Support Tickets', 'Status'],
      ...students.map((student) => [student.name, student.att, student.issues, student.status]),
    ],
  },
  {
    title: 'Engagement summary',
    description: 'Activity score, chat interactions, and last-seen status.',
    icon: Activity,
    tone: 'warning',
    buildRows: () => [
      ['Student', 'Engagement %', 'Chat Interactions', 'Last Active'],
      ...students.map((student) => [student.name, student.engagement, student.chat, student.lastActive]),
    ],
  },
  {
    title: 'Intervention report',
    description: 'Students needing outreach based on grades and support needs.',
    icon: AlertTriangle,
    tone: 'danger',
    buildRows: () => [
      ['Student', 'Status', 'Average Grade', 'Completion %', 'Support Tickets'],
      ...students.map((student) => [
        student.name,
        student.status,
        student.grade,
        student.comp,
        student.issues,
      ]),
    ],
  },
];

const csvCell = (value) => {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const downloadCsv = (report) => {
  const rows = report.buildRows();
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const filename = `${report.title.toLowerCase().replace(/\s+/g, '-')}.csv`;
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
};

export const Analytics = () => {
  const averageScore = Math.round(TREND.reduce((sum, item) => sum + item.value, 0) / TREND.length);

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Analytics"
        title="Class intelligence"
        subtitle="Spot performance trends and act on critical alerts before they grow."
        actions={<Badge tone="neutral">Term snapshot</Badge>}
      />

      <div className="analytics-layout">
        <Card className="analytics-card" variants={staggerItem}>
          <div className="analytics-card__head">
            <div>
              <h2>Term performance trend</h2>
              <p>Weekly score average across recorded assessments</p>
            </div>
            <Badge tone="success">{averageScore}% average</Badge>
          </div>

          <div className="trend-chart" role="img" aria-label="Term performance trend bar chart">
            {TREND.map((item, index) => (
              <div className="trend-bar" key={item.week}>
                <div className="trend-bar__track">
                  <span
                    className={`trend-bar__fill${index === TREND.length - 1 ? ' is-latest' : ''}`}
                    style={{ height: `${item.value}%` }}
                  />
                </div>
                <span className="trend-bar__label">{item.week}</span>
              </div>
            ))}
          </div>

          <div className="analytics-card__foot">
            <span className="analytics-card__foot-item">
              <BarChart2 size={15} />
              Peak week score: {Math.max(...TREND.map((item) => item.value))}%
            </span>
            <span className="analytics-card__foot-item">
              <Zap size={15} />
              {TREND[TREND.length - 1].value - TREND[0].value > 0 ? '+' : ''}
              {TREND[TREND.length - 1].value - TREND[0].value} pts growth since week 1
            </span>
          </div>
        </Card>

        <Card className="analytics-card" variants={staggerItem}>
          <div className="analytics-card__head">
            <div>
              <h2>Critical alerts</h2>
              <p>Signals that need your attention this week</p>
            </div>
          </div>
          <div className="analytics-alerts">
            <Alert tone="danger" icon={<AlertTriangle size={18} />}>
              <strong>Attendance drop:</strong> 4 students fell below 70% attendance this week.
            </Alert>
            <Alert tone="warning" icon={<Zap size={18} />}>
              <strong>Low submission:</strong> Biology 101 homework #3 submissions are at 60%.
            </Alert>
            <Alert tone="info" icon={<Activity size={18} />}>
              <strong>Engagement note:</strong> Average activity score is up 6 points across the last two weeks.
            </Alert>
          </div>
        </Card>
      </div>
    </Motion.div>
  );
};

export const Reports = () => (
  <Motion.div variants={staggerContainer} initial="hidden" animate="show">
    <PageHeader
      eyebrow="Reports"
      title="Automated reports"
      subtitle="Export student data as spreadsheet-ready CSV files for audits and parent meetings."
      actions={<Badge tone="neutral">CSV export</Badge>}
    />

    <div className="report-grid">
      {REPORT_DEFINITIONS.map((report) => {
        const ReportIcon = report.icon;
        return (
          <Card key={report.title} className="report-card" variants={staggerItem} interactive>
            <span className={`report-card__icon report-card__icon--${report.tone}`}>
              <ReportIcon size={22} />
            </span>
            <h3>{report.title}</h3>
            <p>{report.description}</p>
            <Button
              variant="secondary"
              iconLeft={<Download size={15} />}
              onClick={() => downloadCsv(report)}
            >
              Download CSV
            </Button>
          </Card>
        );
      })}
    </div>
  </Motion.div>
);
