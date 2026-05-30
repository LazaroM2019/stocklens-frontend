import React, { createContext, useContext, useState } from 'react'

const AuthContext = createContext(null)

function loadUser() {
  try {
    const raw = localStorage.getItem('sl_user') ?? sessionStorage.getItem('sl_user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser)

  function login(userData, remember = false) {
    setUser(userData)
    if (remember) {
      localStorage.setItem('sl_user', JSON.stringify(userData))
    } else {
      sessionStorage.setItem('sl_user', JSON.stringify(userData))
    }
  }

  function logout() {
    setUser(null)
    localStorage.removeItem('sl_user')
    sessionStorage.removeItem('sl_user')
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
