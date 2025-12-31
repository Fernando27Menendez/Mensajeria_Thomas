import React, { useState } from 'react';
import { Eye, EyeOff, Lock, AlertCircle } from 'lucide-react';

export default function Login({ onLoginSuccess, onSwitchToRegister, isDarkMode }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const theme = {
      text: isDarkMode ? "#fff" : "#111",
      inputBg: isDarkMode ? "#333" : "#f9f9f9",
      inputBorder: isDarkMode ? "#555" : "#ccc",
      placeholder: isDarkMode ? "#aaa" : "#666",
      btnBg: "#FFD700",
      btnText: "#000000",
      btnHover: "#e6c200",
      error: "#ff4d4d"
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
        const response = await fetch("http://localhost:8080/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
        });

        if (response.ok) {
            const data = await response.json();
            console.log("Login exitoso:", data);

            // --- ¡AQUÍ ESTÁ EL CAMBIO IMPORTANTE! ---
            // Guardamos el ID que viene del backend para usarlo en el Chat
            if (data.user_id) {
                localStorage.setItem("user_id", data.user_id);
            } else {
                console.warn("El backend no devolvió user_id. El historial podría fallar.");
            }
            // ----------------------------------------

            onLoginSuccess(username); 
        } else {
            const errData = await response.json();
            setError(errData.error || "Credenciales incorrectas");
        }
    } catch (err) {
        console.error("Error de conexión:", err);
        setError("No se pudo conectar con el servidor");
    }
  };
  
  // ... (El resto de tus estilos y el return se mantienen igual) ...
  const inputStyle = {
    width: "100%", padding: "12px", paddingRight: "40px", 
    background: theme.inputBg, border: `1px solid ${theme.inputBorder}`,
    borderRadius: "8px", color: theme.text, outline: "none", boxSizing: "border-box", fontSize: "15px"
  };

  const eyeButtonStyle = {
    position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)",
    background: "none", border: "none", cursor: "pointer", color: theme.placeholder, display: "flex", alignItems: "center"
  };

  return (
    <div style={{ width: "100%" }}>
        <h2 style={{ textAlign: "center", color: theme.text, marginBottom: "25px", marginTop: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
          <Lock size={28} color={theme.btnBg} />
          Iniciar Sesión
        </h2>
        
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {error && (
            <div style={{ padding: "10px", backgroundColor: "rgba(255, 77, 77, 0.1)", border: `1px solid ${theme.error}`, borderRadius: "8px", color: theme.error, fontSize: "14px", display: "flex", alignItems: "center", gap: "8px" }}>
                <AlertCircle size={16} />
                {error}
            </div>
          )}

          <div>
            <input type="text" placeholder="Usuario" value={username} onChange={(e) => setUsername(e.target.value)} style={inputStyle} required />
          </div>
          
          <div style={{ position: "relative" }}>
            <input type={showPassword ? "text" : "password"} placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle} required />
            <button type="button" onClick={() => setShowPassword(!showPassword)} style={eyeButtonStyle}>
               {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <button type="submit" style={{ padding: "14px", backgroundColor: theme.btnBg, color: theme.btnText, border: "none", cursor: "pointer", fontWeight: "bold", borderRadius: "8px", fontSize: "16px", transition: "0.2s", marginTop: "10px" }} onMouseOver={(e) => e.target.style.backgroundColor = theme.btnHover} onMouseOut={(e) => e.target.style.backgroundColor = theme.btnBg}>
            Entrar
          </button>

          <button type="button" onClick={onSwitchToRegister} style={{ background: "transparent", color: theme.placeholder, border: "none", cursor: "pointer", textDecoration: "underline", fontSize: "0.9em", marginTop: "10px" }}>
            ¿No tienes cuenta? Regístrate aquí
          </button>
        </form>
    </div>
  );
}