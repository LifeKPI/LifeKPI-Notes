import { useLanguage } from '../../i18n';
import React, { useState, useRef, useEffect } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Trash2, RotateCcw, Star, MoreHorizontal, Edit, Archive, ArchiveRestore, X, Copy } from "lucide-react"
import type { Note } from "../../types/notes"
import NoteSizeIndicator from './NoteSizeIndicator'
import { calculateNoteSizeInBytes } from '../../utils/noteSizeUtils'
import { usePrivacy } from '../../contexts/PrivacyContext'
import { isTitleEmpty } from '../../utils/noteTitleUtils'
import { useNotes } from '../../contexts/NotesContext'



type NoteListProps = {
  notes: Note[]
  selectedNote: Note | null
  onSelectNote: (note: Note) => void
  onDeleteNote: (id: string) => void
  onRestoreNote: (id: string) => void
  onToggleFavorite?: (id: string) => void
  onEditNote?: (note: Note) => void
  onArchiveNote?: (id: string) => void
  onUnarchiveNote?: (id: string) => void
  onDuplicateNote?: (id: string) => void
  isTrash?: boolean
  isArchive?: boolean
  hideEmptyState?: boolean
  viewMode?: 'grid' | 'list'
}

function NoteList({ notes, selectedNote, onSelectNote, onDeleteNote, onRestoreNote, onToggleFavorite, onEditNote, onArchiveNote, onUnarchiveNote, onDuplicateNote, isTrash = false, isArchive = false, hideEmptyState = false, viewMode = 'grid' }: NoteListProps) {
  const { t, language } = useLanguage();
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number; openUpward: boolean } | null>(null)
  const buttonRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({})
  const { maskText, settings } = usePrivacy()
  const { categories } = useNotes()
  const reduceMotion = useReducedMotion()
  const viewTransition = { duration: reduceMotion ? 0 : 0.15, ease: 'easeOut' as const }
  const sortedNotes = [...notes].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

  // Стандартные категории
  const defaultCategories = ['Все категории', 'Общее', 'Планирование', 'Идеи', 'Работа', 'Личное'];
  
  // Функция для проверки, является ли категория пользовательской
  const isUserCategory = (categoryName: string) => {
    return !defaultCategories.includes(categoryName);
  };

  // Функция для получения цвета категории
  const getCategoryColor = (category: string) => {
    // Проверяем, есть ли пользовательская категория с цветом
    const userCategory = categories?.find(cat => cat.name === category);
    if (userCategory && userCategory.color) {
      return userCategory.color; // Возвращаем hex цвет напрямую
    }
    
    // Цвета по умолчанию для стандартных категорий
    switch (category) {
      case 'Планирование': return '#3B82F6'; // blue-500
      case 'Идеи': return '#F59E0B'; // orange-500
      case 'Работа': return '#10B981'; // green-500
      case 'Личное': return '#8B5CF6'; // purple-500
      case 'Общее': return '#6B7280'; // gray-500
      default: return '#6B7280'; // gray-500
    }
  };

  // Function to calculate menu position near the button
  const calculateMenuPosition = (buttonElement: HTMLButtonElement) => {
    const rect = buttonElement.getBoundingClientRect()
    const menuWidth = 160 // w-40
    const menuApproxHeight = 200
    const spaceBelow = window.innerHeight - rect.bottom
    const shouldOpenUpward = spaceBelow < menuApproxHeight

    let left = rect.right - menuWidth
    // keep inside viewport with 8px padding
    left = Math.max(8, Math.min(left, window.innerWidth - menuWidth - 8))

    const top = shouldOpenUpward ? rect.top - menuApproxHeight - 4 : rect.bottom + 4

    return { top, left, openUpward: shouldOpenUpward }
  }

  // Close menu when clicking outside and keep position on scroll/resize
  useEffect(() => {
    if (!activeMenu) return

    const handleClickOutside = () => {
      setActiveMenu(null)
      setMenuPosition(null)
    }

    const handleReposition = () => {
      const btn = buttonRefs.current[activeMenu]
      if (btn) setMenuPosition(calculateMenuPosition(btn))
    }

    document.addEventListener('click', handleClickOutside)
    window.addEventListener('scroll', handleReposition, true)
    window.addEventListener('resize', handleReposition)

    return () => {
      document.removeEventListener('click', handleClickOutside)
      window.removeEventListener('scroll', handleReposition, true)
      window.removeEventListener('resize', handleReposition)
    }
  }, [activeMenu])

  useEffect(() => {
    setActiveMenu(null)
    setMenuPosition(null)
  }, [viewMode])

  if (notes.length === 0 && !hideEmptyState) {
    return (
      <div className="p-6 text-center text-gray-500 dark:text-gray-400 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
        {isTrash ? t("Корзина пуста") : t("Нет заметок")}
      </div>
    )
  }

  if (notes.length === 0 && hideEmptyState) {
    return null
  }

  // Render action buttons (shared for both views)
  const renderActionButtons = (note: Note) => (
    <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex items-center space-x-0.5 sm:space-x-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200">
      {!isTrash && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggleFavorite?.(note.id)
            }}
            className={`p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
              note.pinned ? 'text-yellow-500' : 'text-gray-400 hover:text-yellow-500'
            }`}
            title={note.pinned ? t("Открепить") : t("Закрепить")}
          >
            <Star className={`w-4 h-4 ${note.pinned ? 'fill-current' : ''}`} />
          </button>
          <div className="relative">
            <button
              ref={(el) => (buttonRefs.current[note.id] = el)}
              onClick={(e) => {
                e.stopPropagation()
                const isSame = activeMenu === note.id
                const btn = buttonRefs.current[note.id]
                if (isSame) {
                  setActiveMenu(null)
                  setMenuPosition(null)
                } else {
                  if (btn) setMenuPosition(calculateMenuPosition(btn))
                  setActiveMenu(note.id)
                }
              }}
              className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              title={t("Еще")}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
            
            {/* Dropdown menu */}
            {activeMenu === note.id && menuPosition && createPortal(
              <div 
                className={`fixed w-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg z-50 ${menuPosition.openUpward ? 'rounded-b-none' : 'rounded-t-none'}`}
                style={{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px`, zoom: 1 / (Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1) }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onEditNote?.(note)
                    setActiveMenu(null)
                    setMenuPosition(null)
                  }}
                  className={`w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${menuPosition.openUpward ? 'rounded-b-lg' : 'rounded-t-lg'}`}
                >
                  <Edit className="w-4 h-4" />
                  {t("Редактировать")}
                </button>
                {!isTrash && !note.archived && onDuplicateNote && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onDuplicateNote(note.id)
                      setActiveMenu(null)
                      setMenuPosition(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    {t("Дублировать")}
                  </button>
                )}
                {!isTrash && !note.archived && onArchiveNote && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onArchiveNote(note.id)
                      setActiveMenu(null)
                      setMenuPosition(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                  >
                    <Archive className="w-4 h-4 text-gray-500 flex-shrink-0" />
                    {t("Архивировать")}
                  </button>
                )}
                {isArchive && onUnarchiveNote && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onUnarchiveNote(note.id)
                      setActiveMenu(null)
                      setMenuPosition(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                  >
                    <ArchiveRestore className="w-4 h-4 text-gray-500 flex-shrink-0" />
                    {t("Извлечь из архива")}
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteNote(note.id)
                    setActiveMenu(null)
                    setMenuPosition(null)
                  }}
                  className={`w-full px-3 py-2 text-left text-sm text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${menuPosition.openUpward ? 'rounded-t-lg' : 'rounded-b-lg'}`}
                >
                  {isTrash ? <X className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
                  {isTrash ? t("Удалить навсегда") : t("Удалить")}
                </button>
              </div>,
              document.body
            )}
          </div>
        </>
      )}
      {isTrash && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onRestoreNote(note.id)
            }}
            className="p-1 sm:p-1.5 text-gray-400 hover:text-green-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            title={t("Восстановить")}
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDeleteNote(note.id)
            }}
            className="p-1 sm:p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            title={isTrash ? t("Удалить навсегда") : t("Удалить")}
          >
            {isTrash ? <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
        </>
      )}
    </div>
  )

  // Render category badge
  const renderCategoryBadge = (category: string) => {
    if (!category || category === 'Все категории') return null;
    const color = getCategoryColor(category);
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return (
      <span 
        className="max-w-full break-words px-2 py-0.5 text-[10px] sm:text-xs font-medium rounded-md"
        style={{
          backgroundColor: `rgba(${r}, ${g}, ${b}, 0.15)`,
          color: color,
        }}
      >
        {settings.privacyMode && settings.hideNotes && isUserCategory(category) ? maskText(category) : t(category)}
      </span>
    );
  };

  // The action area expands alongside the date, so controls never overlap it.
  const renderListActionButtons = (note: Note) => (
    <div className="w-[60px] shrink-0 overflow-hidden transition-[width] duration-300 ease-out motion-reduce:transition-none md:w-0 md:group-hover:w-[60px] md:group-focus-within:w-[60px]">
    <div className="flex w-[60px] items-center justify-end space-x-0.5 opacity-100 transition-opacity duration-300 ease-out motion-reduce:transition-none sm:space-x-1 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
      {!isTrash && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggleFavorite?.(note.id)
            }}
            className={`p-1 sm:p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
              note.pinned ? 'text-yellow-500' : 'text-gray-400 hover:text-yellow-500'
            }`}
            title={note.pinned ? t("Открепить") : t("Закрепить")}
          >
            <Star className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${note.pinned ? 'fill-current' : ''}`} />
          </button>
          <div className="relative">
            <button
              ref={(el) => (buttonRefs.current[note.id] = el)}
              onClick={(e) => {
                e.stopPropagation()
                const isSame = activeMenu === note.id
                const btn = buttonRefs.current[note.id]
                if (isSame) {
                  setActiveMenu(null)
                  setMenuPosition(null)
                } else {
                  if (btn) setMenuPosition(calculateMenuPosition(btn))
                  setActiveMenu(note.id)
                }
              }}
              className="p-1 sm:p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              title={t("Еще")}
            >
              <MoreHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            
            {/* Dropdown menu */}
            {activeMenu === note.id && menuPosition && createPortal(
              <div 
                className={`fixed w-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg z-50 ${menuPosition.openUpward ? 'rounded-b-none' : 'rounded-t-none'}`}
                style={{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px`, zoom: 1 / (Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1) }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onEditNote?.(note)
                    setActiveMenu(null)
                    setMenuPosition(null)
                  }}
                  className={`w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${menuPosition.openUpward ? 'rounded-b-lg' : 'rounded-t-lg'}`}
                >
                  <Edit className="w-4 h-4" />
                  {t("Редактировать")}
                </button>
                {!isTrash && !note.archived && onDuplicateNote && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onDuplicateNote(note.id)
                      setActiveMenu(null)
                      setMenuPosition(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    {t("Дублировать")}
                  </button>
                )}
                {!isTrash && !note.archived && onArchiveNote && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onArchiveNote(note.id)
                      setActiveMenu(null)
                      setMenuPosition(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                  >
                    <Archive className="w-4 h-4 text-gray-500 flex-shrink-0" />
                    {t("Архивировать")}
                  </button>
                )}
                {isArchive && onUnarchiveNote && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onUnarchiveNote(note.id)
                      setActiveMenu(null)
                      setMenuPosition(null)
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
                  >
                    <ArchiveRestore className="w-4 h-4 text-gray-500 flex-shrink-0" />
                    {t("Извлечь из архива")}
                  </button>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteNote(note.id)
                    setActiveMenu(null)
                    setMenuPosition(null)
                  }}
                  className={`w-full px-3 py-2 text-left text-sm text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 ${menuPosition.openUpward ? 'rounded-t-lg' : 'rounded-b-lg'}`}
                >
                  {isTrash ? <X className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
                  {isTrash ? t("Удалить навсегда") : t("Удалить")}
                </button>
              </div>,
              document.body
            )}
          </div>
        </>
      )}
      {isTrash && (
        <>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onRestoreNote(note.id)
            }}
            className="p-1 sm:p-1.5 text-gray-400 hover:text-green-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            title={t("Восстановить")}
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDeleteNote(note.id)
            }}
            className="p-1 sm:p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            title={isTrash ? t("Удалить навсегда") : t("Удалить")}
          >
            {isTrash ? <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
        </>
      )}
    </div>
    </div>
  )

  return (
    <AnimatePresence initial={false} mode="wait">
      {viewMode === 'list' ? (
      <motion.div key="list" initial={{ opacity: 0, y: reduceMotion ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }} transition={viewTransition} className="space-y-1.5 sm:space-y-2">
        {sortedNotes.map((note) => (
          <div
            key={note.id}
            onClick={() => onSelectNote(note)}
            className={`group relative w-full p-2.5 sm:p-3 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 cursor-pointer hover:shadow-md transition-all duration-200 ${
              selectedNote?.id === note.id
                ? "ring-2 ring-blue-500 border-blue-300 dark:border-blue-600 shadow-lg"
                : "hover:border-gray-300 dark:hover:border-gray-600"
            }`}
          >
            <div className="flex items-start gap-2 sm:gap-3">
              {/* Content */}
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 dark:text-white text-xs sm:text-sm mb-0.5 sm:mb-1 overflow-hidden" style={{
                  display: '-webkit-box',
                  WebkitLineClamp: 1,
                  WebkitBoxOrient: 'vertical'
                }}>
                  {settings.privacyMode && settings.hideNotes ? maskText(note.title) : (isTitleEmpty(note.title) ? t("Без названия") : note.title)}
                </h3>
                {note.description && (
                  <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-400 mb-1.5 sm:mb-2 overflow-hidden" style={{
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical'
                  }}>
                    {settings.privacyMode && settings.hideNotes ? maskText(note.description) : note.description}
                  </p>
                )}
                <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                  {renderCategoryBadge(note.category)}
                  {note.tags?.slice(0, 3).map((tag, index) => (
                    <span
                      key={index}
                      className="px-1.5 py-0.5 sm:px-2 sm:py-0.5 text-[9px] sm:text-[10px] font-medium rounded-md bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                    >
                      {settings.privacyMode && settings.hideNotes ? maskText(tag) : tag}
                    </span>
                  ))}
                </div>
              </div>
              
              {/* Right side - Date, Size and Action buttons */}
              <div className="relative flex items-center flex-shrink-0">
                {/* Date and size move with the expanding action area. */}
                <div className="flex flex-col items-end gap-0.5 sm:gap-1">
                  <span className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    {settings.privacyMode && settings.hideNotes ? maskText(new Date(note.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric'
                    })) : new Date(note.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric'
                    })}
                  </span>
                  <NoteSizeIndicator 
                    sizeInBytes={calculateNoteSizeInBytes(note)}
                    className="text-[10px] sm:text-xs"
                  />
                </div>
                {renderListActionButtons(note)}
              </div>
            </div>
          </div>
        ))}
      </motion.div>
      ) : (
    <motion.div key="grid" initial={{ opacity: 0, y: reduceMotion ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }} transition={viewTransition} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 md:gap-4">
      {sortedNotes.map((note) => (
        <div
          key={note.id}
          onClick={() => onSelectNote(note)}
          className={`group relative p-2.5 sm:p-3 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 cursor-pointer hover:shadow-lg transition-all duration-200 md:hover:scale-[1.02] min-h-[6rem] sm:min-h-[7rem] flex flex-col ${
            selectedNote?.id === note.id
              ? "ring-2 ring-blue-500 border-blue-300 dark:border-blue-600 shadow-lg"
              : "hover:border-gray-300 dark:hover:border-gray-600"
          }`}
        >
          {renderActionButtons(note)}

          {/* Title */}
          <div className="pr-10 sm:pr-16">
            <h3 className="font-semibold text-gray-900 dark:text-white text-xs sm:text-sm mb-1 sm:mb-1.5 overflow-hidden" style={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical'
            }}>
              {settings.privacyMode && settings.hideNotes ? maskText(note.title) : (isTitleEmpty(note.title) ? t("Без названия") : note.title)}
            </h3>
          </div>
          
          {/* Description - flexible space */}
          <div className="flex-1 mb-2 sm:mb-3">
            {note.description && (
              <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-400 overflow-hidden" style={{
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical'
              }}>
                {settings.privacyMode && settings.hideNotes ? maskText(note.description) : note.description}
              </p>
            )}
          </div>
          
          {/* Category, Tags and Date - fixed at bottom */}
          <div className="flex flex-wrap items-end justify-between mt-auto gap-1.5 sm:gap-2">
            <div className="flex min-w-0 max-w-full flex-wrap gap-1 min-h-[20px] sm:min-h-[24px] items-center">
              {renderCategoryBadge(note.category)}
              {/* Tags */}
              {note.tags?.slice(0, 2).map((tag, index) => (
                <span
                  key={index}
                  className="max-w-full break-words px-1.5 py-0.5 sm:px-2 sm:py-0.5 text-[9px] sm:text-[10px] font-medium rounded-md bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                >
                  {settings.privacyMode && settings.hideNotes ? maskText(tag) : tag}
                </span>
              ))}
            </div>
            <div className="flex items-center space-x-1 flex-shrink-0">
              <NoteSizeIndicator 
                sizeInBytes={calculateNoteSizeInBytes(note)}
                className="text-[9px] sm:text-[10px]"
              />
              <span className="text-[9px] sm:text-[10px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {settings.privacyMode && settings.hideNotes ? maskText(new Date(note.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric'
                })) : new Date(note.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric'
                })}
              </span>
            </div>
          </div>
        </div>
      ))}
    </motion.div>
      )}
    </AnimatePresence>
  )
}

export default NoteList

