import { useState, type FormEvent } from 'react';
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

export function TodoList({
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
    const safeCat = categories.some((c) => c.id === categoryId) ? categoryId : categories[0]?.id ?? '';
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
              aria-label={language === 'es' ? 'Buscar tareas' : 'Search tasks'}
              title={language === 'es' ? 'Buscar tareas' : 'Search tasks'}
            >
              <Search size={15} />
            </button>

            <button
              type="button"
              className={`task-icon-btn ${openPanel === 'filter' || filterCat !== 'all' ? 'is-active' : ''}`}
              onClick={() => togglePanel('filter')}
              aria-label={language === 'es' ? 'Filtrar por etiqueta' : 'Filter by tag'}
              title={language === 'es' ? 'Filtrar por etiqueta' : 'Filter by tag'}
            >
              <SlidersHorizontal size={15} />
            </button>

            <button
              type="button"
              className={`task-icon-btn ${openPanel === 'categories' ? 'is-active' : ''}`}
              onClick={() => togglePanel('categories')}
              aria-label={language === 'es' ? 'Etiquetas' : 'Tags'}
              title={language === 'es' ? 'Etiquetas' : 'Tags'}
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
              placeholder={language === 'es' ? 'Buscar tarea...' : 'Search task...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
          </div>
        )}

        {openPanel === 'filter' && (
          <div className="filter-pills" role="group" aria-label="Filter by tag">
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
                <div className="empty-state">
                  {language === 'es' ? 'Aún no has creado etiquetas.' : 'No tags created yet.'}
                </div>
              ) : (
                categories.map((cat) => {
                  const assignedCount = tasks.filter((task) => task.categoryId === cat.id).length;
                  const hasAssignedTasks = assignedCount > 0;
                  return (
                    <div key={cat.id} className="cat-row">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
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
                            ? language === 'es'
                              ? 'Tiene tareas asignadas'
                              : 'Has assigned tasks'
                            : `Delete ${cat.name}`
                        }
                        title={
                          hasAssignedTasks
                            ? language === 'es'
                              ? 'No puedes eliminar una etiqueta con tareas asignadas'
                              : 'Cannot delete a tag with assigned tasks'
                            : t(language, 'deleteTask')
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
              <button
                type="button"
                className="drawer-add-trigger"
                onClick={() => setAddOpen(true)}
              >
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
                    placeholder={language === 'es' ? 'Sin etiqueta' : 'No tag'}
                    ariaLabel={language === 'es' ? 'Etiqueta' : 'Tag'}
                    options={[
                      { value: '', label: language === 'es' ? 'Sin etiqueta' : 'No tag' },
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
              {tasks.length === 0 ? t(language, 'emptyTasks') : t(language, 'emptyFilteredTasks')}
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
                        placeholder={language === 'es' ? 'Sin etiqueta' : 'No tag'}
                        ariaLabel={language === 'es' ? 'Etiqueta' : 'Tag'}
                        options={[
                          { value: '', label: language === 'es' ? 'Sin etiqueta' : 'No tag' },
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
                      <div style={{ display: 'flex', gap: 6 }}>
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
                        ? language === 'es'
                          ? 'No puedes completar la tarea activa mientras el temporizador está en curso'
                          : 'Cannot complete the active task while the timer is in progress'
                        : undefined
                    }
                    aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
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
                        ? language === 'es'
                          ? 'Tarea bloqueada mientras el temporizador está en curso'
                          : 'Task locked while timer is in progress'
                        : t(language, 'selectActive')
                    }
                  >
                    <span className="task-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {isActive && isTaskLocked && <Lock size={12} style={{ opacity: 0.65, flexShrink: 0 }} />}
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
                          ? language === 'es'
                            ? 'No puedes eliminar la tarea activa en curso'
                            : 'Cannot delete the active task in progress'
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
                title={
                  isTaskLocked
                    ? language === 'es'
                      ? 'Termina o reinicia el bloque antes de iniciar un nuevo día'
                      : 'Finish or reset the current block before starting a new day'
                    : undefined
                }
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
}
