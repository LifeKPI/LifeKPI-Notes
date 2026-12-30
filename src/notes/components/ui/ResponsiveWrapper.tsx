import React from 'react';
import { useResponsiveWithSkeleton } from '../../hooks/useResponsive';

interface ResponsiveWrapperProps {
  children: React.ReactNode;
  mobileComponent?: React.ReactNode;
  desktopComponent?: React.ReactNode;
  skeletonComponent?: React.ReactNode;
  className?: string;
}

export function ResponsiveWrapper({
  children,
  mobileComponent,
  desktopComponent,
  skeletonComponent,
  className = "min-h-screen bg-[var(--theme-bg)]"
}: ResponsiveWrapperProps) {
  const { isMobile, isDesktop, showSkeleton } = useResponsiveWithSkeleton();

  // Показываем skeleton при инициализации
  if (showSkeleton) {
    return (
      <div className={className}>
        {skeletonComponent || (
          <div className="flex items-center justify-center h-64">
            <div className="animate-pulse">
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-4"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-64"></div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Если есть специфичные компоненты для мобильной/десктопной версий
  if (mobileComponent && desktopComponent) {
    return (
      <div className={className}>
        {isMobile ? mobileComponent : desktopComponent}
      </div>
    );
  }

  // Обычный рендер с детьми
  return (
    <div className={className}>
      {children}
    </div>
  );
}

// Компонент для заголовков с единым стилем
interface PageHeaderProps {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export function PageHeader({ title, subtitle, children, className }: PageHeaderProps & { className?: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
      <div>
        <h1 className={`${className || 'text-xl sm:text-2xl'} font-bold text-gray-900 dark:text-white mb-0.5 sm:mb-1`}>
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {subtitle}
          </p>
        )}
      </div>
      {children && (
        <div className="flex items-center space-x-3">
          {children}
        </div>
      )}
    </div>
  );
}
