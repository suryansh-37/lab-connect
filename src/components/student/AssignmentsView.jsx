import React, { useEffect, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { BookOpen, Search } from 'lucide-react';
import { apiFetch } from '../../config/api';
import { staggerContainer, staggerItem } from '../../lib/motion';
import AssignmentCard from '../AssignmentCard';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { Input, Select } from '../ui/Field';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';

const AssignmentsView = ({ profileData }) => {
  const [assignments, setAssignments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('All');

  useEffect(() => {
    const fetchAssignments = async () => {
      try {
        const res = await apiFetch('/api/assignments');
        if (res.ok) {
          const data = await res.json();
          setAssignments(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to fetch assignments:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAssignments();
  }, []);

  const classNames = [
    'All',
    ...new Set(assignments.map((assignment) => assignment.className).filter(Boolean)),
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = assignments.filter((assignment) => {
    const searchable = [
      assignment.title,
      assignment.description,
      assignment.fileName,
      assignment.className,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const matchSearch = !normalizedQuery || searchable.includes(normalizedQuery);
    const matchClass = filterClass === 'All' || assignment.className === filterClass;
    return matchSearch && matchClass;
  });

  const hasActiveFilters = normalizedQuery.length > 0 || filterClass !== 'All';
  const clearFilters = () => {
    setSearchQuery('');
    setFilterClass('All');
  };

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Coursework"
        title="Assignments & Materials"
        subtitle="Documents and assignments uploaded by your instructors."
      />

      {!isLoading && assignments.length > 0 && (
        <Motion.div className="filter-bar" variants={staggerItem}>
          <div className="filter-bar__search">
            <Input
              type="search"
              icon={<Search size={15} />}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search assignments and files..."
              aria-label="Search assignments and files"
            />
          </div>
          <div className="filter-bar__select">
            <Select
              value={filterClass}
              onChange={(event) => setFilterClass(event.target.value)}
              aria-label="Filter by class"
            >
              {classNames.map((className) => (
                <option key={className} value={className}>
                  {className}
                </option>
              ))}
            </Select>
          </div>
        </Motion.div>
      )}

      {isLoading ? (
        <div className="assignment-list" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div className="ui-card assignment-card" key={item}>
              <div className="assignment-card__identity">
                <Skeleton width={36} height={36} radius="8px" />
                <div className="assignment-card__heading">
                  <Skeleton width="55%" height={15} />
                  <div className="assignment-card__meta">
                    <Skeleton width="30%" height={11} />
                  </div>
                </div>
              </div>
              <Skeleton width="90%" height={12} />
              <Skeleton width="40%" height={12} />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          media={
            <span className="empty-state-icon">
              <BookOpen size={22} />
            </span>
          }
          title={assignments.length === 0 ? 'No assignments yet' : 'No assignments match your filters'}
          description={
            assignments.length === 0
              ? "Your instructors haven't posted any assignments yet. Check back later."
              : 'Try adjusting your search or choosing a different class.'
          }
          actions={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <Motion.div
          className="assignment-list"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {filtered.map((assignment) => (
            <AssignmentCard
              key={assignment._id || assignment.id}
              assignment={assignment}
              role="Student"
              profileData={profileData}
            />
          ))}
        </Motion.div>
      )}
    </Motion.div>
  );
};

export default AssignmentsView;
