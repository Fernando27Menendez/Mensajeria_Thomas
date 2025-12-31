import React, { useState } from 'react';
import Chat from './Chat';
import Login from './Login';
import Register from './Register';
// 1. IMPORTAMOS EL ÍCONO DEL RAYO (Zap)
import { Zap } from 'lucide-react';

function App() {
  const [user, setUser] = useState(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);

  const theme = {
    dark: {
      bgApp: "#0a0a0a",
      textPrimary: "#ffffff",
      textSecondary: "#888888",
      accent: "#FFD700", // Amarillo Trueno
      authBoxBg: "#121212",
      authBoxBorder: "#333"
    },
    light: {
      bgApp: "#f0f2f5",
      textPrimary: "#111b21",
      textSecondary: "#54656f",
      accent: "#F4B400",
      authBoxBg: "#ffffff",
      authBoxBorder: "#ddd"
    }
  };

  const t = isDarkMode ? theme.dark : theme.light;

  const styles = {
    appContainer: {
      backgroundColor: t.bgApp,
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      color: t.textPrimary,
      fontFamily: "'Segoe UI', Roboto, sans-serif",
      transition: "background 0.3s, color 0.3s",
      gap: "0px", 
      padding: "20px"
    },
    logoContainer: {
      textAlign: "center",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      margin: 0,
      padding: 0,
      marginBottom: "20px", // Un poco más de espacio
      zIndex: 2
    },
    // ESTILO PARA EL TÍTULO "THOMAS"
    title: {
      // 2. USAMOS LA NUEVA FUENTE "Orbitron"
      fontFamily: "'Orbitron', sans-serif",
      fontSize: "42px", // Un poco más grande
      fontWeight: "700",
      letterSpacing: "4px",
      margin: "0",
      marginTop: "10px", // Espacio entre el rayo y el texto
      lineHeight: "1",
      color: t.textPrimary,
      textTransform: "uppercase"
    },
    subtitle: {
      color: t.textSecondary,
      fontSize: "12px",
      textTransform: "uppercase",
      letterSpacing: "3px",
      margin: "0",
      marginTop: "8px" 
    },
    authBox: {
      backgroundColor: t.authBoxBg,
      padding: "20px 30px 40px 30px",
      borderRadius: "24px",
      border: `1px solid ${t.authBoxBorder}`,
      boxShadow: isDarkMode ? "0 20px 40px rgba(0,0,0,0.4)" : "0 10px 30px rgba(0,0,0,0.05)",
      width: "100%",
      maxWidth: "400px",
      transition: "background 0.3s, border 0.3s, box-shadow 0.3s"
    },
    themeToggle: {
      position: 'absolute',
      top: '20px',
      right: '20px',
      background: 'transparent',
      border: 'none',
      fontSize: '24px',
      cursor: 'pointer',
      padding: '5px',
    },
    footer: {
      position: "fixed",
      bottom: "10px",
      color: t.textSecondary, 
      fontSize: "11px",
      opacity: 0.6
    }
  };

  if (user) {
    return (
        <Chat 
            currentUser={user} 
            isDarkMode={isDarkMode} 
            toggleTheme={() => setIsDarkMode(!isDarkMode)} 
        />
    );
  }

  return (
    <div style={styles.appContainer}>
      
      <button 
        style={styles.themeToggle} 
        onClick={() => setIsDarkMode(!isDarkMode)}
        title="Cambiar tema"
      >
        {isDarkMode ? "☀️" : "🌙"}
      </button>

      <div style={styles.logoContainer}>
        {/* 3. REEMPLAZAMOS EL EMOJI POR EL ÍCONO "Zap" DE LUCIDE */}
        <Zap 
          size={50} 
          color={t.accent} // Usa el color amarillo del tema
          style={{
            filter: isDarkMode ? "drop-shadow(0 0 15px rgba(255, 215, 0, 0.5))" : "none"
          }}
        />
        <h1 style={styles.title}>Thomas</h1>
        <p style={styles.subtitle}>Mensajería Ultra Rápida</p>
      </div>
      
      <div style={styles.authBox}>
        {isRegistering ? (
          <Register 
            onSwitchToLogin={() => setIsRegistering(false)} 
            isDarkMode={isDarkMode}
          />
        ) : (
          <Login 
            onLoginSuccess={(u) => setUser(u)} 
            onSwitchToRegister={() => setIsRegistering(true)} 
            isDarkMode={isDarkMode}
          />
        )}
      </div>

      <footer style={styles.footer}>
        &copy; 2025 Thomas Systems
      </footer>
      
    </div>
  );
}

export default App;