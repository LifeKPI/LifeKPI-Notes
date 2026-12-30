import { useLanguage } from '../../i18n';
import React, { useState, useEffect } from 'react'
import { ConfirmationModal } from '../ui/ConfirmationModal'
import { X, Lightbulb, Calendar, Briefcase, User, Home, Target, FileText, Music, Camera, Coffee, Gamepad2, Send, ShoppingCart, Percent, Trash2, Palette } from 'lucide-react'
import { useDevice } from '../../contexts/DeviceContext'

interface CreateCategoryModalProps {
  isOpen: boolean
  onClose: () => void
  onCreateCategory: (category: { name: string; icon: string; color: string }) => void
  onDeleteCategory?: (categoryName: string) => void
  editingCategory?: { name: string; icon: string; color: string } | null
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

export default function CreateCategoryModal({ isOpen, onClose, onCreateCategory, onDeleteCategory, editingCategory, existingCategories = [] }: CreateCategoryModalProps) {
  const { t, language } = useLanguage();
  const { deviceType } = useDevice()
  const isMobile = deviceType === 'mobile'
  const [categoryName, setCategoryName] = useState('')
  const [selectedIcon, setSelectedIcon] = useState('lightbulb')
  const [selectedColor, setSelectedColor] = useState('#3B82F6')
  const [isAnimating, setIsAnimating] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [customColor, setCustomColor] = useState('#3B82F6')
  const [isColorPickerAnimating, setIsColorPickerAnimating] = useState(false)
  const [isColorPickerClosing, setIsColorPickerClosing] = useState(false)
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
    
    if (allCategoriesLower.includes(trimmedNameLower) && (!editingCategory || editingCategory.name.toLowerCase() !== trimmedNameLower)) {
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

  // Заполнение данных при редактировании
  useEffect(() => {
    if (editingCategory) {
      setCategoryName(editingCategory.name)
      setSelectedIcon(editingCategory.icon)
      setSelectedColor(editingCategory.color)
      setCustomColor(editingCategory.color)
    } else {
      setCategoryName('')
      setSelectedIcon('lightbulb')
      setSelectedColor('#3B82F6')
      setCustomColor('#3B82F6')
    }
    setValidationError('') // Сбрасываем ошибку при открытии/смене режима
  }, [editingCategory, isOpen])

  // Анимация появления цветового пикера
  useEffect(() => {
    if (showColorPicker) {
      setIsColorPickerClosing(false)
      const timer = setTimeout(() => {
        setIsColorPickerAnimating(true)
      }, 50)
      return () => clearTimeout(timer)
    } else {
      setIsColorPickerAnimating(false)
    }
  }, [showColorPicker])

  // Обработчик ESC для закрытия формы
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen && !showColorPicker) {
        handleClose()
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscapeKey)
      return () => document.removeEventListener('keydown', handleEscapeKey)
    }
  }, [isOpen, showColorPicker])

  // Функция для выбора кастомного цвета
  const handleCustomColorSelect = (color: string) => {
    setSelectedColor(color)
    setCustomColor(color)
    handleCloseColorPicker()
  }

  // Функция для плавного закрытия цветового пикера
  const handleCloseColorPicker = () => {
    setIsColorPickerClosing(true)
    setTimeout(() => {
      setShowColorPicker(false)
    }, 300)
  }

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
    
    if (!error) {
      setIsClosing(true)
      setTimeout(() => {
        onCreateCategory({
          name: categoryName.trim(),
          icon: selectedIcon,
          color: selectedColor
        })
        onClose()
      }, 150)
    }
  }

  const handleDelete = () => {
    if (editingCategory && onDeleteCategory) {
      setShowDeleteConfirmation(true)
    }
  }

  const confirmDelete = () => {
    if (editingCategory && onDeleteCategory) {
      setIsClosing(true)
      setTimeout(() => {
        onDeleteCategory(editingCategory.name)
        onClose()
      }, 150)
    }
  }

  if (!isOpen) return null

  const selectedIconComponent = icons.find(icon => icon.name === selectedIcon)?.component || Lightbulb

  return (
    <div 
      className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 mobile-safe-top" 
      style={{ top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
    >
      <div 
        role="dialog"
        className={`bg-gray-50 dark:bg-gray-800 border-[0.5px] border-gray-200 dark:border-gray-700 z-50 grid w-full rounded-t-2xl sm:rounded-lg shadow-2xl duration-200 animate-in fade-in zoom-in-95 ${
          isMobile 
            ? 'fixed bottom-0 left-0 right-0 max-h-[90vh] overflow-y-auto sm:max-w-md sm:relative sm:translate-x-0 sm:translate-y-0' 
            : 'fixed top-[50%] left-[50%] max-w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 sm:max-w-md w-fit'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex flex-col space-y-3 ${isMobile ? 'p-5' : 'p-4'} text-center sm:text-left`}>
          <h2 className={`${isMobile ? 'text-base' : 'text-sm'} font-medium tracking-[0.01625rem] text-gray-900 dark:text-white`}>
            {editingCategory ? t("Редактировать категорию") : t("Создать новую категорию")}
          </h2>
        </div>

        <form id="category-form" onSubmit={handleSubmit} className={`${isMobile ? 'p-5' : 'p-4'} space-y-4`}>
          {/* Category Name */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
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
            <label className={`block ${isMobile ? 'text-sm' : 'text-xs'} font-medium text-gray-700 dark:text-gray-300 mb-2`}>
              {t("Выберите иконку")}
            </label>
            <div className={`grid ${isMobile ? 'grid-cols-7 gap-3' : 'grid-cols-7 gap-2'} max-h-32 overflow-y-auto`}>
              {icons.map((icon) => {
                const IconComponent = icon.component
                const isSelected = selectedIcon === icon.name
                return (
                  <button
                    key={icon.name}
                    type="button"
                    onClick={() => setSelectedIcon(icon.name)}
                    className={`${isMobile ? 'w-10 h-10' : 'w-8 h-8'} flex items-center justify-center rounded-lg border-2 transition-all ${
                      isSelected
                        ? 'relative overflow-hidden border-2'
                        : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                    }`}
                    style={isSelected ? { 
                      borderColor: selectedColor,
                      backgroundColor: selectedColor
                    } : {}}
                  >
                    {isSelected && (
                      <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                    )}
                    <IconComponent 
                      className={`${isMobile ? 'w-5 h-5' : 'w-4 h-4'} ${isSelected ? 'relative z-10 text-white' : ''}`}
                      style={!isSelected ? { color: 'rgb(75, 85, 99)' } : undefined}
                    />
                  </button>
                )
              })}
            </div>
          </div>

          {/* Color Selection */}
          <div>
            <label className={`block ${isMobile ? 'text-sm' : 'text-xs'} font-medium text-gray-700 dark:text-gray-300 mb-2`}>
              {t("Выберите цвет")}
            </label>
            <div className={`grid grid-cols-8 ${isMobile ? 'gap-3' : 'gap-2'}`}>
              {colors.map((color) => {
                const isSelected = selectedColor === color
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`${isMobile ? 'w-10 h-10' : 'w-8 h-8'} rounded-full border-2 transition-all ${
                      isSelected
                        ? 'relative overflow-hidden border-black dark:border-white'
                        : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                    }`}
                    style={{ backgroundColor: color }}
                  >
                    {isSelected && (
                      <div className="pointer-events-none absolute inset-0 z-0 rounded-full bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                    )}
                  </button>
                )
              })}
              {/* Кастомный цвет */}
              <button
                type="button"
                onClick={() => setShowColorPicker(true)}
                className={`${isMobile ? 'w-10 h-10' : 'w-8 h-8'} rounded-full border-2 border-dashed border-blue-500 hover:border-blue-600 dark:border-blue-400 dark:hover:border-blue-300 transition-all flex items-center justify-center ${
                  !colors.includes(selectedColor) ? 'ring-2 ring-blue-200 dark:ring-blue-800' : ''
                }`}
                title={t("Кастомный цвет")}
              >
                <Palette className={`${isMobile ? 'w-5 h-5' : 'w-4 h-4'} text-blue-500 dark:text-blue-400`} />
              </button>
            </div>
          </div>

          {/* Preview */}
          <div>
            <label className={`block ${isMobile ? 'text-sm' : 'text-xs'} font-medium text-gray-700 dark:text-gray-300 mb-2`}>
              {t("Предварительный просмотр")}
            </label>
            <div className={`flex items-center space-x-2 ${isMobile ? 'p-4' : 'p-3'} bg-gray-50 dark:bg-gray-700 rounded-lg`}>
              <div
                className={`${isMobile ? 'w-10 h-10' : 'w-8 h-8'} rounded-lg flex items-center justify-center relative overflow-hidden`}
                style={{ backgroundColor: selectedColor }}
              >
                <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                {React.createElement(selectedIconComponent, {
                  className: `${isMobile ? 'w-5 h-5' : 'w-4 h-4'} text-white relative z-10`
                })}
              </div>
              <span className={`${isMobile ? 'text-sm' : 'text-xs'} font-medium text-gray-700 dark:text-gray-300`}>
                {categoryName || t('Название категории')}
              </span>
            </div>
          </div>
        </form>

          {/* Action Buttons */}
        <div className={`border-t border-gray-200 dark:border-gray-700 flex flex-col-reverse ${isMobile ? 'p-5 pt-4 gap-3' : 'p-4 pt-4 sm:flex-row sm:justify-end sm:space-x-4'}`}>
          {editingCategory && onDeleteCategory && (
            <button
              type="button"
              onClick={handleDelete}
              className={`relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold transition-colors bg-red-500 text-white disabled:pointer-events-none shadow-md leading-4 tracking-[0.00813rem] hover:bg-red-600 ${
                isMobile 
                  ? 'min-h-11 p-3 text-base w-full' 
                  : 'min-h-8 p-2 text-sm h-8 px-[0.625rem] mt-2 sm:mt-0'
              }`}
            >
              <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
              <span className="relative z-10">{t("Удалить")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            className={`notes-danger-hover relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 shadow-sm outline-[0.5px] -outline-offset-1 outline-gray-300 dark:outline-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 leading-4 tracking-[0.00813rem] ${
              isMobile 
                ? 'min-h-11 p-3 text-base w-full' 
                : 'min-h-8 p-2 text-sm h-8 px-[0.625rem] mt-2 sm:mt-0'
            }`}
            >
              {t("Отмена")}
            </button>
            <button
              type="submit"
            form="category-form"
              disabled={!categoryName.trim() || !!validationError}
            className={`relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold disabled:pointer-events-none bg-[#4169FF] text-white transition-opacity disabled:opacity-50 shadow-md leading-4 tracking-[0.00813rem] hover:bg-blue-700 ${
              isMobile 
                ? 'min-h-11 p-3 text-base w-full' 
                : 'min-h-8 p-2 text-sm h-8 px-[0.625rem]'
            }`}
            onClick={(e) => {
              e.preventDefault();
              handleSubmit(e as any);
            }}
          >
            <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
            <span className="relative z-10">
              {editingCategory ? t("Сохранить изменения") : t("Создать категорию")}
            </span>
            </button>
          </div>
      </div>

      {/* Модальное окно подтверждения удаления */}
      <ConfirmationModal
        isOpen={showDeleteConfirmation}
        onClose={() => setShowDeleteConfirmation(false)}
        onConfirm={confirmDelete}
        title={t("Удалить категорию?")}
        description={language === 'en' ? `Delete category "${editingCategory?.name}"? Its notes will be moved to General.` : `Вы действительно хотите удалить категорию "${editingCategory?.name}"? Все заметки этой категории будут перенесены в категорию "Общее".`}
        confirmText={t("Удалить")}
        cancelText={t("Отмена")}
        confirmButtonStyle="danger"
      />

      {/* Модальное окно выбора кастомного цвета */}
      {showColorPicker && (
        <div 
          className="fixed inset-0 bg-black/50 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 mobile-safe-top" 
          style={{ top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
          }}
        >
          <div 
            role="dialog"
            className={`bg-gray-50 dark:bg-gray-800 border-[0.5px] border-gray-200 dark:border-gray-700 z-50 grid w-full rounded-t-2xl sm:rounded-lg shadow-2xl duration-200 animate-in fade-in zoom-in-95 ${
              isMobile 
                ? 'fixed bottom-0 left-0 right-0 max-h-[90vh] overflow-y-auto sm:max-w-sm sm:relative sm:translate-x-0 sm:translate-y-0' 
                : 'fixed top-[50%] left-[50%] max-w-[calc(100%-1.5rem)] -translate-x-1/2 -translate-y-1/2 sm:max-w-sm w-fit'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex flex-col space-y-3 ${isMobile ? 'p-5' : 'p-4'} text-center sm:text-left`}>
              <h3 className={`${isMobile ? 'text-base' : 'text-sm'} font-medium tracking-[0.01625rem] text-gray-900 dark:text-white`}>
                {t("Выберите цвет")}
              </h3>
            
            <div className="space-y-4">
              {/* HTML5 Color Picker */}
              <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t("Выберите цвет")}
                </label>
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <div 
                      className="w-12 h-12 rounded-full border-2 border-gray-300 dark:border-gray-600 pointer-events-none relative overflow-hidden"
                      style={{ backgroundColor: customColor }}
                    >
                      <div className="pointer-events-none absolute inset-0 z-0 rounded-full bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                    </div>
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="w-12 h-12 rounded-full border-2 border-gray-300 dark:border-gray-600 cursor-pointer absolute inset-0 opacity-0"
                      style={{ zIndex: 10 }}
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      type="text"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      placeholder="#000000"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Предварительный просмотр */}
              <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t("Предварительный просмотр")}
                </label>
                <div className="flex items-center space-x-2 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center relative overflow-hidden"
                    style={{ backgroundColor: customColor }}
                  >
                      <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                    {React.createElement(selectedIconComponent, {
                        className: "w-4 h-4 text-white relative z-10"
                    })}
                  </div>
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                    {categoryName || t('Название категории')}
                  </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className={`border-t border-gray-200 dark:border-gray-700 flex flex-col-reverse ${isMobile ? 'p-5 pt-4 gap-3' : 'p-4 pt-4 sm:flex-row sm:justify-end sm:space-x-4'}`}>
              <button
                onClick={handleCloseColorPicker}
                className={`notes-danger-hover relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 shadow-sm outline-[0.5px] -outline-offset-1 outline-gray-300 dark:outline-gray-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 leading-4 tracking-[0.00813rem] ${
                  isMobile 
                    ? 'min-h-11 p-3 text-base w-full' 
                    : 'min-h-8 p-2 text-sm h-8 px-[0.625rem] mt-2 sm:mt-0'
                }`}
                type="button"
              >
                {t("Отмена")}
              </button>
              <button
                onClick={() => handleCustomColorSelect(customColor)}
                className={`relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-lg font-semibold disabled:pointer-events-none bg-[#4169FF] text-white transition-opacity disabled:opacity-50 shadow-md leading-4 tracking-[0.00813rem] hover:bg-blue-700 ${
                  isMobile 
                    ? 'min-h-11 p-3 text-base w-full' 
                    : 'min-h-8 p-2 text-sm h-8 px-[0.625rem]'
                }`}
                type="button"
              >
                <div className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-tr from-white/0 to-white opacity-30 mix-blend-hard-light"></div>
                <span className="relative z-10">
                {t("Выбрать")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
