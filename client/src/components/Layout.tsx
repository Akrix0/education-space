import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BookOpen, FileText, GraduationCap, LogOut, Moon, Shield, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

interface LayoutProps {
  activeGroupId?: string;
  children: React.ReactNode;
}

export default function Layout({ activeGroupId, children }: LayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const targetGroupId = activeGroupId || user?.groupId || '';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-icon">
              <GraduationCap size={20} />
            </span>
            <span>Education Space</span>
          </div>

          <nav className="nav-links">
            {targetGroupId && (
              <>
                <NavLink
                  to={`/group/${targetGroupId}`}
                  end
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <BookOpen size={16} />
                  <span>Уроки та завдання</span>
                </NavLink>
                <NavLink
                  to={`/group/${targetGroupId}/notes`}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <FileText size={16} />
                  <span>Конспекти</span>
                </NavLink>
              </>
            )}
            {user?.role === 'ADMIN' && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Shield size={16} />
                <span>Адмін-панель</span>
              </NavLink>
            )}
          </nav>

          <div className="topbar-user">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
              aria-label="Перемкнути тему"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {user && (
              <>
                <div className="user-pill">
                  <strong>{user.displayName}</strong>
                  <span className="badge badge-neutral">
                    {user.role === 'ADMIN' ? 'Викладач' : user.group?.name || 'Учень'}
                  </span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  <LogOut size={16} />
                  <span>Вийти</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="page-container">{children}</main>
    </div>
  );
}
