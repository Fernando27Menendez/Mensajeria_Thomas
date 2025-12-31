import React, { useState } from 'react';
// 1. AÑADIMOS UserPlus A LAS IMPORTACIONES
import { Eye, EyeOff, CheckCircle, XCircle, UserPlus } from 'lucide-react';

export default function Register({ onSwitchToLogin, isDarkMode }) {
    // --- ESTADOS ---
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [countryCode, setCountryCode] = useState("+51");
    const [phoneNumber, setPhoneNumber] = useState("");
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");

    // --- VALIDACIONES ---
    const emailRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
    const hasValidEmail = emailRegex.test(email);
    const hasMinLength = password.length >= 8;
    const hasLettersAndNumbers = /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
    const passwordsMatch = password === confirmPassword && password.length > 0;
    const hasPhone = phoneNumber.trim().length > 6; 
    const isFormValid = hasMinLength && hasLettersAndNumbers && hasValidEmail && hasPhone && passwordsMatch && username.trim().length > 0;

    const countryCodes = [
        { code: "+51", country: "Perú 🇵🇪" },
        { code: "+52", country: "México 🇲🇽" },
        { code: "+57", country: "Colombia 🇨🇴" },
        { code: "+54", country: "Argentina 🇦🇷" },
        { code: "+34", country: "España 🇪🇸" },
        { code: "+1",  country: "USA 🇺🇸" },
        { code: "+56", country: "Chile 🇨🇱" },
    ];

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        if (!isFormValid) return;
        const fullPhone = `${countryCode}${phoneNumber}`;

        try {
            const response = await fetch("http://localhost:8080/auth/register", { 
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password, email, phone: fullPhone }),
            });
            const data = await response.json();

            if (response.ok) {
                setSuccessMsg("¡Cuenta creada! Redirigiendo...");
                setTimeout(() => { onSwitchToLogin(); }, 2000);
            } else {
                setErrorMsg(data.error || "Error al registrarse");
            }
        } catch (err) {
            console.log(err);
            setErrorMsg("Error de conexión con el servidor");
        }
    };

    // Estilos dinámicos
    const themeColor = isDarkMode ? "#fff" : "#111";
    const inputBg = isDarkMode ? "#333" : "#f9f9f9";
    const inputBorder = isDarkMode ? "#555" : "#ccc";

    const inputStyle = {
        width: "100%", padding: "10px", paddingRight: "40px",
        background: inputBg, border: `1px solid ${inputBorder}`,
        borderRadius: "5px", color: themeColor, boxSizing: "border-box", fontSize: "14px"
    };
    
    const wrapperStyle = { position: "relative", display: "flex", alignItems: "center" };
    
    const eyeBtnStyle = {
        position: "absolute", right: "10px", background: "none",
        border: "none", cursor: "pointer", color: "#aaa", display: "flex"
    };

    return (
        <div style={{ width: "100%" }}>
            {/* 2. HEADER ACTUALIZADO CON ÍCONO LUCIDE */}
            <h2 style={{ 
                textAlign: "center", 
                marginBottom: "20px", 
                marginTop: 0, 
                color: themeColor,
                display: "flex",            // Flexbox para alinear
                alignItems: "center",       // Centrado vertical
                justifyContent: "center",   // Centrado horizontal
                gap: "10px"                 // Espacio entre icono y texto
            }}>
                <UserPlus size={28} color="#FFD700" />
                Crear Cuenta
            </h2>

            {errorMsg && <div style={{ color: "#ff8787", marginBottom: "15px", padding: "10px", background: "rgba(255, 0, 0, 0.1)", borderRadius: "5px", fontSize: "0.9em" }}>⚠️ {errorMsg}</div>}
            {successMsg && <div style={{ color: "#69db7c", marginBottom: "15px", padding: "10px", background: "rgba(0, 255, 0, 0.1)", borderRadius: "5px", fontSize: "0.9em" }}>✅ {successMsg}</div>}

            <form onSubmit={handleSubmit}>
                
                {/* 1. USUARIO */}
                <div style={{ marginBottom: "15px" }}>
                    <label style={{ display: "block", marginBottom: "5px", color: isDarkMode?"#ccc":"#666", fontSize: "0.9em" }}>Usuario</label>
                    <input 
                        type="text" placeholder="Ej. juanperez" value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        style={inputStyle}
                    />
                </div>

                {/* 2. EMAIL */}
                <div style={{ marginBottom: "15px" }}>
                    <label style={{ display: "block", marginBottom: "5px", color: isDarkMode?"#ccc":"#666", fontSize: "0.9em" }}>Correo Electrónico</label>
                    <input 
                        type="email" placeholder="ejemplo@dominio.com" value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        style={{ ...inputStyle, borderColor: email.length > 0 && !hasValidEmail ? "#ff6b6b" : inputBorder }}
                    />
                    {email.length > 0 && !hasValidEmail && (
                        <ValidationMsg valid={false} text="Email inválido" />
                    )}
                </div>

                {/* 3. TELÉFONO */}
                <div style={{ marginBottom: "15px" }}>
                    <label style={{ display: "block", marginBottom: "5px", color: isDarkMode?"#ccc":"#666", fontSize: "0.9em" }}>Teléfono Móvil</label>
                    <div style={{ display: "flex", gap: "10px" }}>
                        <select 
                            value={countryCode} onChange={(e) => setCountryCode(e.target.value)}
                            style={{ ...inputStyle, width: "110px", cursor: "pointer", paddingRight: "10px" }}
                        >
                            {countryCodes.map((item) => (
                                <option key={item.code} value={item.code}>{item.country}</option>
                            ))}
                        </select>
                        <input 
                            type="number" placeholder="999 000 000" value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value)}
                            style={{ ...inputStyle, flex: 1 }}
                        />
                    </div>
                </div>

                {/* 4. CONTRASEÑA */}
                <div style={{ marginBottom: "15px" }}>
                    <label style={{ display: "block", marginBottom: "5px", color: isDarkMode?"#ccc":"#666", fontSize: "0.9em" }}>Contraseña</label>
                    <div style={wrapperStyle}>
                        <input 
                            type={showPassword ? "text" : "password"} value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            style={inputStyle}
                        />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} style={eyeBtnStyle}>
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                    <div style={{ marginTop: "5px", display: "flex", flexDirection: "column", gap: "2px" }}>
                        <ValidationMsg valid={hasMinLength} text="Mínimo 8 caracteres" />
                        <ValidationMsg valid={hasLettersAndNumbers} text="Letras y números" />
                    </div>
                </div>

                {/* 5. CONFIRMAR CONTRASEÑA */}
                <div style={{ marginBottom: "25px" }}>
                    <label style={{ display: "block", marginBottom: "5px", color: isDarkMode?"#ccc":"#666", fontSize: "0.9em" }}>Repetir Contraseña</label>
                    <div style={wrapperStyle}>
                        <input 
                            type={showConfirmPassword ? "text" : "password"} value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            style={{ ...inputStyle, borderColor: confirmPassword.length > 0 && !passwordsMatch ? "#ff6b6b" : inputBorder }}
                        />
                        <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={eyeBtnStyle}>
                            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                    {confirmPassword.length > 0 && (
                        <ValidationMsg valid={passwordsMatch} text={passwordsMatch ? "Coinciden" : "No coinciden"} />
                    )}
                </div>

                <button 
                    type="submit" disabled={!isFormValid}
                    style={{ 
                        width: "100%", padding: "12px", borderRadius: "6px",
                        // Usamos el amarillo de la marca si es válido
                        background: isFormValid ? "#FFD700" : "#444", 
                        color: isFormValid ? "#000" : "#888", border: "none", 
                        cursor: isFormValid ? "pointer" : "not-allowed",
                        fontWeight: "bold", fontSize: "16px", transition: "all 0.3s"
                    }}
                >
                    Registrarse
                </button>
            </form>

            <p style={{ marginTop: "20px", fontSize: "0.9em", color: "#aaa", textAlign: "center" }}>
                ¿Ya tienes cuenta? <span onClick={onSwitchToLogin} style={{ color: isDarkMode ? "#FFD700" : "#F4B400", cursor: "pointer", textDecoration: "underline" }}>Inicia sesión aquí</span>
            </p>
        </div>
    );
}

// Componente pequeño para los mensajes debajo de los inputs
function ValidationMsg({ valid, text }) {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "4px", fontSize: "0.8rem", color: valid ? "#69db7c" : "#888" }}>
            {valid ? <CheckCircle size={12} /> : <XCircle size={12} />}
            <span>{text}</span>
        </div>
    );
}