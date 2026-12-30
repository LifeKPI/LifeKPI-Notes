import { formatNotesCount, useLanguage } from '../i18n';
'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { NotesProvider } from '../contexts/NotesContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, Star, Archive, ArchiveRestore, Trash2, FolderOpen, BookOpen, Briefcase, Lightbulb, User, RotateCcw, Calendar, Home, Target, FileText, Music, Camera, Coffee, Gamepad2, Send, ShoppingCart, Percent, Edit, ChevronDown, ChevronRight, X, GripVertical, LayoutGrid, LayoutList, ChevronUp } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '../vendor/dnd.js';
import CreateCategoryModal from '../components/notes/CreateCategoryModal';
import EditCategoryModal from '../components/notes/EditCategoryModal';
import { useNotes } from '../contexts/NotesContext';
import { useAuth } from '../contexts/AuthContext';
import { useToasts } from '../contexts/ToastContext';
import { useMiniChat } from '../contexts/MiniChatContext';
import { useNotificationsSidebar } from '../contexts/NotificationsSidebarContext';
import { usePrivacy } from '../contexts/PrivacyContext';
import { useDevice } from '../contexts/DeviceContext';
import { useHeaderButtons } from '../contexts/HeaderButtonsContext';
import { ResponsiveWrapper, PageHeader } from '../components/ui/ResponsiveWrapper';
import { cn } from '../utils/cn';
import { ConfirmationModal } from '../components/ui/ConfirmationModal';
import NoteList from '../components/notes/NoteList';
import NotesLimitSelect from '../components/notes/NotesLimitSelect';
import NoteEditor from '../components/notes/NoteEditor';
import NoteSizeIndicator from '../components/notes/NoteSizeIndicator';
import MDEditor from "../vendor/md-editor.js";
import '../vendor/markdown-editor.css';
import '../vendor/markdown-preview.css';
import type { Note, Category } from '../types/notes';
import { calculateNoteSizeInBytes } from '../utils/noteSizeUtils';
import { isTitleEmpty } from '../utils/noteTitleUtils';
import '../styles/md-editor.css';

