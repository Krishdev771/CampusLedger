import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/auth.service.js';
import { SIGNED_OUT_EVENT } from '../services/http.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// The login token is in an httpOnly cookie that scripts cannot read, so the
// app asks the server who is signed in.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = not known yet

  useEffect(() => {
    authApi.me().then((data) => setUser(data.user), () => setUser(null));
    const onSignedOut = () => setUser(null);
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
  }, []);

  const value = useMemo(() => ({
    user,
    login: async (email, password) => setUser((await authApi.login(email, password)).user),
    logout: async () => {
      await authApi.logout();
      setUser(null);
    },
  }), [user]);
  return <AuthContext value={value}>{children}</AuthContext>;
}
