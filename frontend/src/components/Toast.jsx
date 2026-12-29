import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

/** Short confirmations after an action. Errors stay next to their form. */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef();
  const show = useCallback((message) => {
    clearTimeout(timer.current);
    setToast({ message, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext value={show}>
      {children}
      <div className="toast-region" role="status">
        {toast && <div className="toast" key={toast.id}><Icon name="check" size={18} />{toast.message}</div>}
      </div>
    </ToastContext>
  );
}
