/**
 * Утилиты для работы с размером заметок
 */

// Максимальный размер заметки в байтах (500 КБ)
export const MAX_NOTE_SIZE_BYTES = 500 * 1024;

// Предупреждение при достижении 80% от максимального размера
export const WARNING_NOTE_SIZE_BYTES = MAX_NOTE_SIZE_BYTES * 0.8;

/**
 * Подсчитывает размер текста в байтах (UTF-8)
 */
export function calculateTextSizeInBytes(text: string): number {
  return new Blob([text]).size;
}

/**
 * Подсчитывает полный размер заметки в байтах
 */
export function calculateNoteSizeInBytes(note: {
  title?: string;
  content?: string;
  description?: string;
  category?: string;
  tags?: string[];
}): number {
  const title = note.title || '';
  const content = note.content || '';
  const description = note.description || '';
  const category = note.category || '';
  const tags = (note.tags || []).join(',');
  
  const fullText = `${title}${content}${description}${category}${tags}`;
  return calculateTextSizeInBytes(fullText);
}

/**
 * Форматирует размер в человекочитаемый формат
 */
export function formatFileSize(bytes: number, language: 'ru' | 'en' = 'ru'): string {
  if (bytes === 0) return language === 'en' ? '0 B' : '0 Б';
  
  const k = 1024;
  const sizes = language === 'en' ? ['B', 'KB', 'MB'] : ['Б', 'КБ', 'МБ'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  const size = bytes / Math.pow(k, i);
  
  // Для байтов показываем целое число
  if (i === 0) {
    return `${Math.round(size)} ${sizes[i]}`;
  }
  
  // Для КБ и МБ показываем до 1 знака после запятой
  return `${size.toFixed(1)} ${sizes[i]}`;
}

/**
 * Проверяет, превышает ли заметка максимальный размер
 */
export function isNoteSizeExceeded(sizeInBytes: number): boolean {
  return sizeInBytes > MAX_NOTE_SIZE_BYTES;
}

/**
 * Проверяет, близок ли размер заметки к предупреждающему лимиту
 */
export function isNoteSizeNearLimit(sizeInBytes: number): boolean {
  return sizeInBytes > WARNING_NOTE_SIZE_BYTES;
}

/**
 * Получает процент заполнения от максимального размера
 */
export function getNoteSizePercentage(sizeInBytes: number): number {
  return Math.min(100, (sizeInBytes / MAX_NOTE_SIZE_BYTES) * 100);
}

/**
 * Получает цвет индикатора в зависимости от размера
 */
export function getSizeIndicatorColor(sizeInBytes: number): string {
  const percentage = getNoteSizePercentage(sizeInBytes);
  
  if (percentage >= 100) {
    return 'text-red-500'; // Превышен лимит
  } else if (percentage >= 80) {
    return 'text-yellow-500'; // Предупреждение
  } else {
    return 'text-gray-500'; // Нормальный размер
  }
}

/**
 * Обрезает текст до максимального размера в байтах
 */
export function truncateTextToMaxSize(text: string, maxSizeBytes: number): string {
  if (calculateTextSizeInBytes(text) <= maxSizeBytes) {
    return text;
  }
  
  // Бинарный поиск для нахождения максимальной длины
  let left = 0;
  let right = text.length;
  let result = '';
  
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    const substring = text.substring(0, mid);
    
    if (calculateTextSizeInBytes(substring) <= maxSizeBytes) {
      result = substring;
      left = mid + 1;
    } else {
      right = mid - 1;
    }
  }
  
  return result;
}
