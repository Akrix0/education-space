import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, LogIn, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function LoginPage() {
  const { user, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'ADMIN') {
      navigate('/admin', { replace: true });
    } else if (user.groupId) {
      navigate(`/group/${user.groupId}`, { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(username.trim(), password);
      if (loggedIn.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else if (loggedIn.groupId) {
        navigate(`/group/${loggedIn.groupId}`, { replace: true });
      } else {
        setError('Ваш акаунт ще не прив\'язаний до навчальної групи. Зверніться до викладача.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося увійти.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page" style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        style={{ position: 'absolute', top: '1rem', right: '1rem' }}
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
      >
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        <span>{theme === 'dark' ? 'Світла тема' : 'Темна тема'}</span>
      </button>
      <div className="login-card stack-md">
        <div className="stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="brand-icon" style={{ width: 46, height: 46 }}>
            <GraduationCap size={26} />
          </span>
          <h1 style={{ margin: '0.25rem 0 0', fontSize: '1.4rem' }}>Education Space</h1>
          <p className="muted-text" style={{ margin: 0 }}>
            Увійдіть за допомогою вашого логіна та пароля
          </p>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="username">
              Логін
            </label>
            <input
              id="username"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Наприклад: ivan_js"
              autoComplete="username"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">
              Пароль
            </label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введіть пароль"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.5rem' }}
            disabled={submitting}
          >
            <LogIn size={17} />
            <span>{submitting ? 'Вхід...' : 'Увійти'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
