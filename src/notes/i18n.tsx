import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

type Language = 'ru' | 'en'
const storageKey = 'lifekpi-notes-language'
const english: Record<string, string> = {
  'Все категории': 'All categories', 'Избранное': 'Favorites', 'Архив': 'Archive',
  'Общее': 'General', 'Планирование': 'Planning', 'Идеи': 'Ideas', 'Работа': 'Work', 'Личное': 'Personal',
  'Категории': 'Categories', 'Категория': 'Category', 'Фильтры': 'Filters',
  'Нет заметок': 'No notes yet', 'Корзина пуста': 'Trash is empty', 'Корзина': 'Trash', 'Заметки': 'Notes',
  'Все заметки': 'All notes', 'Создать заметку': 'Create note', 'Создать': 'Create',
  'Поиск в корзине': 'Search trash', 'Поиск заметок': 'Search notes',
  'Поиск в корзине...': 'Search trash...', 'Поиск заметок...': 'Search notes...',
  'Вернуться к заметкам': 'Back to notes', 'Открыть корзину': 'Open trash',
  '← Назад к заметкам': '← Back to notes', '← Назад': '← Back', 'Назад к заметкам': 'Back to notes',
  'Скрыть поиск': 'Hide search', 'Показать поиск': 'Show search', 'Скрыть категории': 'Hide categories', 'Показать категории': 'Show categories',
  'Закрепить': 'Pin', 'Открепить': 'Unpin', 'Еще': 'More', 'Ещё': 'More',
  'Редактировать': 'Edit', 'Редактировать заметку': 'Edit note', 'Дублировать': 'Duplicate',
  'Архивировать': 'Archive', 'Архивировать заметку': 'Archive note', 'Извлечь из архива': 'Unarchive',
  'Восстановить': 'Restore', 'Восстановить заметку': 'Restore note', 'Удалить': 'Delete',
  'Удалить заметку': 'Delete note', 'Удалить навсегда': 'Delete permanently', 'Удалить все': 'Delete all',
  'Удалить все заметки навсегда': 'Permanently delete all notes', 'Добавить в избранное': 'Add to favorites', 'Убрать из избранного': 'Remove from favorites',
  'Без названия': 'Untitled', 'Заметка пуста': 'Note is empty', 'Новая заметка': 'New note',
  'Закрепленные заметки': 'Pinned notes', 'Вид плиток': 'Grid view', 'Вид списка': 'List view', 'Показать:': 'Show:',
  'Количество заметок': 'Number of notes', 'заметок': 'notes', 'заметка': 'note', 'заметки': 'notes',
  'копия': 'copy',
  'Отмена': 'Cancel', 'Сохранить': 'Save', 'Сохранение...': 'Saving...', 'Закрыть': 'Close', 'Подтвердить': 'Confirm',
  'Закрыть форму?': 'Close editor?', 'Все несохраненные данные будут потеряны': 'All unsaved changes will be lost',
  'Введите название': 'Enter a title', 'Введите название...': 'Enter a name...', 'Заголовок заметки': 'Note title',
  'Краткое описание (необязательно)': 'Short description (optional)', 'Краткое описание заметки': 'Short note description',
  'Начните писать заметку...': 'Start writing your note...', 'Теги': 'Tags', 'Добавить тег': 'Add tag',
  'Вернуться к редактированию': 'Back to editing', 'Предпросмотр заметки': 'Preview note',
  'Выйти из полноэкранного режима': 'Exit full screen', 'Полноэкранный режим': 'Full screen',
  'Отменить (Ctrl+Z)': 'Undo (Ctrl+Z)', 'Повторить (Ctrl+Y)': 'Redo (Ctrl+Y)', 'Жирный': 'Bold', 'Курсив': 'Italic',
  'Подчеркивание': 'Underline', 'Выделение': 'Highlight', 'Цвет текста': 'Text color', 'Зачеркивание': 'Strikethrough',
  'Заголовок 1': 'Heading 1', 'Заголовок 2': 'Heading 2', 'Заголовок 3': 'Heading 3',
  'Маркированный список': 'Bulleted list', 'Нумерованный список': 'Numbered list', 'Чек-лист': 'Checklist',
  'Ссылка': 'Link', 'Изображение': 'Image', 'Код': 'Code', 'Блок кода': 'Code block', 'Цитата': 'Quote',
  'Таблица': 'Table', 'Горизонтальная линия': 'Horizontal line', 'Перетащите файл сюда': 'Drop a file here',
  'Поддерживаются файлы .md': '.md files are supported',
  '*Заметка пуста - переключитесь в режим редактирования, чтобы добавить содержимое*': '*This note is empty. Switch to edit mode to add content.*',
  'Создать категорию': 'Create category', 'Создать новую категорию': 'Create a category', 'Редактировать категорию': 'Edit category',
  'Удалить категорию': 'Delete category', 'Удалить категорию?': 'Delete category?',
  'Название категории': 'Category name', 'Выберите иконку': 'Choose an icon', 'Выберите цвет': 'Choose a color',
  'Кастомный цвет': 'Custom color', 'Предварительный просмотр': 'Preview', 'Сохранить изменения': 'Save changes', 'Выбрать': 'Select',
  'Название категории не может быть пустым': 'Category name cannot be empty',
  'Это системная категория, выберите другое название': 'This name is reserved. Choose another name',
  'Категория с таким названием уже существует': 'A category with this name already exists',
  'Заметка с таким названием уже существует': 'A note with this title already exists',
  'Заметка превышает максимальный размер. Пожалуйста, сократите содержимое.': 'The note is too large. Please shorten its contents.',
  'Не удалось сохранить заметку. Проверьте доступное место в браузере и повторите попытку.': 'Could not save the note. Check your browser storage and try again.',
  'Поддерживается только .md формат': 'Only .md files are supported', 'Ошибка при чтении файла': 'Could not read the file',
  'Ошибка при загрузке заметок': 'Could not load notes', 'Ошибка при удалении заметок': 'Could not delete notes',
  'Ошибка при удалении категории': 'Could not delete category', 'Заметка удалена навсегда': 'Note permanently deleted',
  'Все заметки удалены навсегда': 'All notes permanently deleted', 'Превышен лимит!': 'Size limit exceeded!', 'Близко к лимиту': 'Approaching size limit',
  'Удалить все заметки?': 'Delete all notes?', 'Вы уверены, что хотите удалить все заметки из корзины навсегда?': 'Permanently delete all notes in the trash?',
  '⚠️ Это действие нельзя отменить': '⚠️ This action cannot be undone',
  'Удалить заметку навсегда?': 'Permanently delete note?', 'Удалить заметку?': 'Delete note?',
  'Вы действительно хотите удалить заметку навсегда? Это действие нельзя отменить.': 'Permanently delete this note? This cannot be undone.',
  'Заметка будет перемещена в корзину. Вы можете восстановить её позже.': 'The note will be moved to the trash. You can restore it later.',
}