function Notes() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const location = { pathname: window.location.pathname, state: window.history.state?.usr };
  const navigate = () => window.history.replaceState({}, "", `${import.meta.env.BASE_URL}${language === 'en' ? '?lang=en' : ''}`);
  const {
    notes,
    categories,
    loading,
    error,
    addNote,
    updateNote,
    deleteNote,
    restoreNote,
    permanentlyDeleteNote,
    archiveNote,
    unarchiveNote,
    togglePin,
    duplicateNote,
    getNonDeletedNotes,
    getDeletedNotes,
    getArchivedNotes,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
  } = useNotes();

  const { addToast } = useToasts();
  const { isOpen: isMiniChatOpen, isMinimized: isMiniChatMinimized } = useMiniChat();
  const { isOpen: isNotificationsSidebarOpen } = useNotificationsSidebar();
  const { maskText, maskNoteContent, settings } = usePrivacy();
  const { registerButtons, clearButtons } = useHeaderButtons();
  const { deviceType } = useDevice();
  const isMobile = deviceType === 'mobile';

  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Все категории');
  const [isEditing, setIsEditing] = useState(false);
  const [hasProcessedNoteFromState, setHasProcessedNoteFromState] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [showEditCategoryModal, setShowEditCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [showFloatingButtons, setShowFloatingButtons] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null); // Заметка для редактирования
  const [categoriesExpanded, setCategoriesExpanded] = useState(() => {
    try {
      const saved = localStorage.getItem('notesCategoriesExpanded');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });
  const [trashFiltersExpanded, setTrashFiltersExpanded] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(() => {
    try {
      const saved = localStorage.getItem('notesSearchExpanded');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    try {
      const saved = localStorage.getItem('notesViewMode');
      return (saved === 'grid' || saved === 'list') ? saved : 'grid';
    } catch {
      return 'grid';
    }
  });

  // Сохраняем выбранный вид в localStorage
  useEffect(() => {
    try {
      localStorage.setItem('notesViewMode', viewMode);
    } catch (error) {
      console.error('Error saving view mode:', error);
    }
  }, [viewMode]);

  const [notesLimit, setNotesLimit] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('notesLimit');
      const limit = saved ? parseInt(saved, 10) : 50;
      return [5, 10, 50, 100].includes(limit) ? limit : 50;
    } catch {
      return 50;
    }
  });

  // Сохраняем состояние блоков в localStorage
  useEffect(() => {
    try {
      localStorage.setItem('notesCategoriesExpanded', JSON.stringify(categoriesExpanded));
    } catch (error) {
      console.error('Error saving categories expanded state:', error);
    }
  }, [categoriesExpanded]);


  useEffect(() => {
    try {
      localStorage.setItem('notesSearchExpanded', JSON.stringify(searchExpanded));
    } catch (error) {
      console.error('Error saving search expanded state:', error);
    }
  }, [searchExpanded]);

  // Сохраняем выбранный лимит в localStorage
  useEffect(() => {
    try {
      localStorage.setItem('notesLimit', notesLimit.toString());
    } catch (error) {
      console.error('Error saving notes limit:', error);
    }
  }, [notesLimit]);
  const [showDeleteAllConfirmation, setShowDeleteAllConfirmation] = useState(false);
  const [showDeleteNoteConfirmation, setShowDeleteNoteConfirmation] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<string | null>(null);

  // Флаг, чтобы не перезаписывать сохранённую категорию на первом рендере
  const hasRestoredCategoryRef = useRef(false);
  // Запоминаем, что текущая смена категории инициирована пользователем (клик/выбор)
  const userSelectingCategoryRef = useRef<string | null>(null);

  // Persist selected category in localStorage
  const SELECTED_CATEGORY_STORAGE_KEY = 'notes.selectedCategory';

  const restoreSavedCategory = useCallback(() => {
    try {
      const saved = localStorage.getItem(SELECTED_CATEGORY_STORAGE_KEY);
      console.log('[Notes] restoreSavedCategory -> localStorage', SELECTED_CATEGORY_STORAGE_KEY, '=>', saved);
      return saved && saved.length > 0 ? saved : 'Все категории';
    } catch {
      return 'Все категории';
    }
  }, []);

  const persistCategory = useCallback((category: string) => {
    try {
      if (category && category.length > 0) {
        console.log('[Notes] persistCategory -> setItem', SELECTED_CATEGORY_STORAGE_KEY, '=>', category);
        localStorage.setItem(SELECTED_CATEGORY_STORAGE_KEY, category);
        const url = new URL(window.location.href);
        url.searchParams.set('category', category);
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      } else {
        console.log('[Notes] persistCategory -> removeItem', SELECTED_CATEGORY_STORAGE_KEY);
        localStorage.removeItem(SELECTED_CATEGORY_STORAGE_KEY);
        const url = new URL(window.location.href);
        url.searchParams.delete('category');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch { }
  }, []);

  const handleTrashToggle = useCallback(() => {
    const newShowTrash = !showTrash;
    console.log('[Notes] toggle Trash ->', newShowTrash);
    setShowTrash(newShowTrash);
    setSelectedNote(null);
    setIsEditing(false);
    if (newShowTrash) {
      setSelectedCategory('Все категории');
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('category');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      } catch { }
    } else {
      const restored = restoreSavedCategory();
      setSelectedCategory(restored);
      persistCategory(restored);
    }
  }, [showTrash, restoreSavedCategory, persistCategory]);

  // Load saved category on mount (URL has priority, then localStorage).
  // Delay until categories are available to avoid overwriting with default.
  useEffect(() => {
    if (!categories) {
      console.log('[Notes] mount restore skipped: categories not ready yet');
      return;
    }
    try {
      const url = new URL(window.location.href);
      const fromUrl = url.searchParams.get('category');
      const candidate = fromUrl && fromUrl.length > 0 ? fromUrl : localStorage.getItem(SELECTED_CATEGORY_STORAGE_KEY);
      console.log('[Notes] mount restore -> fromUrl:', fromUrl, 'fromLS:', localStorage.getItem(SELECTED_CATEGORY_STORAGE_KEY), 'candidate:', candidate);
      if (candidate && typeof candidate === 'string') {
        setSelectedCategory(candidate);
        console.log('[Notes] mount restore -> setSelectedCategory', candidate);
      }
      hasRestoredCategoryRef.current = true;
    } catch { }
    // run once when categories first appear
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!categories]);

  // Save category on change, but only in the regular notes view (not Trash or special categories)
  useEffect(() => {
    if (showTrash || isSpecialCategory(selectedCategory)) return;
    if (!hasRestoredCategoryRef.current) {
      console.log('[Notes] skip persist on first render, waiting restore');
      return;
    }
    const saved = (() => {
      try { return localStorage.getItem(SELECTED_CATEGORY_STORAGE_KEY) || ''; } catch { return ''; }
    })();
    const userWantsAll = userSelectingCategoryRef.current === 'Все категории';
    if (!userWantsAll && selectedCategory === 'Все категории' && saved && saved !== 'Все категории') {
      console.log('[Notes] prevent overwrite: selected became "Все категории" but saved is', saved);
      setSelectedCategory(saved);
      return;
    }
    console.log('[Notes] selectedCategory changed ->', selectedCategory, '| persist');
    persistCategory(selectedCategory);
    userSelectingCategoryRef.current = null;
  }, [selectedCategory, showTrash, persistCategory]);

  // Watchdog: если внезапно сбросилось на "Все категории", восстановим из LS/URL
  useEffect(() => {
    if (showTrash || isSpecialCategory(selectedCategory)) return;
    try {
      const url = new URL(window.location.href);
      const fromUrl = url.searchParams.get('category');
      const fromLS = localStorage.getItem(SELECTED_CATEGORY_STORAGE_KEY) || '';
      const preferred = fromUrl && fromUrl.length > 0 ? fromUrl : fromLS;
      const userWantsAll = userSelectingCategoryRef.current === 'Все категории';
      if (!userWantsAll && selectedCategory === 'Все категории' && preferred && preferred !== 'Все категории') {
        console.log('[Notes] watchdog -> restoring category to', preferred);
        setSelectedCategory(preferred);
        hasRestoredCategoryRef.current = true;
      }
    } catch { }
  }, [selectedCategory, showTrash]);

  // Combine default categories with user-created categories
  // "Избранное" и "Архив" - специальные категории, не сохраняются как обычные
  const defaultCategories = ['Все категории', 'Избранное', 'Архив', 'Общее', 'Планирование', 'Идеи', 'Работа', 'Личное'];

  // Глобальный порядок категорий (включая дефолтные и пользовательские) сохраняем в localStorage
  const GLOBAL_ORDER_STORAGE_KEY = (() => {
    try {
      return user?.id ? `notes.categoryGlobalOrder_${user.id}` : 'notes.categoryGlobalOrder_anon';
    } catch {
      return 'notes.categoryGlobalOrder_anon';
    }
  })();

  // Строим токены для категорий: 'default:Имя' или 'user:<id>'
  const buildCategoryTokens = (): string[] => {
    const defaultTokens = defaultCategories.map((name) => `default:${name}`);
    const userTokens = (categories || []).map((cat) => `user:${cat.id}`);

    // Загружаем сохранённый порядок
    let saved: string[] = [];
    try {
      const raw = localStorage.getItem(GLOBAL_ORDER_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch { }

    // Валидируем сохранённые токены — оставляем только существующие сейчас
    const validSet = new Set([...defaultTokens, ...userTokens]);
    const filteredSaved = saved.filter((t) => validSet.has(t));

    // Добавляем отсутствующие токены в конец, чтобы не потерять новые категории/дефолтные
    const missing = [...validSet].filter((t) => !filteredSaved.includes(t));
    return [...filteredSaved, ...missing];
  };

  const categoryTokens = buildCategoryTokens();

  const tokenToName: Record<string, string> = {};
  categoryTokens.forEach((token) => {
    if (token.startsWith('default:')) {
      tokenToName[token] = token.replace('default:', '');
    } else if (token.startsWith('user:')) {
      const id = token.slice('user:'.length);
      const found = categories?.find((c) => c.id === id);
      if (found) tokenToName[token] = found.name;
    }
  });

  // Итоговый список имён в текущем порядке
  const allCategories = categoryTokens
    .map((t) => tokenToName[t])
    .filter((name): name is string => Boolean(name));

  // Функция для проверки, является ли категория пользовательской
  const isUserCategory = (categoryName: string) => {
    return !defaultCategories.includes(categoryName);
  };

  // Проверка, является ли категория специальной (Избранное, Архив)
  const isSpecialCategory = (categoryName: string) => {
    return categoryName === 'Избранное' || categoryName === 'Архив';
  };

  // Функция для синхронизации состояния чекбоксов с markdown содержимым
  // и приведения ссылок к открытию в новой вкладке
  const enableAndSyncCheckboxes = () => {
    if (!selectedNote) return;

    const noteContainers = document.querySelectorAll('.wmde-markdown, .wmde-markdown-var');

    noteContainers.forEach(container => {
      // Настраиваем все ссылки внутри markdown
      const anchors = Array.from(container.querySelectorAll('a')) as HTMLAnchorElement[];
      anchors.forEach((a) => {
        // Только для внешних/http ссылок оставляем href как есть
        // Всегда открываем в новой вкладке
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
        a.addEventListener('click', (e) => {
          e.stopPropagation();
        });
      });

      const checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]')) as HTMLInputElement[];

      // Получаем ожидаемые состояния из markdown
      const lines = selectedNote.content.split('\n');
      const expectedStates: boolean[] = [];

      lines.forEach(line => {
        const checkboxMatch = line.match(/^(\s*[-*+]\s*)\[([ xX])\](.*)$/);
        if (checkboxMatch) {
          const [, , currentState] = checkboxMatch;
          expectedStates.push(currentState.toLowerCase() === 'x');
        }
      });

      // Синхронизируем DOM с ожидаемыми состояниями
      checkboxes.forEach((checkbox, index) => {
        if (index < expectedStates.length) {
          checkbox.disabled = false;
          checkbox.checked = expectedStates[index];
          checkbox.style.pointerEvents = 'auto';
          checkbox.style.cursor = 'pointer';
          checkbox.style.opacity = '1';
        }
      });
    });
  };

  // Автоматическое открытие заметки при переходе из виджета
  useEffect(() => {
    if (!notes || loading) return;

    const noteIdFromState = (location.state as any)?.noteId;
    if (noteIdFromState && !selectedNote && !hasProcessedNoteFromState) {
      const noteToOpen = notes.find(note => note.id === noteIdFromState);
      if (noteToOpen && !noteToOpen.deleted && !noteToOpen.archived) {
        setSelectedNote(noteToOpen);
        setIsEditing(false); // Открываем в режиме предпросмотра (просмотра)
        setHasProcessedNoteFromState(true);
        // Очищаем state после использования
        window.history.replaceState({ ...window.history.state, usr: null }, document.title);
      } else {
        setHasProcessedNoteFromState(true);
      }
    }
  }, [notes, loading, location.state, selectedNote, hasProcessedNoteFromState]);

  // Сбрасываем флаг при изменении пути или очистке location.state
  useEffect(() => {
    const noteIdFromState = (location.state as any)?.noteId;
    if (!noteIdFromState) {
      setHasProcessedNoteFromState(false);
    }
  }, [location.pathname, location.state]);

  // Синхронизируем selectedNote с обновлениями из NotesContext
  useEffect(() => {
    if (selectedNote && notes) {
      const updatedNote = notes.find(note => note.id === selectedNote.id);
      if (updatedNote && (
        updatedNote.pinned !== selectedNote.pinned ||
        updatedNote.content !== selectedNote.content ||
        updatedNote.title !== selectedNote.title ||
        updatedNote.updatedAt !== selectedNote.updatedAt
      )) {

        setSelectedNote(updatedNote);

        // Принудительная синхронизация DOM чекбоксов после обновления
        if (updatedNote.content !== selectedNote.content) {
          setTimeout(() => {

            enableAndSyncCheckboxes();
          }, 100);
        }
      }
    }
  }, [notes, selectedNote]);

  // Track scroll position to show/hide floating buttons
  useEffect(() => {
    if (!selectedNote || isEditing) {
      setShowFloatingButtons(false);
      return;
    }

    const handleScroll = () => {
      // Находим весь заголовок с кнопками
      const headerSection = document.querySelector('[data-note-header]');
      if (headerSection) {
        const rect = headerSection.getBoundingClientRect();
        // Показываем плавающие кнопки, если заголовок полностью скрыт сверху
        const isHidden = rect.bottom <= 0;
        setShowFloatingButtons(isHidden);
      }
    };

    // Добавляем обработчики для разных типов прокрутки
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('scroll', handleScroll, { passive: true });

    // Проверяем сразу при загрузке
    setTimeout(handleScroll, 100);

    // Дополнительная проверка через больший интервал
    setTimeout(handleScroll, 500);

    // Альтернативный способ через Intersection Observer
    let observer: IntersectionObserver | null = null;

    setTimeout(() => {
      const headerSection = document.querySelector('[data-note-header]');
      if (headerSection && 'IntersectionObserver' in window) {
        observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const isVisible = entry.isIntersecting;
              setShowFloatingButtons(!isVisible);
            });
          },
          {
            threshold: 0,
            rootMargin: '0px 0px 0px 0px'
          }
        );

        observer.observe(headerSection);
      }
    }, 200);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('scroll', handleScroll);
      if (observer) {
        observer.disconnect();
      }
    };
  }, [selectedNote, isEditing]);

  // Добавляем обработчик кликов для чекбоксов в заметках
  useEffect(() => {
    if (!selectedNote || isEditing) return;

    let isUpdating = false; // Флаг для предотвращения множественных обновлений

    const handleCheckboxClick = (event: Event) => {
      const target = event.target as HTMLInputElement;
      if (target.tagName === 'INPUT' && target.type === 'checkbox') {
        // Проверяем, что чекбокс находится в области заметки
        const noteContainer = target.closest('.wmde-markdown, .wmde-markdown-var');
        if (!noteContainer) {
          return;
        }

        // Находим только чекбоксы в области заметок
        const noteCheckboxes = Array.from(noteContainer.querySelectorAll('input[type="checkbox"]')) as HTMLInputElement[];
        const checkboxIndex = noteCheckboxes.indexOf(target);

        if (checkboxIndex !== -1 && !isUpdating) {
          event.preventDefault();
          event.stopPropagation();

          isUpdating = true;

          // Сразу обновляем содержимое без задержек
          handleCheckboxToggle(checkboxIndex).finally(() => {
            // Снимаем блокировку после завершения
            setTimeout(() => {
              isUpdating = false;
            }, 50);
          });
        }
      }
    };

    // Функция для принудительного включения всех чекбоксов
    // Используем новую функцию синхронизации
    const enableAllCheckboxes = enableAndSyncCheckboxes;

    // MutationObserver для отслеживания изменений DOM
    let debounceTimer: NodeJS.Timeout;
    const observer = new MutationObserver(() => {
      // Не запускаем во время обновления
      if (isUpdating) return;

      // Дебаунсинг для предотвращения множественных вызовов
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        console.log('DOM changed, enabling checkboxes');
        enableAllCheckboxes();
      }, 100);
    });

    // Добавляем обработчик с задержкой, чтобы дать время MDEditor отрендериться
    const timeoutId = setTimeout(() => {
      enableAllCheckboxes();
      document.addEventListener('click', handleCheckboxClick, true);

      // Начинаем наблюдение за изменениями DOM только в области заметок
      const noteArea = document.querySelector('.wmde-markdown') || document.querySelector('.wmde-markdown-var');
      if (noteArea) {
        observer.observe(noteArea.parentElement || noteArea, {
          childList: true,
          subtree: true
        });
        console.log('Started observing DOM changes in note area');
      }

      // Одна дополнительная проверка через 500ms
      setTimeout(enableAllCheckboxes, 500);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      clearTimeout(debounceTimer);
      observer.disconnect();
      document.removeEventListener('click', handleCheckboxClick, true);
    };
  }, [selectedNote, isEditing]);

  // Update selectedCategory if it was renamed
  useEffect(() => {
    if (categories && selectedCategory !== 'Все категории' && !defaultCategories.includes(selectedCategory)) {
      const categoryExists = categories.find(cat => cat.name === selectedCategory);
      if (!categoryExists) {
        // If the selected category was deleted, go back to "Все категории"
        setSelectedCategory('Все категории');
        try {
          localStorage.setItem(SELECTED_CATEGORY_STORAGE_KEY, 'Все категории');
        } catch { }
      }
    }
  }, [categories, selectedCategory, defaultCategories]);

  // Обработка клавиши Escape для возврата к списку заметок
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedNote && !isEditing) {
        setSelectedNote(null);
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [selectedNote, isEditing]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-red-500 dark:text-red-400">
        {t("Ошибка при загрузке заметок")}
      </div>
    );
  }

  // Определяем, какие заметки показывать в зависимости от выбранной категории
  const getActiveNotes = () => {
    if (showTrash) return getDeletedNotes();
    if (selectedCategory === 'Архив') return getArchivedNotes();
    if (selectedCategory === 'Избранное') {
      const allNotes = getNonDeletedNotes();
      return allNotes.filter(note => note.pinned);
    }
    return getNonDeletedNotes();
  };

  const activeNotes = getActiveNotes();

  const filteredNotes = activeNotes.filter((note) => {
    // Для специальных категорий не фильтруем по category
    if (isSpecialCategory(selectedCategory)) {
      // "Избранное" и "Архив" уже отфильтрованы в getActiveNotes
    } else {
    const matchesCategory = selectedCategory === 'Все категории' || note.category === selectedCategory;
      if (!matchesCategory) return false;
    }
    const matchesSearch = !searchQuery ||
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  // Закрепленные заметки
  const isArchiveView = selectedCategory === 'Архив';
  const pinnedNotes = isArchiveView
    ? filteredNotes.filter(note => note.pinned && note.archived)
    : filteredNotes.filter(note => note.pinned && !note.archived);
  const regularNotesUnlimited = isArchiveView
    ? filteredNotes.filter(note => !note.pinned && note.archived)
    : filteredNotes.filter(note => !note.pinned && !note.archived);

  // Применяем лимит к заметкам
  const regularNotes = regularNotesUnlimited.slice(0, notesLimit);

  // Применяем лимит к filteredNotes для корзины
  const filteredNotesLimited = showTrash ? filteredNotes.slice(0, notesLimit) : filteredNotes;

  const handleSubmit = async (
    noteData: Omit<
      Note,
      'id' | 'createdAt' | 'updatedAt' | 'deleted' | 'deletedAt'
    >
  ) => {
    try {
      if (editingNote) {
        // Обновляем заметку, редактируемую из списка
        await updateNote(editingNote.id, noteData);
        setIsEditing(false);
        setEditingNote(null);
        // Остаемся в списке заметок
      } else if (selectedNote) {
        // Обновляем заметку, редактируемую из режима просмотра
        await updateNote(selectedNote.id, noteData);
        setIsEditing(false);
        // Остаемся в режиме просмотра обновленной заметки
      } else {
        // Создаем новую заметку
        await addNote(noteData);
        setIsEditing(false);
        setSelectedNote(null); // Возвращаемся к списку только для новых заметок
      }
    } catch (error) {
      console.error('Error saving note:', error);
      throw error;
    }
  };

  const handleDelete = (id: string) => {
    setNoteToDelete(id);
    setShowDeleteNoteConfirmation(true);
  };

  const confirmDeleteNote = async () => {
    if (!noteToDelete) return;

    try {
      if (showTrash) {
        // Определяем, останутся ли элементы в корзине после удаления
        const deletedBefore = getDeletedNotes();
        const willRemain = deletedBefore.filter(n => n.id !== noteToDelete).length > 0;

        // Тихо удаляем саму заметку
        await permanentlyDeleteNote(noteToDelete, { silent: true });

        // Показываем один тост: если это была последняя — общий текст
        if (willRemain) {
          addToast('success', t('Заметка удалена навсегда'));
        } else {
          addToast('success', t('Все заметки удалены навсегда'));
        }
      } else {
        await deleteNote(noteToDelete);
      }
      setSelectedNote(null);
      setEditingNote(null);
      setIsEditing(false);
      setShowDeleteNoteConfirmation(false);
      setNoteToDelete(null);
    } catch (error) {
      console.error('Error deleting note:', error);
    }
  };

  const handleRestore = async (id: string) => {
    try {
      await restoreNote(id);
      setSelectedNote(null);
    } catch (error) {
      console.error('Error restoring note:', error);
    }
  };

  const handlePermanentlyDelete = async (id: string) => {
    try {
      await permanentlyDeleteNote(id);
      setSelectedNote(null);
      setEditingNote(null);
      setIsEditing(false);
    } catch (error) {
      console.error('Error permanently deleting note:', error);
    }
  };

  const handleDeleteAll = () => {
    setShowDeleteAllConfirmation(true);
  };

  const confirmDeleteAll = async () => {
    try {
      const deletedNotes = getDeletedNotes();
      const promises = deletedNotes.map(note => permanentlyDeleteNote(note.id, { silent: true }));
      await Promise.all(promises);
      setSelectedNote(null);
      setEditingNote(null);
      setIsEditing(false);
      setShowDeleteAllConfirmation(false);
      addToast('success', t('Все заметки удалены навсегда'));
    } catch (error) {
      console.error('Error deleting all notes:', error);
      addToast('error', t('Ошибка при удалении заметок'));
    }
  };

  const handleToggleFavorite = async (noteId: string) => {
    try {
      await togglePin(noteId)
      // selectedNote обновится автоматически через useEffect синхронизации
    } catch (error) {
      console.error("Failed to toggle favorite:", error)
    }
  }

  const handleEditNote = (note: Note) => {
    console.log('[Notes] editNote ->', note.id);
    setEditingNote(note)
    setIsEditing(true)
  }

  const handleBackToNotes = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    console.log('[Notes] handleBackToNotes called');
    // Используем navigate для обновления URL и очистки state
    navigate('/notes', { replace: true });
    setSelectedNote(null);
    setIsEditing(false);
    setEditingNote(null);
    setHasProcessedNoteFromState(false);
  }

  const handleArchiveNote = async (id: string) => {
    try {
      await archiveNote(id);
      setSelectedNote(null);
      setEditingNote(null);
      setIsEditing(false);
    } catch (error) {
      console.error('Error archiving note:', error);
    }
  }

  const handleUnarchiveNote = async (id: string) => {
    try {
      await unarchiveNote(id);
      setSelectedNote(null);
    } catch (error) {
      console.error('Error unarchiving note:', error);
    }
  }

  const handleDuplicateNote = async (id: string) => {
    try {
      await duplicateNote(id);
    } catch (error) {
      console.error('Error duplicating note:', error);
    }
  }

  // Регистрируем кнопки в header
  useEffect(() => {
    const buttons = [];

    // Кнопка переключения поиска (только для десктопа)
    if (!isMobile) {
      buttons.push({
        id: 'search-toggle-button',
        component: (
          <button
            key="search-toggle-button"
            onClick={() => setSearchExpanded(!searchExpanded)}
            className={`px-3 py-2 rounded-lg transition-colors flex items-center space-x-2 ${searchExpanded
              ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            title={searchExpanded ? t("Скрыть поиск") : t("Показать поиск")}
          >
            <Search className="w-4 h-4" />
          </button>
        ),
      });

      // Кнопка переключения категорий (только для десктопа)
      if (!showTrash) {
        buttons.push({
          id: 'categories-toggle-button',
          component: (
            <button
              key="categories-toggle-button"
              onClick={() => setCategoriesExpanded(!categoriesExpanded)}
              className={`px-3 py-2 rounded-lg transition-colors flex items-center space-x-2 ${categoriesExpanded
                ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              title={categoriesExpanded ? t("Скрыть категории") : t("Показать категории")}
            >
              <FolderOpen className="w-4 h-4" />
            </button>
          ),
        });
      }
    }

    // Кнопка создания заметки
    if (!showTrash) {
      buttons.push({
        id: 'create-note-button',
        component: (
          <button
            key="create-note-button"
            onClick={() => {
              setSelectedNote(null);
              setIsEditing(true);
            }}
            className={cn(
              "relative overflow-hidden rounded-lg shadow-md flex items-center hover:bg-blue-700 transition-opacity bg-[#4169FF] text-white z-0 font-medium",
              isMobile
                ? "px-2.5 py-1 text-xs gap-1.5 h-7"
                : "px-2.5 py-1 text-xs space-x-1.5 h-7"
            )}
            title={t("Создать заметку")}
            style={{ zIndex: 0 }}
          >
            <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
            <span className="relative z-10">{isMobile ? t("Создать") : t("Создать заметку")}</span>
          </button>
        ),
      });
    }

    // Кнопка корзины
    buttons.push({
      id: 'trash-toggle-button',
      component: (
        <button
          key="trash-toggle-button"
          onClick={handleTrashToggle}
          className={cn(
            "relative overflow-hidden rounded-lg shadow-md flex items-center transition-opacity text-white z-0 font-medium",
            isMobile
              ? "px-2.5 py-1 text-xs gap-1.5 h-7"
              : "px-2.5 py-1 text-xs space-x-1.5 h-7",
            showTrash
              ? 'bg-[#4169FF] hover:bg-blue-700'
              : 'bg-red-500 hover:bg-red-600'
          )}
          title={showTrash ? t("Вернуться к заметкам") : t("Открыть корзину")}
          style={{ zIndex: 0 }}
        >
          <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
          {showTrash ? (
            <BookOpen className={cn("relative z-10", isMobile ? "w-4 h-4" : "w-3.5 h-3.5")} />
          ) : (
            <Trash2 className={cn("relative z-10", isMobile ? "w-4 h-4" : "w-3.5 h-3.5")} />
          )}
          <span className="relative z-10">{showTrash ? t("Заметки") : t("Корзина")}</span>
          {!showTrash && (
            <span className={cn("relative z-10 bg-white/20 text-white rounded-full", isMobile ? "px-1.5 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[10px]")}>
              {getDeletedNotes().length}
            </span>
          )}
        </button>
      ),
    });

    registerButtons(buttons);

    return () => {
      clearButtons();
    };
  }, [isMobile, showTrash, searchExpanded, categoriesExpanded, registerButtons, clearButtons, handleTrashToggle, getDeletedNotes]);

  // Обработчик для чекбоксов в заметках
  const handleCheckboxToggle = async (checkboxIndex: number): Promise<void> => {
    if (!selectedNote) return Promise.resolve();



    const lines = selectedNote.content.split('\n');
    let currentCheckboxIndex = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Более гибкое регулярное выражение для разных форматов чеклистов
      const checkboxMatch = line.match(/^(\s*[-*+]\s*)\[([ xX])\](.*)$/);

      if (checkboxMatch) {
        if (currentCheckboxIndex === checkboxIndex) {
          const [, prefix, currentState, suffix] = checkboxMatch;
          const newState = currentState.toLowerCase() === 'x' ? ' ' : 'x';

          lines[i] = `${prefix}[${newState}]${suffix}`;

          break;
        }
        currentCheckboxIndex++;
      }
    }

    const updatedContent = lines.join('\n');

    try {
      await updateNote(selectedNote.id, {
        ...selectedNote,
        content: updatedContent
      }, false);

      // selectedNote обновится автоматически через useEffect синхронизации

      return Promise.resolve();
    } catch (error) {
      console.error('Error updating checkbox:', error);
      return Promise.reject(error);
    }
  }

  const getCategoryIconComponent = (category: string) => {
    // Check if it's a user-created category
    const userCategory = categories?.find(cat => cat.name === category);
    if (userCategory) {
      // Import all icon components dynamically
      const iconMap: { [key: string]: any } = {
        lightbulb: Lightbulb,
        calendar: Calendar,
        briefcase: Briefcase,
        user: User,
        home: Home,
        target: Target,
        'file-text': FileText,
        music: Music,
        camera: Camera,
        coffee: Coffee,
        gamepad: Gamepad2,
        send: Send,
        'shopping-cart': ShoppingCart,
        percent: Percent,
      };
      return iconMap[userCategory.icon] || BookOpen;
    }

    // Default categories
    switch (category) {
      case 'Избранное': return Star;
      case 'Архив': return Archive;
      case 'Планирование': return FolderOpen;
      case 'Идеи': return Lightbulb;
      case 'Работа': return Briefcase;
      case 'Личное': return User;
      default: return BookOpen;
    }
  };

  const getCategoryIcon = (category: string) => {
    const IconComponent = getCategoryIconComponent(category);
    return <IconComponent className="w-4 h-4" />;
  };

  const getCategoryColor = (category: string) => {
    // Check if it's a user-created category
    const userCategory = categories?.find(cat => cat.name === category);
    if (userCategory) {
      return userCategory.color; // Return the hex color directly
    }

    // Default categories
    switch (category) {
      case 'Избранное': return '#EAB308';
      case 'Архив': return '#6366F1';
      case 'Общее': return '#6B7280';
      case 'Планирование': return '#3B82F6'; // blue-500
      case 'Идеи': return '#F59E0B'; // orange-500
      case 'Работа': return '#10B981'; // green-500
      case 'Личное': return '#8B5CF6'; // purple-500
      default: return '#6B7280'; // gray-500
    }
  };

  const handleCreateCategory = (category: { name: string; icon: string; color: string }) => {
    addCategory({
      name: category.name,
      icon: category.icon,
      color: category.color,
      userId: '', // Will be set in the context
    });
  };

  const handleEditCategory = (category: Category) => {
    setEditingCategory(category);
    setShowEditCategoryModal(true);
  };

  const handleUpdateCategory = (id: string, updates: { name: string; icon: string; color: string }) => {
    updateCategory(id, updates);
    setShowEditCategoryModal(false);
    setEditingCategory(null);
  };

  // Функция для подсчета заметок в категории
  const getNotesCountInCategory = (categoryName: string) => {
    if (!notes) return 0;
    return notes.filter(note =>
      note.category === categoryName &&
      !note.deleted &&
      !note.archived
    ).length;
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await deleteCategory(id);
      setShowEditCategoryModal(false);
      setEditingCategory(null);
      // Убираем уведомление о успешном удалении - оно и так понятно
    } catch (error) {
      console.error('Error deleting category:', error);
      addToast('error', t('Ошибка при удалении категории'));
    }
  };

  const handleCategoryDragEnd = async (result: any) => {
    if (!result.destination) return;

    const globalSourceIndex = result.source.index;
    const globalDestinationIndex = result.destination.index;

    // Переставляем токены в глобальном порядке
    const newTokens = Array.from(categoryTokens);
    const [movedToken] = newTokens.splice(globalSourceIndex, 1);
    newTokens.splice(globalDestinationIndex, 0, movedToken);

    // Сохраняем глобальный порядок
    try {
      localStorage.setItem(GLOBAL_ORDER_STORAGE_KEY, JSON.stringify(newTokens));
    } catch { }

    // Для Firestore обновляем order только для пользовательских категорий
    const userIdsInOrder = newTokens
      .filter((t) => t.startsWith('user:'))
      .map((t) => t.slice('user:'.length));

    try {
      await reorderCategories(userIdsInOrder);
    } catch (error) {
      console.error('Error reordering categories:', error);
    }
  };

  return (
    <ResponsiveWrapper className="flex-1 bg-white" >
      <div className="mx-auto w-full max-w-5xl" style={{ zoom: 1 / 0.72 }}>
        <div className="flex flex-wrap items-center justify-end gap-2 px-3 pt-6 sm:px-4">
          {!selectedNote && searchExpanded && (
            <div className="relative min-w-0 flex-1 basis-full sm:basis-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                type="text"
                aria-label={showTrash ? t("Поиск в корзине") : t("Поиск заметок")}
                placeholder={showTrash ? t("Поиск в корзине...") : t("Поиск заметок...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-200 bg-white pl-10 pr-4 text-sm text-gray-900 transition-colors placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:placeholder:text-gray-400"
              />
            </div>
          )}
          {!showTrash && <button type="button" onClick={() => {setSelectedNote(null);setIsEditing(true)}} className="lifekpi-create-action inline-flex min-h-10 items-center rounded-lg bg-[#4169FF] px-4 text-sm font-semibold text-white hover:bg-blue-700">{t("Создать заметку")}</button>}
          <button type="button" onClick={handleTrashToggle} className={cn("inline-flex min-h-10 items-center gap-2 rounded-lg bg-slate-200 px-4 text-sm font-medium text-slate-700", showTrash ? "hover:bg-slate-300" : "notes-danger-hover")}><Trash2 className="h-4 w-4"/>{showTrash ? t("Все заметки") : t("Корзина")}</button>
        </div>
      <div className="h-full flex flex-col text-[0.9rem] sm:text-[0.9rem]">
        {/* Main Content */}
        <div className="flex-1">
          {selectedNote ? (
            // Note Viewer
            <div className="p-2 sm:p-3 md:p-4">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between flex-wrap gap-1 sm:gap-2 mb-2 sm:mb-3 md:mb-4" data-note-header>
                  <button
                    type="button"
                    onClick={(e) => handleBackToNotes(e)}
                    className="flex items-center text-[10px] sm:text-xs md:text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors cursor-pointer z-10 relative flex-shrink-0 whitespace-nowrap"
                    style={{ pointerEvents: 'auto' }}
                  >
                    <span className="hidden sm:inline">{t("← Назад к заметкам")}</span>
                    <span className="sm:hidden">{t("← Назад")}</span>
                  </button>
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    {!selectedNote.deleted && (
                      <button
                        onClick={() => handleToggleFavorite(selectedNote.id)}
                        className={`p-0.5 sm:p-1 md:p-1.5 rounded-lg transition-colors ${selectedNote.pinned ? 'text-yellow-500' : 'text-gray-400 hover:text-yellow-500'
                          }`}
                      >
                        <Star className={`w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 ${selectedNote.pinned ? 'fill-current' : ''}`} />
                      </button>
                    )}
                    {!selectedNote.deleted && (
                      <button
                        onClick={() => selectedNote.archived ? handleUnarchiveNote(selectedNote.id) : handleArchiveNote(selectedNote.id)}
                        className="p-0.5 sm:p-1 md:p-1.5 rounded-lg transition-colors text-gray-400 hover:text-gray-600"
                        title={selectedNote.archived ? t("Извлечь из архива") : t("Архивировать")}
                      >
                        {selectedNote.archived ? <ArchiveRestore className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" /> : <Archive className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" />}
                      </button>
                    )}
                    {selectedNote.deleted ? (
                      <>
                        <button
                          onClick={() => handleRestore(selectedNote.id)}
                          className="p-0.5 sm:p-1 md:p-1.5 rounded-lg transition-colors text-gray-400 hover:text-green-500"
                          title={t("Восстановить заметку")}
                        >
                          <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" />
                        </button>
                        <button
                          onClick={() => handlePermanentlyDelete(selectedNote.id)}
                          className="p-0.5 sm:p-1 md:p-1.5 rounded-lg transition-colors text-gray-400 hover:text-red-600"
                          title={t("Удалить навсегда")}
                        >
                          <X className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => handleDelete(selectedNote.id)}
                        className="p-0.5 sm:p-1 md:p-1.5 rounded-lg transition-colors text-gray-400 hover:text-red-500"
                        title={t("Удалить заметку")}
                      >
                        <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setIsEditing(true)}
                      className="px-2 py-1 sm:px-2.5 sm:py-1 md:px-3 md:py-1.5 rounded-lg border border-blue-500/70 text-blue-600 dark:text-blue-400 bg-transparent hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors whitespace-nowrap text-[10px] sm:text-xs md:text-sm"
                    >
                      {t("Редактировать")}
                    </button>
                  </div>
                </div>

                <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg sm:rounded-xl p-3 sm:p-4 md:p-5 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 mb-2 sm:mb-3">
                    <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900 dark:text-white break-words overflow-wrap-anywhere flex-1">
                      {settings.privacyMode && settings.hideNotes ? maskText(selectedNote.title) : (isTitleEmpty(selectedNote.title) ? t("Без названия") : selectedNote.title)}
                    </h1>
                    {/* Индикатор размера заметки */}
                    <NoteSizeIndicator
                      sizeInBytes={calculateNoteSizeInBytes(selectedNote)}
                      className="self-start sm:mt-2"
                    />
                  </div>

                  {selectedNote.description && (
                    <p className="text-xs sm:text-sm md:text-base text-gray-600 dark:text-gray-300 mb-3 sm:mb-4 break-words overflow-wrap-anywhere">
                      {settings.privacyMode && settings.hideNotes ? maskText(selectedNote.description) : selectedNote.description}
                    </p>
                  )}

                  <div className="mb-3 sm:mb-4 text-gray-900 dark:text-white">
                    {selectedNote.content ? (
                      <div data-color-mode="light" className="dark:hidden wmde-markdown-wrapper">
                        <MDEditor.Markdown
                          source={settings.privacyMode && settings.hideNotes ? maskNoteContent(selectedNote.content) : selectedNote.content}
                          style={{
                            backgroundColor: 'transparent',
                            color: 'inherit',
                            fontSize: 'inherit'
                          }}
                        />
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 italic">{t("Заметка пуста")}</p>
                    )}
                    {selectedNote.content && (
                      <div data-color-mode="dark" className="hidden dark:block wmde-markdown-wrapper">
                        <MDEditor.Markdown
                          source={settings.privacyMode && settings.hideNotes ? maskNoteContent(selectedNote.content) : selectedNote.content}
                          style={{
                            backgroundColor: 'transparent',
                            color: 'inherit',
                            fontSize: 'inherit'
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-0 pt-3 sm:pt-4 border-t border-gray-200 dark:border-gray-600">
                    <div className="flex items-center flex-wrap gap-1.5 sm:gap-3">
                      {selectedNote.category && selectedNote.category !== 'Все категории' && (() => {
                        const color = getCategoryColor(selectedNote.category);
                        const r = parseInt(color.slice(1, 3), 16);
                        const g = parseInt(color.slice(3, 5), 16);
                        const b = parseInt(color.slice(5, 7), 16);
                        return (
                          <span
                            className="px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs font-medium rounded-md"
                            style={{
                              backgroundColor: `rgba(${r}, ${g}, ${b}, 0.15)`,
                              color: color,
                            }}
                          >
                            {settings.privacyMode && settings.hideNotes && isUserCategory(selectedNote.category) ? maskText(selectedNote.category) : t(selectedNote.category)}
                          </span>
                        );
                      })()}
                      {selectedNote.tags && selectedNote.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 sm:gap-2">
                          {selectedNote.tags.map((tag, index) => (
                            <span
                              key={index}
                              className="px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs font-medium rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                            >
                              {settings.privacyMode && settings.hideNotes ? maskText(tag) : tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap self-start sm:self-auto">
                      {settings.privacyMode && settings.hideNotes ? maskText(new Date(selectedNote.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })) : new Date(selectedNote.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Floating action buttons - appear when original buttons are not visible */}
              {showFloatingButtons && (
                <div className={`fixed flex flex-col space-y-1.5 z-50 transition-all duration-300 ease-in-out ${isNotificationsSidebarOpen
                  ? 'bottom-6 right-[26rem]' // Сдвигаем влево, если сайдбар уведомлений открыт (w-96 = 24rem + отступ)
                  : isMiniChatOpen && !isMiniChatMinimized
                    ? 'bottom-6 right-96' // Сдвигаем влево, если мини-чат открыт
                    : isMiniChatOpen && isMiniChatMinimized
                      ? 'bottom-20 right-6' // Поднимаем выше, если мини-чат свернут
                      : 'bottom-6 right-6' // Обычная позиция
                  }`}>
                  {/* Кнопка назад */}
                  <button
                    type="button"
                    onClick={(e) => handleBackToNotes(e)}
                    className="w-10 h-10 rounded-lg bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:text-blue-500 border border-gray-200 dark:border-gray-700 shadow-lg transition-all duration-200 hover:scale-103 flex items-center justify-center cursor-pointer z-10 relative text-sm"
                    title={t("Назад к заметкам")}
                    style={{ pointerEvents: 'auto' }}
                  >
                    ←
                  </button>

                  {/* Звездочка */}
                  {!selectedNote.deleted && (
                    <button
                      onClick={() => handleToggleFavorite(selectedNote.id)}
                      className={`w-10 h-10 rounded-lg shadow-lg transition-all duration-200 hover:scale-103 flex items-center justify-center ${selectedNote.pinned
                        ? 'bg-yellow-500 text-white hover:bg-yellow-600'
                        : 'bg-white dark:bg-gray-800 text-gray-400 hover:text-yellow-500 border border-gray-200 dark:border-gray-700'
                        }`}
                      title={selectedNote.pinned ? t("Убрать из избранного") : t("Добавить в избранное")}
                    >
                      <Star className={`w-4 h-4 ${selectedNote.pinned ? 'fill-current' : ''}`} />
                    </button>
                  )}

                  {/* Архив (только если не удалена) */}
                  {!selectedNote.deleted && (
                    <button
                      onClick={() => selectedNote.archived ? handleUnarchiveNote(selectedNote.id) : handleArchiveNote(selectedNote.id)}
                      className="w-10 h-10 rounded-lg bg-white dark:bg-gray-800 text-gray-400 hover:text-gray-600 border border-gray-200 dark:border-gray-700 shadow-lg transition-all duration-200 hover:scale-103 flex items-center justify-center"
                      title={selectedNote.archived ? t("Извлечь из архива") : t("Архивировать заметку")}
                    >
                      {selectedNote.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                    </button>
                  )}

                  {/* Корзина/Восстановление/Удалить навсегда */}
                  {selectedNote.deleted ? (
                    <>
                      <button
                        onClick={() => handleRestore(selectedNote.id)}
                        className="w-10 h-10 rounded-lg bg-white dark:bg-gray-800 text-gray-400 hover:text-green-500 border border-gray-200 dark:border-gray-700 shadow-lg transition-all duration-200 hover:scale-103 flex items-center justify-center"
                        title={t("Восстановить заметку")}
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handlePermanentlyDelete(selectedNote.id)}
                        className="w-10 h-10 rounded-lg bg-white dark:bg-gray-800 text-gray-400 hover:text-red-600 border border-gray-200 dark:border-gray-700 shadow-lg transition-all duration-200 hover:scale-103 flex items-center justify-center"
                        title={t("Удалить навсегда")}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleDelete(selectedNote.id)}
                      className="w-10 h-10 rounded-lg bg-white dark:bg-gray-800 text-gray-400 hover:text-red-500 border border-gray-200 dark:border-gray-700 shadow-lg transition-all duration-200 hover:scale-103 flex items-center justify-center"
                      title={t("Удалить заметку")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  {/* Редактировать */}
                  <button
                    onClick={() => setIsEditing(true)}
                    className="w-10 h-10 rounded-lg border border-blue-500/70 text-blue-600 dark:text-blue-400 bg-white/80 dark:bg-gray-900/40 hover:bg-blue-50 dark:hover:bg-blue-900/20 shadow-lg transition-all duration-200 hover:scale-103 flex items-center justify-center"
                    title={t("Редактировать заметку")}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 sm:p-4 lg:p-6">
              {/* Horizontal Menu */}
              <div className="mb-4 sm:mb-6 md:mb-8">

                {/* Categories */}
                  <div className="mb-4 sm:mb-5">
                    <div className="flex items-center mb-2 sm:mb-3">
                      <h3 className="text-[10px] sm:text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => setCategoriesExpanded((expanded: boolean) => !expanded)}
                          aria-expanded={categoriesExpanded}
                          aria-controls="notes-category-options"
                          className="inline-flex items-center gap-1 rounded hover:text-gray-800 dark:hover:text-gray-200 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
                        >
                          {showTrash ? t("Фильтры") : t("Категории")}
                          <ChevronDown aria-hidden="true" className={`h-3 w-3 transition-transform duration-200 ${categoriesExpanded ? '' : '-rotate-90'}`} />
                        </button>
                      </h3>
                      {showTrash && (
                        <button
                          onClick={() => {
                            setTrashFiltersExpanded(!trashFiltersExpanded);
                          }}
                          className="ml-2 p-0.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded hidden md:inline-flex transition-transform duration-200"
                        >
                          <motion.div
                            animate={{ rotate: trashFiltersExpanded ? 0 : -90 }}
                            transition={{ duration: 0.2 }}
                          >
                            <ChevronDown className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                          </motion.div>
                        </button>
                      )}
                    </div>
                    {categoriesExpanded && <div id="notes-category-options">
                    {/* Mobile select for categories with Create button */}
                    <div className="md:hidden flex items-center gap-2">
                      <select
                        value={selectedCategory}
                        onChange={(e) => { userSelectingCategoryRef.current = e.target.value; setSelectedCategory(e.target.value); hasRestoredCategoryRef.current = true; }}
                        className="flex-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg"
                      >
                        {allCategories.map((cat) => (
                          <option key={cat} value={cat}>{t(cat)}</option>
                        ))}
                      </select>
                      {!showTrash && (
                        <button
                          onClick={() => setShowCreateCategoryModal(true)}
                          className="lifekpi-create-action px-3 py-2 rounded-lg bg-blue-500 text-white hover:bg-blue-600 active:scale-[0.98] transition"
                          aria-label={t("Создать категорию")}
                          title={t("Создать категорию")}
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    {/* Desktop chips */}
                    <div className="hidden md:flex gap-1.5 sm:gap-2 pb-1 flex-wrap">
                      {!showTrash ? (
                        <DragDropContext onDragEnd={handleCategoryDragEnd}>
                          <Droppable droppableId="categories" direction="horizontal">
                            {(provided) => (
                              <div
                                {...provided.droppableProps}
                                ref={provided.innerRef}
                                className="flex gap-1.5 sm:gap-2 pb-1 flex-wrap"
                              >
                                {/* Все категории в одном контейнере */}
                                {allCategories.map((category, index) => {
                                  const isUserCreated = isUserCategory(category);
                                  const userCategory = categories?.find(cat => cat.name === category);

                                  return (
                                    <Draggable
                                      key={category}
                                      draggableId={category}
                                      index={index}
                                      isDragDisabled={!isUserCreated}
                                    >
                                      {(provided, snapshot) => (
                                        <div
                                          ref={provided.innerRef}
                                          {...provided.draggableProps}
                                          className={`${snapshot.isDragging ? 'z-50' : ''}`}
                                        >
                                          <button
                                            onClick={() => {
                                              console.log('[Notes] category click ->', category);
                                              userSelectingCategoryRef.current = category;
                                              setSelectedCategory(category);
                                              setShowTrash(false);
                                              hasRestoredCategoryRef.current = true;
                                            }}
                                            className={`group flex items-center space-x-2 px-4 py-2 rounded-lg border-[0.5px] ${selectedCategory === category
                                              ? 'relative overflow-hidden bg-[#4169FF] text-white border-[#4169FF] hover:bg-blue-700 transition-opacity z-0'
                                              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all duration-200'
                                              } ${snapshot.isDragging ? 'scale-105' : ''}`}
                                            style={selectedCategory === category ? { zIndex: 0 } : undefined}
                                          >
                                            {selectedCategory === category && (
                                              <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                                            )}
                                            {isUserCreated && (
                                              <div
                                                {...provided.dragHandleProps}
                                                className="mr-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
                                              >
                                                <GripVertical className="w-3 h-3 text-gray-400" />
                                              </div>
                                            )}

                                            {category !== 'Все категории' ? (
                                              <div
                                                className={`w-6 h-6 rounded-lg flex items-center justify-center relative overflow-hidden ${selectedCategory === category ? 'relative z-10' : ''}`}
                                                style={{ backgroundColor: getCategoryColor(category) }}
                                                data-user-color="true"
                                                data-color={getCategoryColor(category)}
                                              >
                                                <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                                                {React.createElement(getCategoryIconComponent(category), {
                                                  className: "w-4 h-4 text-white relative z-0"
                                                })}
                                              </div>
                                            ) : (
                                              <div className={`w-4 h-4 flex items-center justify-center ${selectedCategory === category ? 'text-white relative z-0' : 'text-blue-500'
                                                }`}>
                                                {getCategoryIcon(category)}
                                              </div>
                                            )}
                                            <span className={`font-medium text-sm ${selectedCategory === category ? 'relative z-10' : ''}`}>{settings.privacyMode && settings.hideNotes && isUserCategory(category) ? maskText(category) : t(category)}</span>
                                            {userCategory && (
                                              <div
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleEditCategory(userCategory);
                                                }}
                                                className="ml-2 p-1 opacity-0 group-hover:opacity-100 hover:bg-gray-200 dark:hover:bg-gray-600 rounded transition-all duration-200 cursor-pointer"
                                                role="button"
                                                tabIndex={0}
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    handleEditCategory(userCategory);
                                                  }
                                                }}
                                              >
                                                <Edit className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                                              </div>
                                            )}
                                          </button>
                                        </div>
                                      )}
                                    </Draggable>
                                  );
                                })}

                                {/* Add Category Button */}
                                                  <button
                                                    onClick={() => {
                                    setShowCreateCategoryModal(true);
                                                    }}
                                  className="lifekpi-create-action flex items-center justify-center px-4 py-2 rounded-lg transition-all duration-200 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 border border-dashed border-blue-300 dark:border-blue-600 hover:border-blue-400 dark:hover:border-blue-500 self-start"
                                                      >
                                  <Plus className="w-4 h-4" />
                                                  </button>
                                
                                {provided.placeholder}
                              </div>
                            )}
                          </Droppable>
                        </DragDropContext>
                      ) : (
                        <>
                          {/* Фильтры для корзины */}
                          {(trashFiltersExpanded ? allCategories : allCategories.slice(0, 1)).map((category) => (
                          <button
                            key={category}
                            onClick={() => {
                              setSelectedCategory(category);
                            }}
                            className={`flex items-center space-x-2 px-3 py-2 md:px-4 rounded-lg border-[0.5px] transition-all duration-200 whitespace-nowrap ${selectedCategory === category
                              ? 'bg-red-500 text-white border-red-500'
                              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
                              }`}
                          >
                            <div className={`w-4 h-4 flex items-center justify-center ${selectedCategory === category ? 'text-white' : 'text-red-500'
                              }`}>
                              {getCategoryIcon(category)}
                            </div>
                            <span className="font-medium text-sm">{settings.privacyMode && settings.hideNotes && isUserCategory(category) ? maskText(category) : t(category)}</span>
                            <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">
                              {getDeletedNotes().filter(note =>
                                category === 'Все категории' || note.category === category
                              ).length}
                            </span>
                          </button>
                          ))}
                        </>
                      )}
                    </div>
                    </div>}
                  </div>

              </div>

              {/* Current View Header */}
              {showTrash && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0 mb-4 md:mb-6">
                  <div className="flex items-center flex-wrap gap-2 sm:space-x-3">
                    <h2 className="text-sm sm:text-base md:text-lg font-semibold text-gray-900 dark:text-white">
                      {t("Корзина")}
                    </h2>
                    <span className="px-2.5 sm:px-3 md:px-4 py-1 sm:py-1.5 md:py-2 bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-200 text-[10px] sm:text-xs md:text-sm rounded-lg">
                      {formatNotesCount(filteredNotes.length, language)}
                    </span>
                  </div>
                  {filteredNotes.length > 0 && (
                    <button
                      onClick={handleDeleteAll}
                      className="flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-xs sm:text-sm"
                      title={t("Удалить все заметки навсегда")}
                    >
                      <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span className="font-medium">{t("Удалить все")}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Favorites View */}
              {selectedCategory === 'Избранное' ? (
                <div>
                  <NoteList
                    notes={pinnedNotes}
                    selectedNote={selectedNote}
                    onSelectNote={(note) => {
                      setSelectedNote(note);
                      setIsEditing(false); // Открываем в режиме просмотра
                    }}
                    onDeleteNote={handleDelete}
                    onRestoreNote={handleRestore}
                    onToggleFavorite={handleToggleFavorite}
                    onEditNote={handleEditNote}
                    onArchiveNote={handleArchiveNote}
                    onUnarchiveNote={handleUnarchiveNote}
                    onDuplicateNote={handleDuplicateNote}
                    isTrash={false}
                    isArchive={false}
                    viewMode={viewMode}
                  />
                </div>
              ) : (
                <div>
                  {/* Pinned Notes */}
                  {!showTrash && selectedCategory !== 'Избранное' && selectedCategory !== 'Архив' && pinnedNotes.length > 0 && (
                    <div className="mb-16">
                      <div className="flex items-center space-x-2 mb-4">
                        <Star className="w-5 h-5 text-yellow-500" />
                        <h2 className="text-sm sm:text-base md:text-lg font-semibold text-gray-700 dark:text-gray-300">
                          {t("Закрепленные заметки")}
                        </h2>
                      </div>
                      <NoteList
                        notes={pinnedNotes}
                        selectedNote={selectedNote}
                        onSelectNote={(note) => {
                          setSelectedNote(note);
                          setIsEditing(false); // Открываем в режиме просмотра
                        }}
                        onDeleteNote={handleDelete}
                        onRestoreNote={handleRestore}
                        onToggleFavorite={handleToggleFavorite}
                        onEditNote={handleEditNote}
                        onArchiveNote={handleArchiveNote}
                        onUnarchiveNote={handleUnarchiveNote}
                        onDuplicateNote={handleDuplicateNote}
                        isTrash={false}
                        isArchive={false}
                        viewMode={viewMode}
                      />
                    </div>
                  )}

                  {/* Pinned Notes in Archive */}
                  {selectedCategory === 'Архив' && pinnedNotes.length > 0 && (
                    <div className="mb-16">
                      <div className="flex items-center space-x-2 mb-4">
                        <Star className="w-5 h-5 text-yellow-500" />
                        <h2 className="text-sm sm:text-base md:text-lg font-semibold text-gray-700 dark:text-gray-300">
                          {t("Закрепленные заметки")}
                        </h2>
                      </div>
                      <NoteList
                        notes={pinnedNotes}
                        selectedNote={selectedNote}
                        onSelectNote={(note) => {
                          setSelectedNote(note);
                          if (!showTrash) setIsEditing(false);
                        }}
                        onDeleteNote={handleDelete}
                        onRestoreNote={handleRestore}
                        onToggleFavorite={handleToggleFavorite}
                        onEditNote={handleEditNote}
                        onArchiveNote={handleArchiveNote}
                        onUnarchiveNote={handleUnarchiveNote}
                        onDuplicateNote={handleDuplicateNote}
                        isTrash={false}
                        isArchive={true}
                        viewMode={viewMode}
                      />
                    </div>
                  )}

                  {/* All Notes */}
                  <div>
                    {!showTrash && selectedCategory !== 'Избранное' && selectedCategory !== 'Архив' && (
                      <div className="mb-4">
                        <div className="flex flex-col gap-3 mb-4">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 sm:space-x-3">
                              <h2 className="text-sm sm:text-base md:text-lg font-semibold text-gray-900 dark:text-white">
                                {settings.privacyMode && settings.hideNotes && isUserCategory(selectedCategory)
                                  ? maskText(selectedCategory)
                                  : t(selectedCategory)}
                              </h2>
                              <span className="px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 text-xs sm:text-sm rounded-lg">
                                {formatNotesCount(filteredNotes.length, language)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap justify-end">
                              <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
                                <button
                                  onClick={() => setViewMode('grid')}
                                  className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid'
                                    ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                  title={t("Вид плиток")}
                                >
                                  <LayoutGrid className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setViewMode('list')}
                                  className={`p-1.5 rounded-md transition-colors ${viewMode === 'list'
                                    ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                  title={t("Вид списка")}
                                >
                                  <LayoutList className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 sm:gap-2">
                                <span className="text-xs text-gray-500 dark:text-gray-400 hidden sm:inline">{t("Показать:")}</span>
                                <NotesLimitSelect value={notesLimit} onChange={setNotesLimit} />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <NoteList
                      notes={showTrash ? filteredNotesLimited : regularNotes}
                      hideEmptyState={selectedCategory === 'Архив' && pinnedNotes.length > 0}
                      selectedNote={selectedNote}
                      onSelectNote={(note) => {
                        setSelectedNote(note);
                        if (!showTrash) setIsEditing(false);
                      }}
                      onDeleteNote={handleDelete}
                      onRestoreNote={handleRestore}
                      onToggleFavorite={handleToggleFavorite}
                      onEditNote={handleEditNote}
                      onArchiveNote={handleArchiveNote}
                      onUnarchiveNote={handleUnarchiveNote}
                      onDuplicateNote={handleDuplicateNote}
                      isTrash={showTrash}
                      isArchive={selectedCategory === 'Архив'}
                      viewMode={viewMode}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Note Editor Modal */}
        {isEditing && (
          <NoteEditor
            note={editingNote || selectedNote || undefined}
            onSave={handleSubmit}
            onClose={() => {
              setIsEditing(false);
              setEditingNote(null);
              // Если создаем новую заметку, возвращаемся к списку
              if (!selectedNote && !editingNote) {
                setSelectedNote(null);
              }
            }}
            onDelete={handleDelete}
            existingNotes={notes || []}
            defaultCategory={selectedCategory !== 'Все категории' ? selectedCategory : undefined}
            availableCategories={allCategories}
          />
        )}

        {/* Create Category Modal */}
        <CreateCategoryModal
          isOpen={showCreateCategoryModal}
          onClose={() => setShowCreateCategoryModal(false)}
          onCreateCategory={handleCreateCategory}
          existingCategories={allCategories}
        />

        {/* Edit Category Modal */}
        <EditCategoryModal
          isOpen={showEditCategoryModal}
          onClose={() => {
            setShowEditCategoryModal(false);
            setEditingCategory(null);
          }}
          onUpdateCategory={handleUpdateCategory}
          onDeleteCategory={handleDeleteCategory}
          category={editingCategory}
          relatedNotesCount={editingCategory ? getNotesCountInCategory(editingCategory.name) : 0}
          existingCategories={allCategories}
        />

        {/* Модальное окно подтверждения удаления всех заметок */}
        {showDeleteAllConfirmation && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[70]" onClick={() => setShowDeleteAllConfirmation(false)}>
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {t("Удалить все заметки?")}
                </h3>
              </div>

              <p className="text-gray-600 dark:text-gray-300 mb-4">
                {t("Вы уверены, что хотите удалить все заметки из корзины навсегда?")}
              </p>

              <p className="text-sm text-red-600 dark:text-red-400 mb-6">
                {t("⚠️ Это действие нельзя отменить")}
              </p>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowDeleteAllConfirmation(false)}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  {t("Отмена")}
                </button>
                <button
                  onClick={confirmDeleteAll}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                >
                  {t("Удалить все")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Модальное окно подтверждения удаления заметки */}
        <ConfirmationModal
          isOpen={showDeleteNoteConfirmation}
          onClose={() => setShowDeleteNoteConfirmation(false)}
          onConfirm={confirmDeleteNote}
          title={showTrash ? t("Удалить заметку навсегда?") : t("Удалить заметку?")}
          description={showTrash
            ? t("Вы действительно хотите удалить заметку навсегда? Это действие нельзя отменить.")
            : t("Заметка будет перемещена в корзину. Вы можете восстановить её позже.")}
          confirmText={showTrash ? t("Удалить навсегда") : t("Удалить")}
          cancelText={t("Отмена")}
          confirmButtonStyle="danger"
        />
      </div>
    </div>
    </ResponsiveWrapper>
  );
}

export default function LocalNotesPage(){return <NotesProvider><Notes /></NotesProvider>}


