/**
 * Генерирует уникальное название для заметки на основе существующих заметок
 * @param existingNotes - массив существующих заметок
 * @param baseTitle - базовое название (по умолчанию "Без названия")
 * @param excludeNoteId - ID заметки, которую нужно исключить из проверки (для редактирования)
 * @returns уникальное название
 */
export function generateUniqueNoteTitle(
  existingNotes: Array<{ title: string; id?: string }>,
  baseTitle: string = "Без названия",
  excludeNoteId?: string
): string {
  // Получаем все названия заметок (исключая текущую заметку, если она редактируется)
  const existingTitles = existingNotes
    .filter(note => note.id !== excludeNoteId)
    .map(note => note.title.toLowerCase());
  
  // Если базовое название не занято, используем его
  if (!existingTitles.includes(baseTitle.toLowerCase())) {
    return baseTitle;
  }
  
  // Ищем следующий доступный номер
  let counter = 1;
  let newTitle = `${baseTitle} ${counter}`;
  
  while (existingTitles.includes(newTitle.toLowerCase())) {
    counter++;
    newTitle = `${baseTitle} ${counter}`;
  }
  
  return newTitle;
}

/**
 * Проверяет, является ли название заметки пустым или содержит только пробелы
 * @param title - название заметки
 * @returns true, если название пустое
 */
export function isTitleEmpty(title: string): boolean {
  return !title || title.trim() === "";
}
