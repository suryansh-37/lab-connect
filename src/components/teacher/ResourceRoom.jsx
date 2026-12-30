import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { motion as Motion } from 'framer-motion';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Link as LinkIcon,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { apiFetch } from '../../config/api';
import { AppContext } from '../../context/AppContext';
import { staggerContainer, staggerItem } from '../../lib/motion';
import Alert from '../ui/Alert';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { Field, Input, Select, Textarea } from '../ui/Field';
import IconButton from '../ui/IconButton';
import PageHeader from '../ui/PageHeader';
import Skeleton from '../ui/Skeleton';

const EMPTY_FORM = { title: '', description: '', url: '', classGroup: 'General' };
const PAGE_SIZE = 10;

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const ResourceRoom = () => {
  const { currentUser } = useContext(AppContext);
  const confirm = useConfirm();
  const [resources, setResources] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchResources = useCallback(async (pageToLoad = 1, append = false) => {
    if (append) setIsLoadingMore(true);
    else {
      setIsLoading(true);
      setErrorMsg('');
    }
    try {
      const params = new URLSearchParams({
        page: String(pageToLoad),
        limit: String(PAGE_SIZE),
      });
      const res = await apiFetch(`/api/resources?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch resources.');
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : [];
      setResources((prev) => (append ? [...prev, ...items] : items));
      setTotal(data.total || 0);
      setPage(data.page || pageToLoad);
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      console.error('Failed to fetch resources:', err);
      setErrorMsg('Could not fetch resources from the database.');
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, []);

  const fetchClasses = useCallback(async () => {
    try {
      const res = await apiFetch('/api/classes/me');
      if (res.ok) {
        const data = await res.json();
        setClasses(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Failed to fetch classes:', err);
    }
  }, []);

  useEffect(() => {
    fetchResources(1, false);
    fetchClasses();
  }, [fetchResources, fetchClasses]);

  const classGroups = useMemo(() => {
    const groups = ['General'];
    classes.forEach((cls) => {
      if (cls.courseName && !groups.includes(cls.courseName)) groups.push(cls.courseName);
    });
    return groups;
  }, [classes]);

  const ownsResource = (resource) => {
    if (resource.createdBy) return String(resource.createdBy) === String(currentUser?.id || currentUser?._id);
    return resource.uploadedBy === (currentUser?.fullName || '');
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (successMsg) setSuccessMsg('');
  };

  const handleShare = async (event) => {
    event.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.url.trim()) return;

    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        url: form.url.trim(),
        classGroup: form.classGroup,
      };

      const res = await apiFetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to post resource to the database.');
      }

      setForm((prev) => ({ ...EMPTY_FORM, classGroup: prev.classGroup }));
      setSuccessMsg(`"${payload.title}" was added to the resource vault.`);
      await fetchResources(1, false);
    } catch (err) {
      console.error('Failed to share resource:', err);
      setErrorMsg(err.message || 'Failed to post resource.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (resource) => {
    const confirmed = await confirm({
      title: 'Delete resource?',
      message: `"${resource.title}" will be removed from the Resource Bank. Students will no longer see it.`,
      confirmLabel: 'Delete resource',
      cancelLabel: 'Cancel',
      tone: 'danger',
    });
    if (!confirmed) return;
    setDeletingId(resource._id);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await apiFetch(`/api/resources/${resource._id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Resource could not be deleted.');
      }
      setSuccessMsg(`"${resource.title}" was removed from the resource vault.`);
      await fetchResources(1, false);
    } catch (err) {
      console.error('Failed to delete resource:', err);
      setErrorMsg(err.message || 'Resource could not be deleted.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Motion.div variants={staggerContainer} initial="hidden" animate="show">
      <PageHeader
        eyebrow="Classroom"
        title="Resource Bank"
        subtitle="Share links, documents, and videos with your classes in one central library."
      />

      {errorMsg && (
        <Alert
          tone="danger"
          icon={<AlertCircle size={16} />}
          className="screen-alert"
        >
          <div className="calendar-alert">
            <span>{errorMsg}</span>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<RefreshCw size={14} />}
              onClick={() => fetchResources(1, false)}
            >
              Try again
            </Button>
          </div>
        </Alert>
      )}

      <div className="workspace-grid">
        <Card className="panel-card">
          <div className="panel-card__head">
            <h2>
              <span className="panel-heading-inline">
                <BookOpen size={17} />
                Share a resource
              </span>
            </h2>
            <p>Publish a resource so students can find it in their library.</p>
          </div>

          {successMsg && (
            <Alert tone="success" icon={<CheckCircle2 size={16} />}>
              {successMsg}
            </Alert>
          )}

          <form className="form-stack" onSubmit={handleShare}>
            <Field label="Resource title" htmlFor="resource-title">
              <Input
                id="resource-title"
                type="text"
                placeholder="e.g. Physics Midterm Cheatsheet"
                value={form.title}
                onChange={(event) => updateField('title', event.target.value)}
                required
              />
            </Field>

            <Field label="Target class group" htmlFor="resource-group">
              <Select
                id="resource-group"
                value={form.classGroup}
                onChange={(event) => updateField('classGroup', event.target.value)}
              >
                {classGroups.map((group) => (
                  <option key={group} value={group}>
                    {group === 'General' ? 'General Broadcast' : group}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Document URL"
              htmlFor="resource-url"
              hint="Paste a web link, PDF drop, or video URL."
            >
              <Input
                id="resource-url"
                type="url"
                icon={<LinkIcon size={15} />}
                placeholder="https://..."
                value={form.url}
                onChange={(event) => updateField('url', event.target.value)}
                required
              />
            </Field>

            <Field label="Context / description" htmlFor="resource-description">
              <Textarea
                id="resource-description"
                rows={3}
                placeholder="Briefly describe what this resource contains..."
                value={form.description}
                onChange={(event) => updateField('description', event.target.value)}
                required
              />
            </Field>

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={isSaving}
              iconLeft={!isSaving ? <Plus size={16} /> : null}
            >
              {isSaving ? 'Posting resource...' : 'Post resource to hub'}
            </Button>
          </form>
        </Card>

        <section className="workspace-col" aria-labelledby="resource-vault-title">
          <div className="ui-section-head">
            <h2 className="ui-section-title" id="resource-vault-title">
              Resource vault
            </h2>
            <Badge tone="neutral">
              {total} {total === 1 ? 'resource' : 'resources'}
            </Badge>
          </div>

          {isLoading ? (
            <div className="resource-list" aria-hidden="true">
              {[0, 1].map((item) => (
                <Card className="resource-row" key={item}>
                  <div className="resource-row__main">
                    <Skeleton width={36} height={36} radius="8px" />
                    <div className="resource-row__body">
                      <Skeleton width="50%" height={15} />
                      <Skeleton width="80%" height={12} />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : resources.length === 0 ? (
            <EmptyState
              media={
                <span className="empty-state-icon">
                  <UploadCloud size={22} />
                </span>
              }
              title="No resources uploaded yet"
              description="Share your first resource using the form. Students will see it in their Resource Library."
            />
          ) : (
            <>
              <Motion.div
                className="resource-list"
                variants={staggerContainer}
                initial="hidden"
                animate="show"
              >
                {resources.map((resource) => (
                  <Card
                    key={resource._id}
                    className="resource-row"
                    variants={staggerItem}
                  >
                    <div className="resource-row__main">
                      <span className="resource-row__icon">
                        <FileText size={18} />
                      </span>
                      <div className="resource-row__body">
                        <h3>{resource.title}</h3>
                        {resource.description && <p>{resource.description}</p>}
                        <div className="resource-row__meta">
                          <Badge tone="neutral">
                            {resource.classGroup === 'General' ? 'General Broadcast' : resource.classGroup}
                          </Badge>
                          {resource.uploadedBy && <span>Uploaded by {resource.uploadedBy}</span>}
                          {formatDate(resource.createdAt) && <span>· {formatDate(resource.createdAt)}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="resource-row__actions">
                      <a
                        className="ui-btn ui-btn--secondary ui-btn--sm"
                        href={resource.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open link
                        <ExternalLink size={14} />
                      </a>
                      {ownsResource(resource) && (
                        <IconButton
                          label={`Delete ${resource.title}`}
                          className="icon-btn--danger"
                          disabled={deletingId === resource._id}
                          onClick={() => handleDelete(resource)}
                        >
                          {deletingId === resource._id ? (
                            <span className="ui-spinner" aria-hidden="true" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </IconButton>
                      )}
                    </div>
                  </Card>
                ))}
              </Motion.div>
              {hasMore && (
                <div className="load-more-row">
                  <Button
                    variant="secondary"
                    loading={isLoadingMore}
                    onClick={() => fetchResources(page + 1, true)}
                  >
                    {isLoadingMore ? 'Loading...' : `Load more resources (${total - resources.length} left)`}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </Motion.div>
  );
};

export default ResourceRoom;
