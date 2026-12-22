import { memo, useState, type FormEvent } from 'react';
import {
  Check,
  ClipboardCopy,
  Lock,
  Pencil,
  Plus,
  RotateCw,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, Language, Task } from '../types';
import { t } from '../i18n/translations';
import { NumberInput } from './NumberInput';
import { CustomSelect } from './CustomSelect';

interface TodoListProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  categories: Category[];
  activeTaskId: string | null;
  isTaskLocked: boolean;
  language: Language;
  onAddTask: (title: string, categoryId: string, estimatedPomodoros: number) => void;
  onToggleTask: (id: string) => void;
  onSelectActive: (id: string | null) => void;
  onUpdateTask: (id: string, title: string, categoryId: string, estimatedPomodoros: number) => void;
  onDeleteTask: (id: string) => void;
  onNewDay: () => void;
  onCopySummary: () => void;
  onAddCategory: (name: string) => boolean;
  onDeleteCategory: (id: string) => void;
}

type DrawerPanel = 'none' | 'search' | 'filter' | 'categories';

export const TodoList = memo(function TodoList({
  isOpen,
  onClose,
  tasks,
  categories,
  activeTaskId,
  isTaskLocked,
  language,
  onAddTask,
  onToggleTask,
  onSelectActive,
  onUpdateTask,
  onDeleteTask,
  onNewDay,
  onCopySummary,
  onAddCategory,
  onDeleteCategory,
}: TodoListProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [openPanel, setOpenPanel] = useState<DrawerPanel>('none');
  const [newCatName, setNewCatName] = useState('');
  const [catError, setCatError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  function togglePanel(panel: Exclude<DrawerPanel, 'none'>) {
    setCatError(null);
    setOpenPanel((prev) => {
      const next = prev === panel ? 'none' : panel;
      if (prev === 'search' && next !== 'search') {
        setSearchQuery('');
      }
      return next;
    });
  }

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [estimated, setEstimated] = useState(1);
  const [filterCat, setFilterCat] = useState<string>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCat, setEditCat] = useState('');
  const [editEst, setEditEst] = useState(1);

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const q = searchQuery.trim().toLowerCase();
  const filteredTasks = tasks.filter((task) => {
    const matchesCat = filterCat === 'all' || task.categoryId === filterCat;
    const matchesQuery = !q || task.title.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const doneCount = tasks.filter((task) => task.completed).length;
  const progressPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const safeEst = Math.max(1, Math.min(12, Math.round(estimated) || 1));
    const safeCat = categories.some((c) => c.id === categoryId)
      ? categoryId
      : (categories[0]?.id ?? '');
    onAddTask(trimmed, safeCat, safeEst);
    setTitle('');
    setEstimated(1);
    setAddOpen(false);
  }

  function startEdit(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditCat(task.categoryId);
    setEditEst(task.estimatedPomodoros);
  }

  function commitEdit(id: string) {
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    const safeEst = Math.max(1, Math.min(12, Math.round(editEst) || 1));
    onUpdateTask(id, trimmed, editCat, safeEst);
    setEditingId(null);
  }

  function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const created = onAddCategory(trimmed);
    if (!created) {
      setCatError(t(language, 'categoryExists'));
      return;
    }
    setNewCatName('');
    setCatError(null);
  }

  return (
    <>
      {isOpen && <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />}

      <aside
        id="tasks-drawer"
        className={`tasks-drawer ${isOpen ? 'open' : ''}`}
        aria-label={t(language, 'todoTitle')}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="drawer-header">
          <div className="drawer-header-left">
            <h2 className="card-title">{t(language, 'tasksShort')}</h2>
            <div className="drawer-progress-track">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="card-meta mono">
              {doneCount}/{tasks.length}
            </span>
          </div>

          <div className="drawer-tools">
            <button
              type="button"
              className={`task-icon-btn ${openPanel === 'search' || q ? 'is-active' : ''}`}
              onClick={() => togglePanel('search')}
              aria-label={t(language, 'searchTasks')}
              title={t(language, 'searchTasks')}
            >
              <Search size={15} />
            </button>

            <button
              type="button"
              className={`task-icon-btn ${openPanel === 'filter' || filterCat !== 'all' ? 'is-active' : ''}`}
              onClick={() => togglePanel('filter')}
              aria-label={t(language, 'filterByTag')}
              title={t(language, 'filterByTag')}
            >
              <SlidersHorizontal size={15} />
            </button>

            <button
              type="button"
              className={`task-icon-btn ${openPanel === 'categories' ? 'is-active' : ''}`}
              onClick={() => togglePanel('categories')}
              aria-label={t(language, 'tags')}
              title={t(language, 'tags')}
            >
              <Tag size={15} />
            </button>

            <button
              type="button"
              className="task-icon-btn"
              onClick={onClose}
              aria-label={t(language, 'close')}
              title={t(language, 'close')}
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {openPanel === 'search' && (
          <div className="drawer-search-row">
            <input
              type="text"
              className="input drawer-search-input"
              placeholder={t(language, 'searchTaskPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
          </div>
        )}

        {openPanel === 'filter' && (
          <div className="filter-pills" role="group" aria-label={t(language, 'filterByTag')}>
            <button
              type="button"
              className={`filter-pill ${filterCat === 'all' ? 'active' : ''}`}
              onClick={() => setFilterCat('all')}
            >
              {t(language, 'filterAll')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`filter-pill ${filterCat === cat.id ? 'active' : ''}`}
                onClick={() => setFilterCat(cat.id)}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {openPanel === 'categories' ? (
          <div className="drawer-task-list">
            <div className="drawer-cats-box">
              <form className="drawer-cats-form" onSubmit={handleCreateCategory}>
                <input
                  type="text"
                  className="input drawer-search-input"
                  placeholder={t(language, 'newCategoryPlaceholder')}
                  value={newCatName}
                  onChange={(e) => {
                    setNewCatName(e.target.value);
                    if (catError) setCatError(null);
                  }}
                  maxLength={28}
                  autoFocus
                />
                <button type="submit" className="btn-small">
                  <Plus size={14} />
                  <span>{t(language, 'addCategory')}</span>
                </button>
              </form>
              {catError && <div className="drawer-cat-error">{catError}</div>}
            </div>

            <div className="cat-list">
              {categories.length === 0 ? (
                <div className="empty-state">{t(language, 'noTagsYet')}</div>
              ) : (
                categories.map((cat) => {
                  const assignedCount = tasks.filter((task) => task.categoryId === cat.id).length;
                  const hasAssignedTasks = assignedCount > 0;
                  return (
                    <div key={cat.id} className="cat-row">
                      <span className="cat-row-name">
                        <span>{cat.name}</span>
                        {hasAssignedTasks && (
                          <span className="cat-badge mono">{assignedCount}</span>
                        )}
                      </span>
                      <button
                        type="button"
                        className="task-icon-btn"
                        disabled={hasAssignedTasks}
                        onClick={() => {
                          if (hasAssignedTasks) return;
                          onDeleteCategory(cat.id);
                          if (filterCat === cat.id) setFilterCat('all');
                        }}
                        aria-label={
                          hasAssignedTasks
                            ? t(language, 'hasAssignedTasks')
                            : `${t(language, 'deleteTag')} ${cat.name}`
                        }
                        title={
                          hasAssignedTasks
                            ? t(language, 'cannotDeleteTagWithTasks')
                            : t(language, 'deleteTag')
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <>
            {!addOpen ? (
              <button type="button" className="drawer-add-trigger" onClick={() => setAddOpen(true)}>
                <Plus size={15} />
                <span>{t(language, 'todoPlaceholder')}</span>
              </button>
            ) : (
              <form className="task-form drawer-add-form" onSubmit={handleSubmit}>
                <div className="drawer-add-top">
                  <input
                    type="text"
                    className="input"
                    placeholder={t(language, 'todoPlaceholder')}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="task-icon-btn"
                    onClick={() => {
                      setAddOpen(false);
                      setTitle('');
                    }}
                    aria-label={t(language, 'cancelEdit')}
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="task-form-row">
                  <CustomSelect
                    value={categories.some((c) => c.id === categoryId) ? categoryId : ''}
                    placeholder={t(language, 'noTag')}
                    ariaLabel={t(language, 'tagLabel')}
                    options={[
                      { value: '', label: t(language, 'noTag') },
                      ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
                    ]}
                    onChange={setCategoryId}
                  />
                  <div className="est-input-wrap" title={t(language, 'estPomodorosShort')}>
                    <NumberInput
                      min={1}
                      max={12}
                      value={estimated}
                      onChange={setEstimated}
                      ariaLabel={t(language, 'estPomodorosShort')}
                    />
                  </div>
                  <button type="submit" className="btn-small">
                    <Plus size={14} />
                    <span>{t(language, 'addTask')}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="drawer-task-list">
              {filteredTasks.length === 0 ? (
                <div className="empty-state">
                  {tasks.length === 0
                    ? t(language, 'emptyTasks')
                    : t(language, 'emptyFilteredTasks')}
                </div>
              ) : (
                filteredTasks.map((task) => {
                  const isActive = task.id === activeTaskId;
                  const isEditing = editingId === task.id;

                  if (isEditing) {
                    return (
                      <div key={task.id} className="task-form">
                        <input
                          type="text"
                          className="input"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          maxLength={120}
                          autoFocus
                        />
                        <div className="task-form-row">
                          <CustomSelect
                            value={categories.some((c) => c.id === editCat) ? editCat : ''}
                            placeholder={t(language, 'noTag')}
                            ariaLabel={t(language, 'tagLabel')}
                            options={[
                              { value: '', label: t(language, 'noTag') },
                              ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
                            ]}
                            onChange={setEditCat}
                          />
                          <NumberInput
                            className="input mono est-edit-input"
                            min={1}
                            max={12}
                            value={editEst}
                            onChange={setEditEst}
                            ariaLabel={t(language, 'estPomodorosShort')}
                          />
                          <div className="task-edit-actions">
                            <button
                              type="button"
                              className="btn-small"
                              onClick={() => commitEdit(task.id)}
                              aria-label={t(language, 'saveEdit')}
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn-small outline"
                              onClick={() => setEditingId(null)}
                              aria-label={t(language, 'cancelEdit')}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={task.id}
                      className={`task-item drawer-task-item ${isActive ? 'active' : ''} ${task.completed ? 'completed' : ''}`}
                    >
                      <button
                        type="button"
                        className={`task-check round ${task.completed ? 'checked' : ''}`}
                        disabled={isTaskLocked && isActive}
                        onClick={() => onToggleTask(task.id)}
                        title={
                          isTaskLocked && isActive
                            ? t(language, 'cannotCompleteActiveLocked')
                            : undefined
                        }
                        aria-label={t(language, task.completed ? 'markIncomplete' : 'markComplete')}
                      >
                        {task.completed && <Check size={12} strokeWidth={3} />}
                      </button>

                      <button
                        type="button"
                        className="task-body"
                        disabled={isTaskLocked && !isActive}
                        onClick={() => onSelectActive(isActive ? null : task.id)}
                        title={
                          isTaskLocked
                            ? t(language, 'taskLockedTooltip')
                            : t(language, 'selectActive')
                        }
                      >
                        <span className="task-title task-title-row">
                          {isActive && isTaskLocked && (
                            <Lock size={12} className="task-lock-icon" />
                          )}
                          <span>{task.title}</span>
                        </span>
                        {catMap.has(task.categoryId) && (
                          <span className="task-sub">
                            <span className="cat-badge">{catMap.get(task.categoryId)}</span>
                          </span>
                        )}
                      </button>

                      <span className="pom-badge mono">
                        {task.completedPomodoros}/{task.estimatedPomodoros}
                      </span>

                      <div className="task-actions drawer-task-actions">
                        <button
                          type="button"
                          className="task-icon-btn"
                          onClick={() => startEdit(task)}
                          title={t(language, 'editTask')}
                          aria-label={t(language, 'editTask')}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="task-icon-btn"
                          disabled={isTaskLocked && isActive}
                          onClick={() => onDeleteTask(task.id)}
                          title={
                            isTaskLocked && isActive
                              ? t(language, 'cannotDeleteActiveLocked')
                              : t(language, 'deleteTask')
                          }
                          aria-label={t(language, 'deleteTask')}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="todo-footer">
              <button
                type="button"
                className="btn-small outline"
                onClick={() => {
                  if (doneCount === 0 || isTaskLocked) return;
                  if (window.confirm(t(language, 'newDayConfirm'))) {
                    onNewDay();
                  }
                }}
                disabled={doneCount === 0 || isTaskLocked}
                title={isTaskLocked ? t(language, 'newDayBlocked') : undefined}
              >
                <RotateCw size={14} />
                <span>{t(language, 'newDay')}</span>
              </button>

              <button type="button" className="btn-small outline" onClick={onCopySummary}>
                <ClipboardCopy size={14} />
                <span>{t(language, 'copySummary')}</span>
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
});