type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (text: string) => string }
const LanguageContext = createContext<LanguageContextValue>({ language: 'ru', setLanguage: () => {}, t: (text) => text })

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setState] = useState<Language>(() => {
    const urlLanguage = new URLSearchParams(location.search).get('lang')
    if (urlLanguage === 'ru' || urlLanguage === 'en') return urlLanguage
    try { return localStorage.getItem(storageKey) === 'en' ? 'en' : 'ru' } catch { return 'ru' }
  })
  const setLanguage = (next: Language) => {
    setState(next)
    try { localStorage.setItem(storageKey, next) } catch { /* browser storage can be unavailable */ }
    const url = new URL(location.href)
    if (next === 'en') url.searchParams.set('lang', 'en')
    else url.searchParams.delete('lang')
    history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`)
  }
  useEffect(() => {
    document.documentElement.lang = language
    document.title = language === 'en' ? 'Notes - LifeKPI' : 'Заметки - LifeKPI'
  }, [language])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey && (event.newValue === 'en' || event.newValue === 'ru')) {
        setState(event.newValue)
        const url = new URL(location.href)
        if (event.newValue === 'en') url.searchParams.set('lang', 'en')
        else url.searchParams.delete('lang')
        history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`)
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  return <LanguageContext.Provider value={{ language, setLanguage, t: (text) => language === 'en' ? english[text] ?? text : text }}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => useContext(LanguageContext)

export function formatNotesCount(count: number, language: Language) {
  if (language === 'en') return `${count} ${count === 1 ? 'note' : 'notes'}`
  const form = new Intl.PluralRules('ru').select(count)
  return `${count} ${form === 'one' ? 'заметка' : form === 'few' ? 'заметки' : 'заметок'}`
}
