import { useState, useEffect } from 'react';

interface ResponsiveState {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isInitialized: boolean;
  screenWidth: number;
}

export function useResponsive(): ResponsiveState {
  const [state, setState] = useState<ResponsiveState>({
    isMobile: false,
    isTablet: false,
    isDesktop: false,
    isInitialized: false,
    screenWidth: 0,
  });

  useEffect(() => {
    const updateScreenSize = () => {
      const width = window.innerWidth;
      const isMobile = width < 768;
      const isTablet = width >= 768 && width < 1024;
      const isDesktop = width >= 1024;

      setState({
        isMobile,
        isTablet,
        isDesktop,
        isInitialized: true,
        screenWidth: width,
      });
    };

    // Инициализируем сразу
    updateScreenSize();

    // Добавляем слушатель с debounce для производительности
    let timeoutId: NodeJS.Timeout;
    const debouncedUpdate = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(updateScreenSize, 100);
    };

    window.addEventListener('resize', debouncedUpdate);
    
    return () => {
      window.removeEventListener('resize', debouncedUpdate);
      clearTimeout(timeoutId);
    };
  }, []);

  return state;
}

// Хук для предотвращения мигания при инициализации
export function useResponsiveWithSkeleton() {
  const responsive = useResponsive();
  
  return {
    ...responsive,
    // Показываем skeleton только если не инициализирован
    showSkeleton: !responsive.isInitialized,
  };
}
