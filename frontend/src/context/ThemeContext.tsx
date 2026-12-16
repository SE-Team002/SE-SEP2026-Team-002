import React, { createContext, useContext, useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';
export type FontScale = 'normal' | 'large' | 'xlarge';

const FONT_SCALE_VALUES: Record<FontScale, number> = {
  normal: 1,
  large: 1.15,
  xlarge: 1.3,
};

interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  fontScale: FontScale;
  setFontScale: (scale: FontScale) => void;
  increaseFontScale: () => void;
  decreaseFontScale: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyRootTheme(theme: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  }
}

function applyRootFontScale(scale: FontScale) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-font-scale', scale);
  root.style.setProperty('--ml-font-scale', String(FONT_SCALE_VALUES[scale]));
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem('mentorlink_theme');
    const resolved: Theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
    applyRootTheme(resolved);
    return resolved;
  });

  const [fontScale, setFontScaleState] = useState<FontScale>(() => {
    const saved = localStorage.getItem('mentorlink_font_scale');
    const resolved: FontScale =
      saved === 'large' || saved === 'xlarge' || saved === 'normal' ? saved : 'normal';
    applyRootFontScale(resolved);
    return resolved;
  });

  const isDark = theme === 'dark';

  useEffect(() => {
    applyRootTheme(theme);
    localStorage.setItem('mentorlink_theme', theme);
  }, [theme]);

  useEffect(() => {
    applyRootFontScale(fontScale);
    localStorage.setItem('mentorlink_font_scale', fontScale);
  }, [fontScale]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setTheme = (t: Theme) => {
    setThemeState(t);
  };

  const setFontScale = (scale: FontScale) => {
    setFontScaleState(scale);
  };

  const increaseFontScale = () => {
    setFontScaleState((prev) =>
      prev === 'normal' ? 'large' : prev === 'large' ? 'xlarge' : 'xlarge',
    );
  };

  const decreaseFontScale = () => {
    setFontScaleState((prev) =>
      prev === 'xlarge' ? 'large' : prev === 'large' ? 'normal' : 'normal',
    );
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark,
        toggleTheme,
        setTheme,
        fontScale,
        setFontScale,
        increaseFontScale,
        decreaseFontScale,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
