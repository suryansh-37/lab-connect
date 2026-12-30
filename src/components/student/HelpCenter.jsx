import React, { useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  Bot,
  ChevronRight,
  ClipboardList,
  KeyRound,
  LifeBuoy,
  MessageSquare,
  Search,
} from 'lucide-react';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Input } from '../ui/Field';
import PageHeader from '../ui/PageHeader';

const TOPICS = [
  {
    icon: <KeyRound size={18} />,
    title: 'Joining a class',
    description:
      'Find the Join course stream panel on your dashboard, enter the 6-character code from your instructor, and select Enroll in class.',
  },
  {
    icon: <ClipboardList size={18} />,
    title: 'Submitting assignments',
    description:
      'Open Assignments, attach your file, and confirm that your submission is listed before the due date.',
  },
  {
    icon: <MessageSquare size={18} />,
    title: 'Chat and meetings',
    description:
      'Use Communications, Temp Lab sessions, and Meetings to keep in touch with your class and instructor.',
  },
];

const GUIDES = [
  {
    title: 'Joining a course with a join code',
    category: 'Getting started',
    tone: 'accent',
    cover: '/biology_illustration.png',
    description:
      'Open your dashboard, enter the 6-character code from your instructor in Join course stream, and select Enroll in class.',
  },
  {
    title: 'Submitting an assignment',
    category: 'Assignments',
    tone: 'success',
    cover: '/poetry_illustration.png',
    description:
      'Attach your file from the Assignments view and confirm your submission is listed with the due date before submitting.',
  },
  {
    title: 'Finding and sharing class resources',
    category: 'Resources',
    tone: 'warning',
    cover: '/design_illustration.png',
    description:
      'Use the Resource Library to keep readings, slides, and useful links in one place for your class.',
  },
];

const HelpCenter = ({ setActiveSection }) => {
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();

  const matches = (...values) =>
    values.some((value) => value.toLowerCase().includes(normalized));

  const visibleTopics = TOPICS.filter((topic) => matches(topic.title, topic.description));
  const visibleGuides = GUIDES.filter((guide) =>
    matches(guide.title, guide.description, guide.category)
  );
  const hasResults = visibleTopics.length > 0 || visibleGuides.length > 0;

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Support"
        title="Help Center"
        subtitle="Quick answers for common LabConnect questions."
        actions={
          <div className="help-search">
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search help topics..."
              aria-label="Search help topics and guides"
              icon={<Search size={15} />}
            />
          </div>
        }
      />

      {!hasResults ? (
        <Motion.div variants={staggerItem}>
          <EmptyState
            media={
              <span className="empty-state-icon">
                <Search size={20} />
              </span>
            }
            title="No matching help topics"
            description={`We couldn't find anything for "${query.trim()}". Try a different keyword.`}
            actions={
              <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                Clear search
              </Button>
            }
          />
        </Motion.div>
      ) : (
        <>
          {visibleTopics.length > 0 && (
            <Motion.section
              className="help-section"
              aria-labelledby="help-topics-title"
              variants={staggerItem}
            >
              <div className="ui-section-head">
                <h2 className="ui-section-title" id="help-topics-title">
                  Browse help topics
                </h2>
                <Badge tone="neutral">
                  {visibleTopics.length} {visibleTopics.length === 1 ? 'topic' : 'topics'}
                </Badge>
              </div>
              <div className="support-topics">
                {visibleTopics.map((topic) => (
                  <Card key={topic.title} className="support-topic" inset>
                    <span className="support-topic__icon">{topic.icon}</span>
                    <h3>{topic.title}</h3>
                    <p>{topic.description}</p>
                  </Card>
                ))}
              </div>
            </Motion.section>
          )}

          {visibleGuides.length > 0 && (
            <Motion.section
              className="help-section"
              aria-labelledby="help-guides-title"
              variants={staggerItem}
            >
              <div className="ui-section-head">
                <h2 className="ui-section-title" id="help-guides-title">
                  Guides
                </h2>
                <Badge tone="neutral">
                  {visibleGuides.length} {visibleGuides.length === 1 ? 'guide' : 'guides'}
                </Badge>
              </div>

              <div className="overview-grid">
                <div className="overview-col">
                  <div className="guide-list">
                    {visibleGuides.map((guide) => (
                      <Card key={guide.title} className="guide-card" inset>
                        <div className="guide-card__cover">
                          <img src={guide.cover} alt="" loading="lazy" />
                        </div>
                        <div className="guide-card__body">
                          <div className="guide-card__meta">
                            <Badge tone={guide.tone}>{guide.category}</Badge>
                          </div>
                          <h3 className="guide-card__title">{guide.title}</h3>
                          <p className="guide-card__desc">{guide.description}</p>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>

                <aside className="overview-col">
                  <Card className="support-panel">
                    <div className="panel-heading">
                      <span className="panel-icon">
                        <LifeBuoy size={17} />
                      </span>
                      <div>
                        <h3>Still need help?</h3>
                        <p className="side-panel-desc">
                          Course-specific questions are best answered by your instructor. These
                          spaces can help you get unstuck.
                        </p>
                      </div>
                    </div>

                    <div className="support-links">
                      <button
                        type="button"
                        className="quick-action"
                        onClick={() => setActiveSection?.('communications')}
                      >
                        <span className="quick-action__icon quick-action__icon--accent">
                          <MessageSquare size={16} />
                        </span>
                        <span className="quick-action__body">
                          <strong>Open communications</strong>
                          <small>Message your class and instructor</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                      <button
                        type="button"
                        className="quick-action"
                        onClick={() => setActiveSection?.('ai-assistant')}
                      >
                        <span className="quick-action__icon quick-action__icon--success">
                          <Bot size={16} />
                        </span>
                        <span className="quick-action__body">
                          <strong>Ask the AI Assistant</strong>
                          <small>Get help understanding course material</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </Card>
                </aside>
              </div>
            </Motion.section>
          )}
        </>
      )}
    </Motion.div>
  );
};

export default HelpCenter;
