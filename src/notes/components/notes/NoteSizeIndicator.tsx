import { useLanguage } from '../../i18n';
import React from 'react';
import { 
  formatFileSize, 
  getSizeIndicatorColor, 
  getNoteSizePercentage,
  isNoteSizeExceeded,
  isNoteSizeNearLimit,
  MAX_NOTE_SIZE_BYTES 
} from '../../utils/noteSizeUtils';

interface NoteSizeIndicatorProps {
  sizeInBytes: number;
  showPercentage?: boolean;
  showProgressBar?: boolean;
  className?: string;
}

export default function NoteSizeIndicator({ 
  sizeInBytes, 
  showPercentage = false, 
  showProgressBar = false,
  className = '' 
}: NoteSizeIndicatorProps) {
  const { t, language } = useLanguage();
  const colorClass = getSizeIndicatorColor(sizeInBytes);
  const percentage = getNoteSizePercentage(sizeInBytes);
  const isExceeded = isNoteSizeExceeded(sizeInBytes);
  const isNearLimit = isNoteSizeNearLimit(sizeInBytes);

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {/* Размер в байтах */}
      <span className={`text-xs font-mono ${colorClass}`}>
        {formatFileSize(sizeInBytes, language)}
        {showPercentage && (
          <span className="ml-1">
            ({percentage.toFixed(1)}%)
          </span>
        )}
      </span>

      {/* Прогресс-бар */}
      {showProgressBar && (
        <div className="flex-1 min-w-[60px]">
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5">
            <div 
              className={`h-1.5 rounded-full transition-all duration-200 ${
                isExceeded 
                  ? 'bg-red-500' 
                  : isNearLimit 
                    ? 'bg-yellow-500' 
                    : 'bg-blue-500'
              }`}
              style={{ width: `${Math.min(100, percentage)}%` }}
            />
          </div>
        </div>
      )}

      {/* Предупреждения */}
      {isExceeded && (
        <span className="hidden sm:inline text-xs text-red-500 font-medium">
          {t("Превышен лимит!")}
        </span>
      )}
      {isNearLimit && !isExceeded && (
        <span className="hidden sm:inline text-xs text-yellow-500 font-medium">
          {t("Близко к лимиту")}
        </span>
      )}
    </div>
  );
}
