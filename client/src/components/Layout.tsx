import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BookOpen, FileText, GraduationCap, LogOut, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface LayoutProps {
  activeGroupId?: string;
  children: React.ReactNode;
}

export default function Layout({ activeGroupId, children }: LayoutProps) {
  const { user, logout } = useAuth();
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

          {user && (
            <div className="topbar-user">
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
            </div>
          )}
        </div>
      </header>

      <main className="page-container">{children}</main>
    </div>
  );
}
