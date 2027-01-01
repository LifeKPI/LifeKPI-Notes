import { useLanguage } from '../../i18n';
"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { X, Plus, Bold, Italic, Underline, List, ListOrdered, Link, Code, Image, Quote, Table, AlertTriangle, FileText, Eye, EyeOff, Highlighter, Undo2, Redo2, Palette, Maximize, Minimize } from 'lucide-react'
import MDEditor from "../../vendor/md-editor.js"
import type { Note } from "../../types/notes"
import NoteSizeIndicator from './NoteSizeIndicator'
import { 
  calculateNoteSizeInBytes, 
  isNoteSizeExceeded, 
  truncateTextToMaxSize, 
  MAX_NOTE_SIZE_BYTES 
} from '../../utils/noteSizeUtils'
import { isTitleEmpty } from '../../utils/noteTitleUtils'
import "../../styles/md-editor.css"

type NoteEditorProps = {
  note?: Note
  onSave: (note: Omit<Note, "id" | "createdAt" | "updatedAt" | "deleted" | "deletedAt">) => Promise<void>
  onClose: () => void
  onDelete?: (id: string) => void
  existingNotes: Note[]
  initialMode?: "view" | "edit"
  defaultCategory?: string
  availableCategories?: string[]
}

function NoteEditor({ note, onSave, onClose, onDelete, existingNotes, initialMode = "view", defaultCategory, availableCategories }: NoteEditorProps) {
  const { t, language } = useLanguage();
  const [formData, setFormData] = useState({
    title: note?.title || "",
    description: note?.description || "",
    content: note?.content || "",
    category: note?.category || defaultCategory || "Общее",
    tags: note?.tags || [],
    newTag: "",
  })
  const [titleError, setTitleError] = useState<string>("")
  const [isMobile, setIsMobile] = useState(false)
  const [noteSizeBytes, setNoteSizeBytes] = useState(0)
  const [isDragOver, setIsDragOver] = useState(false)
  const dragLeaveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [dragError, setDragError] = useState<string>("")
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isAnimating, setIsAnimating] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showCloseConfirmation, setShowCloseConfirmation] = useState(false)
  const [isPreviewMode, setIsPreviewMode] = useState(false)
  const [isFullscreenMode, setIsFullscreenMode] = useState(false)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [lastTextColor, setLastTextColor] = useState<string>("#ff0000")
  const [pendingCustomColor, setPendingCustomColor] = useState<string | null>(null)
  const colorPickerRef = useRef<HTMLDivElement | null>(null)

  // Keep the page behind the editor from creating viewport scrollbars while it is open.
  useEffect(() => {
    const elements = [document.documentElement, document.body]
    const previous = elements.map(element => ({
      element,
      x: element.style.getPropertyValue('overflow-x'),
      xPriority: element.style.getPropertyPriority('overflow-x'),
      y: element.style.getPropertyValue('overflow-y'),
      yPriority: element.style.getPropertyPriority('overflow-y'),
    }))

    elements.forEach(element => element.style.setProperty('overflow', 'hidden'))
    return () => {
      previous.forEach(({ element, x, xPriority, y, yPriority }) => {
        if (x) element.style.setProperty('overflow-x', x, xPriority)
        else element.style.removeProperty('overflow-x')
        if (y) element.style.setProperty('overflow-y', y, yPriority)
        else element.style.removeProperty('overflow-y')
      })
    }
  }, [])
  
  // Состояние для истории изменений (отмена/повтор)
  const [history, setHistory] = useState<typeof formData[]>([formData])
  const [historyIndex, setHistoryIndex] = useState(0)
  const [isUndoRedo, setIsUndoRedo] = useState(false)
  
  // Инициализация истории при загрузке заметки
  useEffect(() => {
    setHistory([formData])
    setHistoryIndex(0)
  }, [note?.id]) // Переинициализируем только при смене заметки

  // Автоматический фокус на textarea при переходе в полноэкранный режим
  useEffect(() => {
    if (isFullscreenMode && textareaRef.current) {
      // Небольшая задержка для завершения анимации перехода
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus()
        }
      }, 100)
    }
  }, [isFullscreenMode])
  const editorAreaRef = useRef<HTMLDivElement | null>(null)
  const [colorInfo, setColorInfo] = useState<{ visible: boolean; html: string; x: number; y: number }>({ visible: false, html: '', x: 0, y: 0 })
  const savedColorSelectionRef = useRef<{ start: number; end: number } | null>(null)
  
  // Функции для работы с историей изменений
  const addToHistory = (newFormData: typeof formData) => {
    if (isUndoRedo) return
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1)
      newHistory.push(newFormData)
      // Ограничиваем историю 50 записями
      if (newHistory.length > 50) {
        newHistory.shift()
        return newHistory
      }
      return newHistory
    })
    setHistoryIndex(prev => Math.min(prev + 1, 49))
  }

  const undo = () => {
    if (historyIndex > 0) {
      setIsUndoRedo(true)
      const newIndex = historyIndex - 1
      setHistoryIndex(newIndex)
      setFormData(history[newIndex])
      setTimeout(() => setIsUndoRedo(false), 100)
    }
  }

  const redo = () => {
    if (historyIndex < history.length - 1) {
      setIsUndoRedo(true)
      const newIndex = historyIndex + 1
      setHistoryIndex(newIndex)
      setFormData(history[newIndex])
      setTimeout(() => setIsUndoRedo(false), 100)
    }
  }

  const editorConfig = {
    textareaProps: {
      placeholder: t("Начните писать заметку..."),
      style: { fontSize: "inherit" }
    },
    previewOptions: {
      components: {
        ol: (props: any) => <ol {...props} style={{ listStyleType: "decimal" }} />,
        ul: (props: any) => <ul {...props} style={{ listStyleType: "disc" }} />,
      }
    },
    enableScroll: true,
    height: "100%",
    className: "w-full border-none shadow-none !bg-transparent"
  }

  // Функция для проверки, заполнил ли пользователь данные
  const hasUserData = () => {
    const originalTitle = note?.title || ""
    const originalDescription = note?.description || ""
    const originalContent = note?.content || ""
    const originalCategory = note?.category || defaultCategory || "Общее"
    const originalTags = note?.tags || []

    return (
      formData.title.trim() !== originalTitle ||
      (formData.description || "").trim() !== originalDescription ||
      formData.content.trim() !== originalContent ||
      formData.category !== originalCategory ||
      JSON.stringify(formData.tags.sort()) !== JSON.stringify(originalTags.sort())
    )
  }

  // Функция для плавного закрытия
  const handleClose = () => {
    setIsClosing(true);
    setTimeout(() => {
      onClose();
    }, 300); // Время анимации закрытия
  };

  // Функция для обработки попытки закрытия
  const handleCloseAttempt = () => {
    // Если пользователь заполнил данные, показываем предупреждение
    if (hasUserData()) {
      setShowCloseConfirmation(true);
    } else {
      handleClose();
    }
  };

  // Функции для подтверждения закрытия
  const handleConfirmClose = () => {
    setShowCloseConfirmation(false);
    handleClose();
  };

  const handleCancelClose = () => {
    setShowCloseConfirmation(false);
  };

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  // Анимация появления формы и фокус на textarea
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsAnimating(true);
      // Устанавливаем фокус на textarea после анимации появления
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
    }, 50); // Небольшая задержка для плавного появления
    
    return () => clearTimeout(timer);
  }, [])
  
  // Инициализация истории при загрузке заметки
  useEffect(() => {
    if (formData.content) {
      setHistory([formData.content])
      setHistoryIndex(0)
    }
  }, []) // Только при первом рендере

  // Обработка клавиши Escape для модального окна подтверждения
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showCloseConfirmation) {
        handleCancelClose();
      }
    };

    if (showCloseConfirmation) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [showCloseConfirmation]);

  // Закрытие по клавише Escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showCloseConfirmation) {
        if (isFullscreenMode) {
          setIsFullscreenMode(false);
        } else {
          handleCloseAttempt();
        }
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [showCloseConfirmation, hasUserData, isFullscreenMode])


  // Отслеживаем размер заметки
  useEffect(() => {
    const size = calculateNoteSizeInBytes({
      title: formData.title,
      content: formData.content,
      description: formData.description,
      category: formData.category,
      tags: formData.tags
    });
    setNoteSizeBytes(size);
  }, [formData.title, formData.content, formData.description, formData.category, formData.tags])

  const validateTitle = (title: string) => {
    // Если название пустое, это разрешено - будет автоматически присвоено "Без названия"
    if (isTitleEmpty(title)) {
      setTitleError("")
      return true
    }

    const isTitleExists = existingNotes.some(
      (existingNote) => existingNote.title.toLowerCase() === title.toLowerCase() && existingNote.id !== note?.id,
    )

    if (isTitleExists) {
      setTitleError("Заметка с таким названием уже существует")
      return false
    }

    setTitleError("")
    return true
  }

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTitle = e.target.value
    const newFormData = { ...formData, title: newTitle }
    setFormData(newFormData)
    validateTitle(newTitle)
    
    // Добавляем в историю только если это не отмена/повтор
    if (!isUndoRedo) {
      addToHistory(newFormData)
    }
  }

  const handleDescriptionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDescription = e.target.value
    const newFormData = { ...formData, description: newDescription }
    setFormData(newFormData)
    
    // Добавляем в историю только если это не отмена/повтор
    if (!isUndoRedo) {
      addToHistory(newFormData)
    }
  }

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCategory = e.target.value
    const newFormData = { ...formData, category: newCategory }
    setFormData(newFormData)
    
    // Добавляем в историю только если это не отмена/повтор
    if (!isUndoRedo) {
      addToHistory(newFormData)
    }
  }

  // Безопасное обновление контента с проверкой размера
  const handleContentChange = (newContent: string) => {
    const tempFormData = { ...formData, content: newContent };
    const newSize = calculateNoteSizeInBytes({
      title: tempFormData.title,
      content: tempFormData.content,
      description: tempFormData.description,
      category: tempFormData.category,
      tags: tempFormData.tags
    });

    let finalContent = newContent;
    
    // Если размер превышает лимит, обрезаем контент
    if (newSize > MAX_NOTE_SIZE_BYTES) {
      finalContent = truncateTextToMaxSize(newContent, MAX_NOTE_SIZE_BYTES - calculateNoteSizeInBytes({
        title: tempFormData.title,
        description: tempFormData.description,
        category: tempFormData.category,
        tags: tempFormData.tags
      }));
    }
    
    const newFormData = { ...formData, content: finalContent };
    setFormData(newFormData);
    
    // Добавляем в историю только если это не отмена/повтор
    if (!isUndoRedo) {
      addToHistory(newFormData);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Проверяем валидность названия (пустое название теперь разрешено)
    if (!validateTitle(formData.title)) {
      return
    }

    // Проверяем размер перед сохранением
    if (isNoteSizeExceeded(noteSizeBytes)) {
      alert(t('Заметка превышает максимальный размер. Пожалуйста, сократите содержимое.'));
      return;
    }

    setIsSaving(true);
    const { newTag, ...noteData } = formData
    
    try {
      await onSave(noteData);
      setIsClosing(true);
      setTimeout(() => onClose(), 200);
    } catch {
      setIsClosing(false);
      alert(t('Не удалось сохранить заметку. Проверьте доступное место в браузере и повторите попытку.'));
    } finally {
      setTimeout(() => {
        setIsSaving(false);
      }, 300);
    }
  }

  // Обработка горячих клавиш (Ctrl+Z, Ctrl+Y, Ctrl+Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Проверяем, что фокус на textarea
      const activeElement = document.activeElement;
      const isTextareaFocused = activeElement === textareaRef.current;
      
      if (!isTextareaFocused) return;
      
      // Используем e.code для работы с любой раскладкой клавиатуры
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        // Проверяем условия для сохранения
        if (!isNoteSizeExceeded(noteSizeBytes)) {
          // Создаем фейковый event для handleSubmit
          const fakeEvent = {
            preventDefault: () => {}
          } as React.FormEvent;
          handleSubmit(fakeEvent);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [noteSizeBytes, handleSubmit, historyIndex, history])

  // Глобальная обработка Ctrl+Z/Ctrl+Y для всего редактора (независимо от фокуса)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Проверяем, что мы находимся в редакторе заметок
      const editorElement = document.querySelector('[data-note-editor]');
      if (!editorElement || !editorElement.contains(document.activeElement)) {
        return;
      }
      
      // Используем e.code для работы с любой раскладкой клавиатуры
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) {
        e.preventDefault();
        redo();
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, [undo, redo])

  const addTag = () => {
    if (formData.newTag && !formData.tags.includes(formData.newTag)) {
      const newFormData = {
        ...formData,
        tags: [...formData.tags, formData.newTag],
        newTag: "",
      }
      setFormData(newFormData)
      
      // Добавляем в историю только если это не отмена/повтор
      if (!isUndoRedo) {
        addToHistory(newFormData)
      }
    }
  }

  const removeTag = (tagToRemove: string) => {
    const newFormData = {
      ...formData,
      tags: formData.tags.filter((tag) => tag !== tagToRemove),
    }
    setFormData(newFormData)
    
    // Добавляем в историю только если это не отмена/повтор
    if (!isUndoRedo) {
      addToHistory(newFormData)
    }
  }

  // Функции форматирования для кастомной панели
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const insertFormatting = (prefix: string, suffix: string = '') => {
    const textarea = textareaRef.current
    if (!textarea) return

    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = formData.content.substring(start, end)
    const beforeText = formData.content.substring(0, start)
    const afterText = formData.content.substring(end)
    
    const newText = beforeText + prefix + selectedText + suffix + afterText
    const newFormData = { ...formData, content: newText }
    setFormData(newFormData)
    
    // Добавляем в историю только если это не отмена/повтор
    if (!isUndoRedo) {
      addToHistory(newFormData)
    }
    
    setTimeout(() => {
      textarea.focus()
      const newCursorPos = start + prefix.length + selectedText.length + suffix.length
      textarea.setSelectionRange(newCursorPos, newCursorPos)
    }, 0)
  }

  // Вставка форматирования по конкретному диапазону (используется при закрытии палитры)
  const insertFormattingAtRange = (prefix: string, suffix: string = '', range?: { start: number; end: number } | null) => {
    const textarea = textareaRef.current
    if (!textarea) return
    
    // Используем актуальное значение из textarea, если выделение не передано
    let selection = range || savedColorSelectionRef.current
    
    // Если выделение не сохранено, пытаемся получить текущее из textarea
    if (!selection) {
      const start = textarea.selectionStart
      const end = textarea.selectionEnd
      if (start !== end) {
        selection = { start, end }
      } else {
        console.log('No selection found, using insertFormatting instead')
        return insertFormatting(prefix, suffix)
      }
    }
    
    const content = textarea.value || formData.content
    
    console.log('insertFormattingAtRange called with:', { prefix, suffix, range, selection, contentLength: content.length })
    
    const start = Math.max(0, Math.min(selection.start, content.length))
    const end = Math.max(start, Math.min(selection.end, content.length))
    const selectedText = content.substring(start, end)
    
    // Если нет выделенного текста, вставляем форматирование в позицию курсора
    if (selectedText.length === 0) {
      const beforeText = content.substring(0, start)
      const afterText = content.substring(end)
      const newText = beforeText + prefix + suffix + afterText
      
      const newFormData = { ...formData, content: newText }
      setFormData(newFormData)
      
      if (!isUndoRedo) {
        addToHistory(newFormData)
      }
      
      setTimeout(() => {
        if (textareaRef.current) {
          const newCursorPos = start + prefix.length
          textareaRef.current.focus()
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos)
        }
      }, 0)
      return
    }
    
    const beforeText = content.substring(0, start)
    const afterText = content.substring(end)
    const newText = beforeText + prefix + selectedText + suffix + afterText
    
    console.log('Applying color formatting:', { start, end, selectedText, beforeText: beforeText.length, afterText: afterText.length })
    
    const newFormData = { ...formData, content: newText }
    setFormData(newFormData)
    
    // Обновляем textarea напрямую для немедленного отображения изменений
    textarea.value = newText
    
    // Добавляем в историю только если это не отмена/повтор
    if (!isUndoRedo) {
      addToHistory(newFormData)
    }
    
    // Обновляем позицию курсора после вставки
    setTimeout(() => {
      if (textareaRef.current) {
        const newCursorPos = start + prefix.length + selectedText.length + suffix.length
        textareaRef.current.focus()
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos)
      }
    }, 0)
  }

  const formatBold = () => insertFormatting('**', '**')
  const formatItalic = () => insertFormatting('*', '*')
  const formatUnderline = () => insertFormatting('<u>', '</u>')
  const formatHighlight = () => insertFormatting('<mark>', '</mark>')
  const formatColor = (hex: string, range?: { start: number; end: number } | null) => {
    console.log('formatColor called with:', { hex, range, savedSelection: savedColorSelectionRef.current })
    setLastTextColor(hex)
    insertFormattingAtRange(`<span style="color:${hex}">`, '</span>', range)
  }
  const formatStrikethrough = () => insertFormatting('~~', '~~')
  const formatH1 = () => insertFormatting('# ')
  const formatH2 = () => insertFormatting('## ')
  const formatH3 = () => insertFormatting('### ')
  const formatBulletList = () => insertFormatting('\n- ')
  const formatNumberedList = () => insertFormatting('\n1. ')
  const formatCheckList = () => insertFormatting('\n- [ ] ')
  const formatLink = () => insertFormatting('[', '](url)')
  const formatCode = () => insertFormatting('`', '`')
  const formatCodeBlock = () => insertFormatting('\n```\n', '\n```\n')
  const formatImage = () => insertFormatting('![', '](image-url)')
  const formatQuote = () => insertFormatting('\n> ')
  const formatTable = () => insertFormatting(language === 'en'
    ? '\n| Heading 1 | Heading 2 |\n|-----------|-----------|\n| Cell 1    | Cell 2    |\n'
    : '\n| Заголовок 1 | Заголовок 2 |\n|-------------|-------------|\n| Ячейка 1    | Ячейка 2    |\n')
  const formatHorizontalRule = () => insertFormatting('\n---\n')



  // Drag & Drop handlers for MD files
  // Автопродолжение списков и чеклистов по Enter + обработка отмены/повтора
  const handleContentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Обработка Ctrl+Z (отмена) и Ctrl+Y (повтор) - используем e.code для работы с любой раскладкой
    if (e.ctrlKey && e.code === 'KeyZ' && !e.shiftKey) {
      e.preventDefault();
      undo();
      return;
    }
    if ((e.ctrlKey && e.code === 'KeyY') || (e.ctrlKey && e.shiftKey && e.code === 'KeyZ')) {
      e.preventDefault();
      redo();
      return;
    }
    
    if (e.key !== 'Enter' || e.shiftKey) return;
    const textarea = textareaRef.current;
    if (!textarea) return;

    const value = textarea.value;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = value.indexOf('\n', start);
    const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;
    const currentLine = value.slice(lineStart, lineEnd);

    const indentMatch = currentLine.match(/^\s*/);
    const indent = indentMatch ? indentMatch[0] : '';

    const checklistMatch = currentLine.match(/^\s*([*+-])\s*\[([ xX])\]\s+(.*)/);
    const orderedMatch = currentLine.match(/^\s*(\d+)[\.)]\s+(.*)/);
    const unorderedMatch = currentLine.match(/^\s*([*+-])\s+(.*)/);

    const afterMarker = (() => {
      if (checklistMatch) return checklistMatch[3] || '';
      if (orderedMatch) return orderedMatch[2] || '';
      if (unorderedMatch) return unorderedMatch[2] || '';
      return '';
    })();

    if (!checklistMatch && !orderedMatch && !unorderedMatch) return;

    e.preventDefault();

    // Пустой элемент — выходим из списка
    if (afterMarker.trim().length === 0) {
      const newValue = value.slice(0, start) + '\n' + value.slice(end);
      handleContentChange(newValue);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          const pos = start + 1;
          textareaRef.current.selectionStart = pos;
          textareaRef.current.selectionEnd = pos;
        }
      });
      return;
    }

    let nextMarker = '';
    if (checklistMatch) {
      const bullet = checklistMatch[1] || '-';
      nextMarker = `${indent}${bullet} [ ] `;
    } else if (orderedMatch) {
      const num = parseInt(orderedMatch[1], 10);
      nextMarker = `${indent}${num + 1}. `;
    } else if (unorderedMatch) {
      const bullet = unorderedMatch[1];
      nextMarker = `${indent}${bullet} `;
    }

    const insertText = '\n' + nextMarker;
    const newValue = value.slice(0, start) + insertText + value.slice(end);
    const newCaret = start + insertText.length;
    handleContentChange(newValue);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = newCaret;
        textareaRef.current.selectionEnd = newCaret;
      }
    });
  }
  // Хелпер закрытия палитры с опциональным применением отложенного кастомного цвета
  const closeColorPalette = (applyPending: boolean) => {
    setShowColorPicker(false)
    if (applyPending && pendingCustomColor) {
      formatColor(pendingCustomColor, savedColorSelectionRef.current)
      setPendingCustomColor(null)
    }
    savedColorSelectionRef.current = null
  }

  // Закрытие палитры по клику вне её (только для десктопа).
  // На мобильных отдельное модальное окно управляет закрытием само.
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (isMobile) return
      if (showColorPicker && colorPickerRef.current && !colorPickerRef.current.contains(e.target as Node)) {
        closeColorPalette(true)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showColorPicker, isMobile])

  // Показ/скрытие информации о цветном фрагменте по клику
  const handleTextareaClick = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    const textarea = textareaRef.current
    if (!textarea) return
    const pos = textarea.selectionStart
    const value = textarea.value

    const openIdx = value.lastIndexOf('<span style="color:', pos)
    const closeIdx = value.indexOf('</span>', pos)
    if (openIdx !== -1 && closeIdx !== -1) {
      const tagEnd = value.indexOf('>', openIdx)
      if (tagEnd !== -1 && pos >= tagEnd + 1 && pos <= closeIdx) {
        // Извлекаем цвет
        const colorStart = value.indexOf('color:', openIdx) + 'color:'.length
        const colorEndQuote = value.indexOf('"', colorStart)
        const colorHex = value.slice(colorStart, colorEndQuote)
        const innerText = value.slice(tagEnd + 1, closeIdx)
        const html = `<span style="color:${colorHex}">${innerText}</span>`
        // Позиция поповера — рядом с точкой клика
        const bounds = editorAreaRef.current?.getBoundingClientRect()
        const x = e.clientX - (bounds?.left || 0)
        const y = e.clientY - (bounds?.top || 0)
        setColorInfo({ visible: true, html, x, y })
        return
      }
    }
    // Если не внутри цветного тега — скрываем
    setColorInfo(prev => ({ ...prev, visible: false }))
  }

  useEffect(() => {
    const hideOnOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        colorPickerRef.current && colorPickerRef.current.contains(target)
      ) return
      // Любой клик вне активного поповера — скрыть
      setColorInfo(prev => ({ ...prev, visible: false }))
    }
    document.addEventListener('mousedown', hideOnOutside)
    return () => document.removeEventListener('mousedown', hideOnOutside)
  }, [])
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      const hasMdFile = files.some(file => file.name.toLowerCase().endsWith('.md'))
      if (hasMdFile) {
        setIsDragOver(true)
        setDragError("")
      } else {
        setIsDragOver(false)
        setDragError("Поддерживается только .md формат")
      }
    } else {
      setIsDragOver(true)
      setDragError("")
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    // Проверяем, что курсор действительно покинул контейнер, а не просто перешел на дочерний элемент
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX
    const y = e.clientY
    
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      setIsDragOver(false)
      setDragError("")
    }
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)

    const files = Array.from(e.dataTransfer.files)
    const mdFile = files.find(file => file.name.toLowerCase().endsWith('.md'))

    if (!mdFile) {
      setDragError("Поддерживается только .md формат")
      setTimeout(() => setDragError(""), 3000)
      return
    }

    setDragError("")
    setIsLoading(true)
    setUploadProgress(0)

    // Симуляция прогресса загрузки
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval)
          return prev
        }
        return prev + Math.random() * 20
      })
    }, 100)

    try {
      const text = await mdFile.text()
      
      // Завершаем прогресс
      setUploadProgress(100)
      
      // Небольшая задержка для показа 100%
      setTimeout(() => {
        setFormData(prev => ({
          ...prev,
          content: text
        }))
        setIsLoading(false)
        setUploadProgress(0)
      }, 300)
      
    } catch (error) {
      console.error('Error reading MD file:', error)
      clearInterval(progressInterval)
      setDragError("Ошибка при чтении файла")
      setTimeout(() => setDragError(""), 3000)
      setIsLoading(false)
      setUploadProgress(0)
    }
  }



  // Return compact editor interface with full MDEditor functionality
    return (
    <div 
      data-note-editor
      className={`fixed inset-0 bg-black flex items-center justify-center p-4 z-[60] transition-colors duration-300 ease-out ${
        isAnimating && !isClosing ? 'bg-opacity-50' : 'bg-opacity-0'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleCloseAttempt();
        }
      }}
    >
      <div className={`bg-white dark:bg-gray-800 shadow-lg w-full flex flex-col transition-[opacity,transform] duration-300 ease-out transform md-editor-mobile ${
        isFullscreenMode 
          ? 'fixed inset-0 rounded-none max-w-none max-h-none z-[70]' 
          : 'rounded-xl max-w-4xl max-h-[90vh]'
      } ${
        isAnimating && !isClosing 
          ? 'translate-y-0 scale-100 opacity-100' 
          : isClosing
            ? 'translate-y-4 scale-95 opacity-0'
            : '-translate-y-4 scale-95 opacity-0'
      }`}>
        {/* Header */}
        <div className={`flex flex-col p-4 sm:p-5 md:p-6 border-b border-gray-200 dark:border-gray-700 transition-all duration-500 ease-out transform ${
          isAnimating && !isClosing ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}>
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-3 flex-1 min-w-0 relative">
              {isPreviewMode ? (
                <h1 className="flex-1 min-w-0 text-base sm:text-lg md:text-xl font-semibold text-gray-900 dark:text-white truncate">
                  {isTitleEmpty(formData.title) ? t("Без названия") : formData.title}
                </h1>
              ) : (
                <>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={handleTitleChange}
                    placeholder={t("Введите название")}
                    maxLength={50}
                    className="flex-1 min-w-0 text-base sm:text-lg md:text-xl font-semibold bg-transparent border-0 focus:outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                  />
                  {titleError && <p className="text-red-500 text-xs sm:text-sm absolute top-full left-0 mt-1 z-10 bg-white dark:bg-gray-800 px-2 py-1 rounded shadow">{t(titleError)}</p>}
                </>
              )}
              <div className="flex items-center space-x-2 flex-shrink-0">
              <button 
                onClick={() => setIsPreviewMode(!isPreviewMode)} 
                className={`p-2 rounded-lg transition-colors ${
                  isPreviewMode 
                    ? 'bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400' 
                    : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
                title={isPreviewMode ? t("Вернуться к редактированию") : t("Предпросмотр заметки")}
              >
                {isPreviewMode ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
              <button 
                onClick={() => setIsFullscreenMode(!isFullscreenMode)} 
                className={`p-2 rounded-lg transition-colors ${
                  isFullscreenMode 
                    ? 'bg-green-100 dark:bg-green-900 text-green-600 dark:text-green-400' 
                    : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
                title={isFullscreenMode ? t("Выйти из полноэкранного режима") : t("Полноэкранный режим")}
              >
                {isFullscreenMode ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </div>
          </div>
          {/* Краткое описание */}
          {!isPreviewMode && (
            <div className="mt-1">
              <input
                type="text"
                value={formData.description || ""}
                onChange={handleDescriptionChange}
                placeholder={t("Краткое описание (необязательно)")}
                maxLength={80}
                className="w-full px-0 py-1 text-sm bg-transparent border-0 focus:outline-none text-gray-600 dark:text-gray-300 placeholder-gray-400 dark:placeholder-gray-500"
              />
            </div>
          )}
        </div>

        {/* Form or Preview */}
        {isPreviewMode ? (
          /* Preview Mode - Compact Note Viewer */
          <div className={`flex-1 overflow-y-auto custom-scrollbar transition-all duration-500 ease-out transform ${
            isAnimating && !isClosing ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}>
            <div className="p-3 sm:p-4 md:p-6">
              {/* Note Title теперь в header'е, здесь только индикатор размера */}
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-end gap-3 sm:gap-4 mb-3 sm:mb-4">
                {/* Индикатор размера заметки */}
                <NoteSizeIndicator 
                  sizeInBytes={noteSizeBytes}
                  className="self-start sm:mt-2"
                />
              </div>
              
              {/* Note Description */}
              {formData.description && (
                <p className="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-300 mb-4 sm:mb-6 break-words overflow-wrap-anywhere">
                  {formData.description}
                </p>
              )}
              
              {/* Note Content */}
              <div className="prose prose-sm sm:prose-base md:prose-lg max-w-none dark:prose-invert text-gray-900 dark:text-white">
                <MDEditor.Markdown 
                  source={formData.content || "*Заметка пуста - переключитесь в режим редактирования, чтобы добавить содержимое*"} 
                />
              </div>
              
              {/* Note Metadata - Footer */}
              <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-gray-200 dark:border-gray-600">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
                  <div className="flex items-center flex-wrap gap-2 sm:gap-4">
                    <span className="px-2 sm:px-3 py-0.5 sm:py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 text-xs sm:text-sm rounded-full">
                      {formData.category}
                    </span>
                    {formData.tags && formData.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 sm:gap-2">
                        {formData.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-xs font-medium rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap self-start sm:self-auto">
                    {note ? (
                      new Date(note.updatedAt).toLocaleDateString(language === 'en' ? 'en-US' : 'ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                    ) : (
                      t("Новая заметка")
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Edit Mode - Full Form */
          <form onSubmit={handleSubmit} className={`flex-1 overflow-y-auto custom-scrollbar px-3 sm:px-4 md:px-6 pb-3 sm:pb-4 md:pb-6 space-y-3 sm:space-y-4 transition-all duration-500 ease-out transform ${
            isAnimating && !isClosing ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}>
          {/* Title - скрыто, так как отображается в header */}
          <div className="hidden">
            <input
              type="text"
              value={formData.title}
              onChange={handleTitleChange}
              placeholder={t("Заголовок заметки")}
              maxLength={50}
              className="w-full px-0 py-1.5 sm:py-2 text-base sm:text-lg md:text-xl font-semibold bg-transparent border-0 border-b border-gray-200 dark:border-gray-600 focus:outline-none focus:border-blue-500 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
            />
            {titleError && <p className="text-red-500 text-xs sm:text-sm mt-1">{t(titleError)}</p>}
          </div>

          {/* Description - скрыто */}
          <div className="hidden">
            <input
              type="text"
              value={formData.description || ""}
              onChange={handleDescriptionChange}
              placeholder={t("Краткое описание заметки")}
              maxLength={80}
              className="w-full px-0 py-1.5 sm:py-2 text-xs sm:text-sm bg-transparent border-0 border-b border-gray-200 dark:border-gray-600 focus:outline-none focus:border-blue-500 text-gray-600 dark:text-gray-300 placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>

          {/* Custom Toolbar */}
          <div 
            className="rounded-lg overflow-hidden sticky top-0 z-20 bg-white dark:bg-gray-800 w-full"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            ref={editorAreaRef}
          >
            {/* Toolbar */}
            <div className={`bg-gray-50 dark:bg-gray-700 overflow-x-auto no-scrollbar md:overflow-x-visible ${
              isDragOver 
                ? 'border-b-0'
                : dragError
                ? 'border-b-0'
                : 'border-b border-b-gray-300 dark:border-b-gray-600'
            }`}>
              <div className="flex items-center justify-start w-full">
                {/* Кнопки отмены и повтора */}
                <button 
                  type="button" 
                  onClick={undo} 
                  disabled={historyIndex <= 0}
                  className={`p-1 sm:p-1.5 rounded text-gray-700 dark:text-gray-300 mr-0.5 sm:mr-1 ${
                    historyIndex <= 0 
                      ? 'opacity-50 cursor-not-allowed' 
                      : 'hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`} 
                  title={t("Отменить (Ctrl+Z)")}
                >
                  <Undo2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button 
                  type="button" 
                  onClick={redo} 
                  disabled={historyIndex >= history.length - 1}
                  className={`p-1 sm:p-1.5 rounded text-gray-700 dark:text-gray-300 mr-0.5 sm:mr-1 ${
                    historyIndex >= history.length - 1 
                      ? 'opacity-50 cursor-not-allowed' 
                      : 'hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`} 
                  title={t("Повторить (Ctrl+Y)")}
                >
                  <Redo2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                
                <div className="w-px h-5 sm:h-6 bg-gray-300 dark:bg-gray-500 mx-0.5 sm:mx-1"></div>
                
                <button type="button" onClick={formatBold} className="p-1 sm:p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-0.5 sm:mr-1" title={t("Жирный")}>
                  <Bold className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button type="button" onClick={formatItalic} className="p-1 sm:p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-0.5 sm:mr-1" title={t("Курсив")}>
                  <Italic className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button type="button" onClick={formatUnderline} className="p-1 sm:p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-0.5 sm:mr-1" title={t("Подчеркивание")}>
                  <Underline className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button type="button" onClick={formatHighlight} className="p-1 sm:p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-0.5 sm:mr-1" title={t("Выделение")}>
                  <Highlighter className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              {/* Выбор цвета текста: кнопка A с цветной линией и меню */}
              <div className="relative mr-0.5 sm:mr-1" ref={colorPickerRef}>
                <button type="button" onPointerDown={() => {
                  // Сохраняем выделение ДО потери фокуса кнопкой (важно для мобильных)
                  const ta = textareaRef.current
                  if (ta) {
                    savedColorSelectionRef.current = { start: ta.selectionStart, end: ta.selectionEnd }
                    console.log('💾 Saved selection onPointerDown:', savedColorSelectionRef.current)
                  }
                }} onClick={() => {
                  if (showColorPicker) {
                    closeColorPalette(true)
                  } else {
                    // Сохраняем текущий диапазон выделения до открытия палитры
                    const ta = textareaRef.current
                    if (ta) {
                      // Уточняем сохранённое ранее выделение (если вдруг пусто)
                      if (!savedColorSelectionRef.current) {
                        savedColorSelectionRef.current = { start: ta.selectionStart, end: ta.selectionEnd }
                        console.log('📱 Saved selection onClick fallback:', savedColorSelectionRef.current)
                      }
                    }
                    setPendingCustomColor(null)
                    setShowColorPicker(true)
                  }
                }} className="p-1 sm:p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 flex items-center" title={t("Цвет текста")}>
                  <span className="relative inline-block leading-none text-xs sm:text-sm font-semibold" style={{ lineHeight: 1 }}>
                    A
                    <span className="absolute left-0 right-0 -bottom-[3px] h-[2px]" style={{ backgroundColor: lastTextColor }} />
                  </span>
                  <span className="ml-0.5 sm:ml-1 text-[8px] sm:text-[10px]">▾</span>
                </button>
                {/* Десктопная палитра */}
                {showColorPicker && (
                  <div className="hidden md:block absolute z-50 top-full mt-1 p-2 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 w-56 right-0">
                       <div className="text-xs text-gray-500 dark:text-gray-400 mb-1 px-1">{t("Цвет текста")}</div>
                       <div className="grid grid-cols-8 gap-1">
                         {[
                           '#000000','#666666','#999999','#cccccc','#ffffff','#ff0000','#ff6b00','#ffd400',
                           '#00a82d','#00b8d9','#2684ff','#6554c0','#8f3985','#c23a3a','#c792ea','#4fd1c5'
                         ].map((c) => (
                           <button key={c} type="button" className="w-5 h-5 rounded border border-gray-200 dark:border-gray-600" style={{ backgroundColor: c }} onClick={() => { 
                             // Сохраняем выделение перед применением цвета
                             const ta = textareaRef.current;
                             const selection = savedColorSelectionRef.current || (ta ? { start: ta.selectionStart, end: ta.selectionEnd } : null);
                             setPendingCustomColor(null); 
                             formatColor(c, selection); 
                             setShowColorPicker(false); 
                             // Очищаем после небольшой задержки, чтобы функция успела использовать выделение
                             setTimeout(() => {
                               savedColorSelectionRef.current = null;
                             }, 100);
                           }} />
                         ))}
                       </div>
                   </div>
                )}
              </div>
                <button type="button" onClick={formatStrikethrough} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Зачеркивание")}>
                  <span className="text-sm font-bold">S</span>
                </button>
                
                <div className="w-px h-6 bg-gray-300 dark:bg-gray-500 mx-1"></div>
                
                <button type="button" onClick={formatH1} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Заголовок 1")}>
                  <span className="text-sm font-bold">H1</span>
                </button>
                <button type="button" onClick={formatH2} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Заголовок 2")}>
                  <span className="text-sm font-bold">H2</span>
                </button>
                <button type="button" onClick={formatH3} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Заголовок 3")}>
                  <span className="text-sm font-bold">H3</span>
                  </button>
                
                <div className="w-px h-6 bg-gray-300 dark:bg-gray-500 mx-1"></div>
                
                <button type="button" onClick={formatBulletList} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Маркированный список")}>
                  <List className="w-4 h-4" />
                </button>
                <button type="button" onClick={formatNumberedList} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Нумерованный список")}>
                  <ListOrdered className="w-4 h-4" />
                </button>
                <button type="button" onClick={formatCheckList} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Чек-лист")}>
                  <span className="text-sm">☑</span>
                </button>

                <div className="w-px h-6 bg-gray-300 dark:bg-gray-500 mx-1"></div>
                
                <button type="button" onClick={formatLink} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Ссылка")}>
                  <Link className="w-4 h-4" />
                </button>
                <button type="button" onClick={formatImage} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Изображение")}>
                  <Image className="w-4 h-4" />
                  </button>
                
                <div className="w-px h-6 bg-gray-300 dark:bg-gray-500 ml-1"></div>
                
                <button type="button" onClick={formatCode} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Код")}>
                  <Code className="w-4 h-4" />
                </button>
                <button type="button" onClick={formatCodeBlock} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Блок кода")}>
                  <span className="text-sm">{`{}`}</span>
                </button>
                <button type="button" onClick={formatQuote} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Цитата")}>
                  <Quote className="w-4 h-4" />
                </button>
                <button type="button" onClick={formatTable} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-1" title={t("Таблица")}>
                  <Table className="w-4 h-4" />
                </button>
                <button type="button" onClick={formatHorizontalRule} className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-gray-700 dark:text-gray-300 mr-4" title={t("Горизонтальная линия")}>
                  <span className="text-sm">—</span>
                </button>
              </div>
            </div>
          </div>

          {/* Content Textarea with Drag & Drop */}
          {!isPreviewMode && (
            <div 
              className="rounded-lg overflow-hidden"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
            <div className={`relative ${
              isDragOver 
                ? 'border-t-[3px] border-l-[3px] border-r-[3px] border-b-[3px] border-dashed border-blue-500 dark:border-blue-400 rounded-b-lg' 
                : dragError
                ? 'border-t-[3px] border-l-[3px] border-r-[3px] border-b-[3px] border-dashed border-red-500 dark:border-red-400 rounded-b-lg'
                : ''
            }`}>
              {isLoading && (
                <div className="absolute inset-0 bg-white dark:bg-gray-800 bg-opacity-95 flex flex-col items-center justify-center z-10">
                  <div className="w-64 max-w-xs">
                    {/* Progress Bar */}
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mb-2">
                      <div 
                        className="bg-blue-500 h-2 rounded-full transition-all duration-300 ease-out"
                        style={{ width: `${uploadProgress}%` }}
                      ></div>
                    </div>
                    {/* Progress Text */}
                    <div className="text-center text-sm text-gray-600 dark:text-gray-400">
                      {Math.round(uploadProgress)}%
          </div>
        </div>
          </div>
              )}
              
              {/* Drag & Drop Overlay */}
              {isDragOver && (
                <div className="absolute inset-0 bg-blue-50 dark:bg-blue-900/20 flex flex-col items-center justify-center z-20 backdrop-blur-sm">
                  <div className="flex flex-col items-center space-y-4 p-8">
                    <div className="w-16 h-16 bg-blue-500 dark:bg-blue-400 rounded-full flex items-center justify-center">
                      <FileText className="w-8 h-8 text-white" />
                    </div>
                    <div className="text-center">
                      <h3 className="text-lg font-medium text-blue-900 dark:text-blue-100 mb-2">
                        {t("Перетащите файл сюда")}
                      </h3>
                      <p className="text-sm text-blue-700 dark:text-blue-200">
                        {t("Поддерживаются файлы .md")}
                      </p>
                    </div>
                  </div>
                </div>
              )}
              
              <textarea
                ref={textareaRef}
                value={formData.content}
                onChange={(e) => handleContentChange(e.target.value)}
                onKeyDown={handleContentKeyDown}
                onClick={handleTextareaClick}
                placeholder={t("Начните писать заметку...")}
                className={`w-full ${isFullscreenMode ? 'min-h-[70vh] h-[70vh] md:min-h-[75vh] md:h-[75vh]' : 'h-64 sm:h-80 min-h-[16rem] sm:min-h-[20rem] max-h-[40rem] sm:max-h-[50rem]'} p-3 sm:p-4 bg-white dark:bg-gray-800 border-0 resize-y focus:outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 font-mono text-xs sm:text-sm leading-relaxed`}
              />
              {colorInfo.visible && (
                <div
                  className="absolute bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg rounded px-3 py-2 text-xs text-gray-700 dark:text-gray-300"
                  style={{ left: colorInfo.x + 8, top: colorInfo.y + 8, maxWidth: '18rem' }}
                >
                  <div className="mb-1 text-[10px] uppercase tracking-wide text-gray-400 dark:text-gray-500">HTML</div>
                  <pre className="whitespace-pre-wrap break-all m-0">{colorInfo.html}</pre>
                </div>
              )}
              {dragError && (
                <div className="absolute top-2 right-2 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 px-2 py-1 rounded text-xs font-medium">
                  {t(dragError)}
          </div>
              )}
            </div>
            </div>
          )}

          {/* Category and Tags */}
          { !isFullscreenMode && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 relative z-0">
            {/* Category */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 sm:mb-1.5">
                {t("Категория")}
              </label>
                <select
                  value={formData.category}
                  onChange={handleCategoryChange}
                className="w-full px-2 sm:px-2.5 py-1 sm:py-1.5 text-xs sm:text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {availableCategories ? (
                    availableCategories
                      .filter(cat => cat !== 'Все категории') // Исключаем "Все категории"
                      .map(category => (
                        <option key={category} value={category}>{t(category)}</option>
                      ))
                  ) : (
                    <>
                      <option value="Общее">{t('Общее')}</option>
                      <option value="Планирование">{t('Планирование')}</option>
                      <option value="Идеи">{t('Идеи')}</option>
                      <option value="Работа">{t('Работа')}</option>
                      <option value="Личное">{t('Личное')}</option>
                    </>
                  )}
                </select>
              </div>

            {/* Tags */}
            <div>
              <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 sm:mb-1.5">
                {t("Теги")}
              </label>
              <div className="flex gap-1.5 sm:gap-2">
                <input
                  type="text"
                  value={formData.newTag}
                  onChange={(e) => setFormData({ ...formData, newTag: e.target.value })}
                  placeholder={t("Добавить тег")}
                  className="flex-1 px-2 sm:px-2.5 py-1 sm:py-1.5 text-xs sm:text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onKeyPress={(e) => e.key === "Enter" && addTag()}
                />
                <button
                  type="button"
                  onClick={addTag}
                  disabled={!formData.newTag}
                  className="relative overflow-hidden rounded-lg shadow-md flex items-center justify-center hover:bg-blue-700 transition-opacity bg-[#4169FF] text-white z-0 font-medium px-2 sm:px-2.5 py-1 sm:py-1.5 disabled:opacity-50"
                >
                  <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                  <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5 relative z-10" />
                </button>
              </div>
              {formData.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-2">
                  {formData.tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-medium bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                    >
                      {tag}
                            <button
                              type="button"
                        onClick={() => removeTag(tag)}
                        className="ml-1 sm:ml-1.5 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
                            >
                        <X className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            </button>
                    </span>
                  ))}
                          </div>
              )}
                        </div>
                      </div>
          )}
          </form>
        )}

        {/* Footer - Only in Edit Mode */}
        {!isPreviewMode && (
            <div className={`p-4 border-t border-gray-200 dark:border-gray-700 transition-all duration-500 ease-out transform ${
            isAnimating && !isClosing ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}>
            <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Подсказки клавиш — только на десктопе */}
              {/* Индикатор размера заметки */}
              <div className="flex-1 min-w-0">
                <NoteSizeIndicator 
                  sizeInBytes={noteSizeBytes} 
                  showPercentage={true}
                  showProgressBar={true}
                  className="whitespace-nowrap"
                />
              </div>
            </div>
            <div className="flex gap-1.5 sm:gap-2 flex-shrink-0 justify-end">
                <button
                  type="button"
                onClick={handleCloseAttempt}
                className="notes-danger-hover inline-flex min-h-10 items-center px-3 py-1 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg text-sm"
                >
                  {t("Отмена")}
                </button>
                <button
                type="submit"
                  onClick={handleSubmit}
                disabled={!!titleError || isNoteSizeExceeded(noteSizeBytes) || isSaving}
                className={`relative overflow-hidden rounded-lg shadow-md flex items-center justify-center hover:bg-blue-700 transition-opacity bg-[#4169FF] text-white z-0 font-medium px-2 py-1 sm:px-2.5 sm:py-1.5 text-xs sm:text-sm max-w-full ${
                  titleError || isNoteSizeExceeded(noteSizeBytes) || isSaving ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                {isSaving ? (
                  <>
                    <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-1.5 sm:mr-2 border-2 border-white border-t-transparent rounded-full animate-spin relative z-10"></div>
                    <span className="relative z-10">{t("Сохранение...")}</span>
                  </>
                ) : (
                  <>
                    <span className="relative z-10">{t("Сохранить")}</span>
                  </>
                )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Мобильное окно выбора цвета */}
      {showColorPicker && (
        <div className="md:hidden fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]" onClick={() => {
          console.log('Mobile color picker closing, selection was:', savedColorSelectionRef.current);
          setShowColorPicker(false);
        }}>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-4 m-4 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{t("Цвет текста")}</h3>
              <button 
                onClick={() => {
                  console.log('Mobile color picker X button clicked, selection was:', savedColorSelectionRef.current);
                  setShowColorPicker(false);
                }}
                className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {[
                '#000000','#666666','#999999','#cccccc','#ffffff','#ff0000','#ff6b00','#ffd400',
                '#00a82d','#00b8d9','#2684ff','#6554c0','#8f3985','#c23a3a','#c792ea','#4fd1c5'
              ].map((c) => (
                <button 
                  key={c} 
                  type="button" 
                  className="w-12 h-12 rounded-lg border-2 border-gray-200 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500 transition-colors touch-manipulation" 
                  style={{ backgroundColor: c }} 
                  onClick={(e) => { 
                    e.preventDefault();
                    e.stopPropagation();
                    console.log('🎨 Mobile color button clicked:', c, 'Selection:', savedColorSelectionRef.current);
                    
                    // Проверяем, что у нас есть сохранённое выделение
                    if (savedColorSelectionRef.current) {
                      console.log('✅ Applying color with saved selection');
                      setPendingCustomColor(null); 
                      setLastTextColor(c);
                      formatColor(c, savedColorSelectionRef.current); 
                    } else {
                      console.log('❌ No saved selection, trying to apply color anyway');
                      formatColor(c, null);
                    }
                    
                    setShowColorPicker(false); 
                    savedColorSelectionRef.current = null;
                  }} 
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Модальное окно подтверждения закрытия */}
      {showCloseConfirmation && (
        <div 
          className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center p-4" 
          style={{ top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
          onClick={(e) => {
            e.stopPropagation()
            e.preventDefault()
          }}
          onMouseDown={(e) => {
            e.stopPropagation()
          }}
        >
          <div 
            role="alertdialog"
            className="bg-gray-50 dark:bg-gray-800 border-[0.5px] border-gray-200 dark:border-gray-700 fixed top-[50%] left-[50%] z-50 grid max-w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg shadow-2xl duration-200 animate-in fade-in zoom-in-95 sm:max-w-md w-fit"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col space-y-3 p-4 text-center sm:text-left">
              <h2 className="text-sm font-medium tracking-[0.01625rem] text-gray-900 dark:text-white">
                {t("Закрыть форму?")}
              </h2>
              <p className="text-xs leading-5 tracking-[0.00875rem] text-gray-600 dark:text-gray-400 max-w-72">
                {t("Все несохраненные данные будут потеряны")}
              </p>
            </div>
            <div className="border-t border-gray-200 dark:border-gray-700 flex flex-col-reverse p-4 pt-4 sm:flex-row sm:justify-end sm:space-x-4">
              <button
                onClick={handleCancelClose}
                className="relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold transition-colors disabled:pointer-events-none bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 shadow-sm outline-[0.5px] -outline-offset-1 outline-gray-300 dark:outline-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 min-h-8 p-2 text-sm leading-4 tracking-[0.00813rem] hover:bg-gray-200 dark:hover:bg-gray-600 mt-2 h-8 px-[0.625rem] sm:mt-0"
                type="button"
              >
                {t("Отмена")}
              </button>
              <button
                onClick={handleConfirmClose}
                className="relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold disabled:pointer-events-none bg-[#4169FF] text-white transition-opacity disabled:opacity-50 shadow-md min-h-8 p-2 text-sm leading-4 tracking-[0.00813rem] hover:bg-blue-700 h-8 px-[0.625rem]"
                type="button"
              >
                <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                <span className="relative z-10">{t("Закрыть")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default NoteEditor
