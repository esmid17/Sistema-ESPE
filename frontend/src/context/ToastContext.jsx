import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = 'success') => {
    const id = crypto.randomUUID();
    setToasts(list => [...list, { id, message, type }]);
    setTimeout(() => setToasts(list => list.filter(item => item.id !== id)), 4500);
  }, []);

  const value = useMemo(() => ({
    success: message => notify(message, 'success'),
    error: message => notify(message, 'error'),
    info: message => notify(message, 'info')
  }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-box" role="status" aria-live="polite">
        {toasts.map(toast => <div key={toast.id} className={`toast toast-${toast.type}`}>{toast.message}</div>)}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
