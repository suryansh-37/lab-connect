import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Folder,
  RefreshCw,
  Search,
  UploadCloud,
} from 'lucide-react';
import { apiFetch } from '../../config/api';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Input, Select } from '../ui/Field';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';

const FOLDER_TONES = ['accent', 'teal', 'amber', 'violet', 'blue'];
const PAGE_SIZE = 12;

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const ResourceLibrary = () => {
  const [resources, setResources] = useState([]);
  const [groups, setGroups] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filterClass, setFilterClass] = useState('All');

  const fetchResources = useCallback(async (pageToLoad, append, query, group) => {
    if (append) setIsLoadingMore(true);
    else {
      setIsLoading(true);
      setError('');
    }
    try {
      const params = new URLSearchParams({ page: String(pageToLoad), limit: String(PAGE_SIZE) });
      if (query.trim()) params.set('q', query.trim());
      if (group && group !== 'All') params.set('group', group);

      const res = await apiFetch(`/api/resources?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load resources.');
      const data = await res.json();
      const nextItems = Array.isArray(data.items) ? data.items : [];

      setResources((prev) => (append ? [...prev, ...nextItems] : nextItems));
      setTotal(data.total || 0);
      setPage(data.page || pageToLoad);
      setHasMore(Boolean(data.hasMore));
      if (Array.isArray(data.groups)) setGroups(data.groups);
    } catch (err) {
      console.error('Failed to fetch resources:', err);
      setError('Unable to load the resource library right now.');
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetchResources(1, false, debouncedQuery, filterClass);
  }, [debouncedQuery, filterClass, fetchResources]);

  const classGroups = useMemo(() => {
    const list = groups.map((entry) => entry.classGroup).filter(Boolean);
    return list.includes('General') ? list : ['General', ...list];
  }, [groups]);

  const folders = useMemo(
    () =>
      groups.map((entry, index) => ({
        group: entry.classGroup,
        title: entry.classGroup === 'General' ? 'General Resources' : entry.classGroup,
        label: entry.classGroup === 'General' ? 'Broadcast' : 'Course module',
        count: entry.count,
        tone: FOLDER_TONES[index % FOLDER_TONES.length],
      })),
    [groups]
  );

  const hasActiveFilters = searchQuery.trim().length > 0 || filterClass !== 'All';

  const clearFilters = () => {
    setSearchQuery('');
    setFilterClass('All');
  };

  const retry = () => fetchResources(1, false, debouncedQuery, filterClass);
  const loadMore = () => fetchResources(page + 1, true, debouncedQuery, filterClass);

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Library"
        title="Academic Modules"
        subtitle="Access and organize your curated subject resources."
      />

      {error && (
        <Alert
          tone="danger"
          icon={<AlertCircle size={16} />}
          className="screen-alert"
        >
          <div className="calendar-alert">
            <span>{error}</span>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw size={14} />}
              onClick={retry}
            >
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {!isLoading && !error && folders.length > 0 && (
        <div className="resource-folder-grid">
          {folders.map((folder) => (
            <button
              key={folder.group}
              type="button"
              className={[
                'ui-card ui-card--interactive resource-folder',
                filterClass === folder.group ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setFilterClass(filterClass === folder.group ? 'All' : folder.group)}
              aria-pressed={filterClass === folder.group}
            >
              <span className={`resource-folder__icon resource-folder__icon--${folder.tone}`}>
                <Folder size={20} />
              </span>
              <span className="resource-folder__title">{folder.title}</span>
              <span className="resource-folder__meta">{folder.label}</span>
              <span className="resource-folder__count">
                {folder.count}
                <span>resources</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {!isLoading && !error && total > 0 && (
        <div className="filter-bar">
          <div className="filter-bar__search">
            <Input
              type="search"
              icon={<Search size={15} />}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search resources..."
              aria-label="Search resources"
            />
          </div>
          <div className="filter-bar__select">
            <Select
              value={filterClass}
              onChange={(event) => setFilterClass(event.target.value)}
              aria-label="Filter by class group"
            >
              <option value="All">All groups</option>
              {classGroups.map((group) => (
                <option key={group} value={group}>
                  {group === 'General' ? 'General Resources' : group}
                </option>
              ))}
            </Select>
          </div>
        </div>
      )}

      <div className="ui-section-head">
        <h2 className="ui-section-title">
          Shared Resources <span className="ui-tertiary resource-count">({total})</span>
        </h2>
      </div>

      {isLoading ? (
        <div className="resource-list" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <Card className="resource-row" key={item}>
              <div className="resource-row__main">
                <Skeleton width={36} height={36} radius="8px" />
                <div className="resource-row__body">
                  <Skeleton width="45%" height={15} />
                  <Skeleton width="70%" height={12} />
                </div>
              </div>
              <Skeleton width={92} height={32} radius="8px" />
            </Card>
          ))}
        </div>
      ) : resources.length === 0 ? (
        <EmptyState
          media={
            <span className="empty-state-icon">
              {hasActiveFilters ? <FileText size={22} /> : <UploadCloud size={22} />}
            </span>
          }
          title={
            hasActiveFilters
              ? 'No resources match your filters'
              : 'No shared resources yet'
          }
          description={
            hasActiveFilters
              ? 'Try adjusting your search or choosing a different resource group.'
              : 'When your instructors share materials, they will show up here by course folder.'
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
        <>
          <Motion.div className="resource-list" variants={staggerContainer} initial="hidden" animate="show">
            {resources.map((file) => (
              <Card
                key={file._id}
                className="resource-row"
                variants={staggerItem}
              >
                <div className="resource-row__main">
                  <span className="resource-row__icon">
                    <FileText size={18} />
                  </span>
                  <div className="resource-row__body">
                    <h3>{file.title}</h3>
                    {file.description && <p>{file.description}</p>}
                    <div className="resource-row__meta">
                      <Badge tone="neutral">
                        {file.classGroup === 'General' ? 'General Resources' : file.classGroup}
                      </Badge>
                      {file.uploadedBy && <span>Shared by {file.uploadedBy}</span>}
                      {formatDate(file.createdAt) && <span>· {formatDate(file.createdAt)}</span>}
                    </div>
                  </div>
                </div>
                <div className="resource-row__actions">
                  <a
                    className="ui-btn ui-btn--secondary ui-btn--sm"
                    href={file.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open link
                    <ExternalLink size={14} />
                  </a>
                </div>
              </Card>
            ))}
          </Motion.div>
          {hasMore && (
            <div className="load-more-row">
              <Button variant="secondary" loading={isLoadingMore} onClick={loadMore}>
                {isLoadingMore ? 'Loading...' : `Load more resources (${total - resources.length} left)`}
              </Button>
            </div>
          )}
        </>
      )}
    </Motion.div>
  );
};

export default ResourceLibrary;
