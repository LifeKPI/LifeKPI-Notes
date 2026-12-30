import { useLanguage } from '../../i18n';
import React, { useState, useEffect } from 'react'
import { ConfirmationModal } from '../ui/ConfirmationModal'
import { X, Lightbulb, Calendar, Briefcase, User, Home, Target, FileText, Music, Camera, Coffee, Gamepad2, Send, ShoppingCart, Percent, Trash2 } from 'lucide-react'
import type { Category } from '../../types/notes'

interface EditCategoryModalProps {
  isOpen: boolean
  onClose: () => void
  onUpdateCategory: (id: string, updates: { name: string; icon: string; color: string }) => void
  onDeleteCategory?: (categoryId: string) => void
  category: Category | null
  relatedNotesCount?: number
  existingCategories?: string[] // Для проверки дубликатов
}

const icons = [
  { name: 'lightbulb', component: Lightbulb },
  { name: 'calendar', component: Calendar },
  { name: 'briefcase', component: Briefcase },
  { name: 'user', component: User },
  { name: 'home', component: Home },
  { name: 'target', component: Target },
  { name: 'file-text', component: FileText },
  { name: 'music', component: Music },
  { name: 'camera', component: Camera },
  { name: 'coffee', component: Coffee },
  { name: 'gamepad', component: Gamepad2 },
  { name: 'send', component: Send },
  { name: 'shopping-cart', component: ShoppingCart },
  { name: 'percent', component: Percent },
]

const colors = [
  '#3B82F6', // blue
  '#EF4444', // red
  '#10B981', // green
  '#F59E0B', // orange
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#84CC16', // lime
  '#F97316', // orange-500
  '#1D4ED8', // blue-700
  '#059669', // emerald-600
  '#7C3AED', // violet-600
  '#DB2777', // pink-600
  '#EAB308', // yellow-500
  '#DC2626', // red-600
]

export default function EditCategoryModal({ isOpen, onClose, onUpdateCategory, onDeleteCategory, category, relatedNotesCount = 0, existingCategories = [] }: EditCategoryModalProps) {
  const { t, language } = useLanguage();
  const [categoryName, setCategoryName] = useState('')
  const [selectedIcon, setSelectedIcon] = useState('lightbulb')
  const [selectedColor, setSelectedColor] = useState('#3B82F6')
  const [isAnimating, setIsAnimating] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)
  const [validationError, setValidationError] = useState('')

  // Системные категории, которые нельзя создавать
  const protectedCategories = ['Все категории', 'Общее', 'Планирование', 'Идеи', 'Работа', 'Личное']

  // Функция валидации имени категории
  const validateCategoryName = (name: string) => {
    const trimmedName = name.trim()
    
    if (!trimmedName) {
      return 'Название категории не может быть пустым'
    }
    
    // Проверяем системные категории (без учета регистра)
    if (protectedCategories.some(cat => cat.toLowerCase() === trimmedName.toLowerCase())) {
      return 'Это системная категория, выберите другое название'
    }
    
    // Проверяем дубликаты среди всех категорий (без учета регистра, исключая редактируемую)
    const allCategoriesLower = existingCategories.map(cat => cat.toLowerCase())
    const trimmedNameLower = trimmedName.toLowerCase()
    
    if (allCategoriesLower.includes(trimmedNameLower) && category && category.name.toLowerCase() !== trimmedNameLower) {
      return 'Категория с таким названием уже существует'
    }
    
    return ''
  }

  // Обработчик изменения имени с валидацией
  const handleNameChange = (value: string) => {
    setCategoryName(value)
    const error = validateCategoryName(value)
    setValidationError(error)
  }

  // Анимация появления формы
  useEffect(() => {
    if (isOpen) {
      setIsClosing(false)
      const timer = setTimeout(() => {
        setIsAnimating(true)
      }, 50)
      return () => clearTimeout(timer)
    } else {
      setIsAnimating(false)
    }
  }, [isOpen])

  useEffect(() => {
    if (category) {
      setCategoryName(category.name)
      setSelectedIcon(category.icon)
      setSelectedColor(category.color)
    }
    // Сбрасываем состояние подтверждения при смене категории
    setShowDeleteConfirmation(false)
    setValidationError('') // Сбрасываем ошибку валидации
  }, [category])

  // Функция для плавного закрытия
  const handleClose = () => {
    setIsClosing(true)
    setTimeout(() => {
      onClose()
      setShowDeleteConfirmation(false)
    }, 300)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const error = validateCategoryName(categoryName)
    setValidationError(error)
    
    if (!error && category) {
      setIsClosing(true)
      setTimeout(() => {
        onUpdateCategory(category.id, {
          name: categoryName.trim(),
          icon: selectedIcon,
          color: selectedColor
        })
        onClose()
      }, 150)
    }
  }

  const handleDelete = () => {
    // Всегда показываем подтверждение удаления
    setShowDeleteConfirmation(true)
  }

  const confirmDelete = () => {
    if (category && onDeleteCategory) {
      setIsClosing(true)
      setTimeout(() => {
        onDeleteCategory(category.id)
        onClose()
      }, 150)
    }
  }

  if (!isOpen || !category) return null

  const selectedIconComponent = icons.find(icon => icon.name === selectedIcon)?.component || Lightbulb

  return (
    <div className={`fixed inset-0 bg-black flex items-center justify-center z-50 p-4 transition-all duration-300 ease-out ${
      isAnimating && !isClosing ? 'bg-opacity-50' : 'bg-opacity-0'
    }`}>
      <div className={`bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md transition-all duration-300 ease-out transform ${
        isAnimating && !isClosing 
          ? 'translate-y-0 scale-100 opacity-100' 
          : isClosing
            ? 'translate-y-4 scale-95 opacity-0'
            : '-translate-y-4 scale-95 opacity-0'
      }`}>
        <div className={`flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 transition-all duration-500 ease-out transform ${
          isAnimating && !isClosing ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {t("Редактировать категорию")}
          </h2>
          <div className="flex items-center space-x-2">
            {onDeleteCategory && (
              <button
                onClick={handleDelete}
                className="p-2 text-red-400 hover:text-red-600 dark:hover:text-red-300 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                title={t("Удалить категорию")}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={handleClose}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className={`p-6 space-y-6 transition-all duration-500 ease-out transform ${
          isAnimating && !isClosing ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}>
          {/* Category Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t("Название категории")}
            </label>
            <input
              type="text"
              value={categoryName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder={t("Введите название...")}
              maxLength={20}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:border-transparent dark:bg-gray-700 dark:text-white ${
                validationError 
                  ? 'border-red-500 dark:border-red-400 focus:ring-red-500' 
                  : 'border-gray-300 dark:border-gray-600 focus:ring-purple-500'
              }`}
              style={!validationError ? { borderColor: selectedColor } : {}}
            />
            <div className="flex justify-between items-center mt-1">
              <div className={`text-xs ${validationError ? 'text-red-500 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'}`}>
                {validationError ? t(validationError) : `${categoryName.length}/20 ${language === 'en' ? 'characters' : 'символов'}`}
              </div>
            </div>
          </div>

          {/* Icon Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t("Выберите иконку")}
            </label>
            <div className="grid grid-cols-7 gap-2 max-h-32 overflow-y-auto">
              {icons.map((icon) => {
                const IconComponent = icon.component
                const isSelected = selectedIcon === icon.name
                return (
                  <button
                    key={icon.name}
                    type="button"
                    onClick={() => setSelectedIcon(icon.name)}
                    className={`w-8 h-8 flex items-center justify-center rounded-lg border-2 transition-all ${
                      isSelected
                        ? 'border-purple-500 bg-purple-100 dark:bg-purple-900'
                        : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                    }`}
                  >
                    <IconComponent className="w-4 h-4 text-gray-600 dark:text-gray-300" />
                  </button>
                )
              })}
            </div>
          </div>

          {/* Color Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t("Выберите цвет")}
            </label>
            <div className="grid grid-cols-8 gap-2">
              {colors.map((color) => {
                const isSelected = selectedColor === color
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      isSelected
                        ? 'border-black dark:border-white'
                        : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                )
              })}
            </div>
          </div>

          {/* Preview */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t("Предварительный просмотр")}
            </label>
            <div className="flex items-center space-x-2 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: selectedColor }}
              >
                {React.createElement(selectedIconComponent, {
                  className: "w-4 h-4 text-white"
                })}
              </div>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {categoryName || t('Название категории')}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            >
              {t("Отмена")}
            </button>
            <button
              type="submit"
              disabled={!categoryName.trim() || !!validationError}
              className="flex-1 px-3 py-1.5 text-sm text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ 
                backgroundColor: selectedColor,
                opacity: (!categoryName.trim() || !!validationError) ? 0.5 : 1
              }}
            >
              {t("Сохранить изменения")}
            </button>
          </div>
        </form>
      </div>

      {/* Модальное окно подтверждения удаления */}
      <ConfirmationModal
        isOpen={showDeleteConfirmation}
        onClose={() => setShowDeleteConfirmation(false)}
        onConfirm={confirmDelete}
        title={t("Удалить категорию?")}
        description={language === 'en' ? `Delete category "${category?.name}"?${relatedNotesCount > 0 ? ` Its ${relatedNotesCount} ${relatedNotesCount === 1 ? 'note' : 'notes'} will be moved to General.` : ''}` : `Вы действительно хотите удалить категорию "${category?.name}"?${relatedNotesCount > 0 ? ` В этой категории ${relatedNotesCount} ${relatedNotesCount === 1 ? 'заметка' : relatedNotesCount < 5 ? 'заметки' : 'заметок'}. Все заметки будут перенесены в категорию "Общее".` : ''}`}
        confirmText={t("Удалить")}
        cancelText={t("Отмена")}
        confirmButtonStyle="danger"
      />
    </div>
  )
}
