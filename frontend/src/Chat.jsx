import React, { useState, useEffect, useRef } from 'react';
import { 
    Zap, MessageSquare, LogOut, Sun, Moon, 
    Search, Plus, Send, Check 
} from 'lucide-react';

export default function Chat({ currentUser, isDarkMode, toggleTheme }) {
  // --- ESTADOS ---
  const [socket, setSocket] = useState(null);
  const [messages, setMessages] = useState([]); 
  const [input, setInput] = useState("");
  
  // UI States
  const [searchTerm, setSearchTerm] = useState("");
  
  // AHORA activeChatUser SERÁ UN OBJETO COMPLETO: { id: 1, username: "Nue27" }
  const [activeChatUser, setActiveChatUser] = useState(null); 
  
  // La lista de usuarios también será de objetos
  const [sidebarUsers, setSidebarUsers] = useState([]); 
  const [serverSearchResults, setServerSearchResults] = useState([]);
  
  const messagesEndRef = useRef(null);
  
  // Recuperamos el ID del usuario logueado (guardado en el Login corregido)
  const currentUserId = parseInt(localStorage.getItem("user_id") || "0"); 
  const currentUsername = localStorage.getItem("username") || currentUser; // Fallback al prop

  // --- HELPER: NORMALIZAR MENSAJES ---
  const normalizeMessage = (msg) => {
    return {
        id: msg.id || Math.random().toString(36),
        // Intentamos obtener nombres y IDs si vienen del backend
        sender_id: msg.sender_id, 
        sender: msg.sender || msg.sender_username || "Desconocido",
        recipient_id: msg.recipient_id,
        content: msg.content || msg.message || "",
        timestamp: msg.timestamp || msg.created_at || new Date().toISOString()
    };
  };

  // --- 1. CONEXIÓN WEBSOCKET Y CARGA DE SIDEBAR ---
  useEffect(() => {
    // A. Cargar lista de conversaciones (Barra lateral)
    if (currentUserId) {
        fetch(`http://localhost:8080/conversations?user_id=${currentUserId}`)
          .then((res) => res.json())
          .then((data) => {
            if (Array.isArray(data)) {
                // Asumimos que data es [{id: 1, username: "Pedro"}, ...]
                setSidebarUsers(data);
            }
          })
          .catch((err) => console.error("Error cargando conversaciones:", err));
    }

    // B. Conexión WebSocket
    const newSocket = new WebSocket(`ws://localhost:8080/ws?user_id=${currentUserId}&username=${currentUsername}`);
    
    newSocket.onopen = () => console.log("✅ Conectado al servidor WebSocket");

    newSocket.onmessage = (event) => {
      try {
        const rawMsg = JSON.parse(event.data);
        const incomingMsg = normalizeMessage(rawMsg);
        
        setMessages((prev) => {
             // Lógica para saber si el mensaje pertenece al chat abierto actualmente
             // Comparamos IDs si es posible, o nombres como respaldo
             const amISender = incomingMsg.sender === currentUsername;
             const isChatWithActiveUser = activeChatUser && (
                 (incomingMsg.sender === activeChatUser.username) || 
                 (amISender && incomingMsg.recipient_id === activeChatUser.id)
             );

             if (!isChatWithActiveUser) {
                // Si llega mensaje de alguien nuevo, agregarlo al sidebar
                if (!amISender && incomingMsg.sender) {
                    setSidebarUsers(prevUsers => {
                        // Evitar duplicados en el sidebar buscando por nombre
                        const exists = prevUsers.some(u => u.username === incomingMsg.sender);
                        if (!exists) {
                            // Creamos un objeto de usuario temporal
                            // OJO: Idealmente el WS debería mandar sender_id
                            const newUser = { 
                                id: incomingMsg.sender_id || 9999, // Fallback si el WS no manda ID
                                username: incomingMsg.sender 
                            }; 
                            return [newUser, ...prevUsers];
                        }
                        return prevUsers;
                    });
                }
                return prev; // No lo mezclamos en el chat actual
             }

             // Evitar duplicados por ID de mensaje
             const exists = prev.some(m => m.id === incomingMsg.id);
             if (exists) return prev;
             
             return [...prev, incomingMsg];
        });

      } catch (e) { console.error("Error parsing message:", e); }
    };

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(newSocket);
    return () => newSocket.close();
  }, [currentUserId, currentUsername, activeChatUser]); 

  // --- 2. CARGAR HISTORIAL AL CAMBIAR DE CHAT ---
  useEffect(() => {
    // Solo cargamos si tenemos un usuario activo y SU ID
    if (!activeChatUser || !activeChatUser.id) return;

    fetch(`http://localhost:8080/history?user_id=${currentUserId}&contact_id=${activeChatUser.id}`)
      .then(res => res.json())
      .then(data => {
          if(Array.isArray(data)) {
              setMessages(data.map(normalizeMessage));
          } else {
              setMessages([]);
          }
      })
      .catch(err => console.error("Error history:", err));

  }, [activeChatUser, currentUserId]);

  // --- 3. AUTO-SCROLL ---
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // --- 4. ENVIAR MENSAJE ---
  const sendMessage = () => {
    // Validamos que exista socket, texto y un usuario seleccionado CON ID
    if (socket && input.trim() && activeChatUser && activeChatUser.id) {
      
      const payload = {
        sender_id: currentUserId,      // Quién envía
        recipient_id: activeChatUser.id, // A quién (ID NUMÉRICO)
        content: input,
        username: currentUsername // Por si el backend lo usa para log
      };
      
      console.log("Enviando payload:", payload);
      socket.send(JSON.stringify(payload));

      // Optimistic UI (Mostrar mensaje inmediatamente)
      const timestamp = new Date().toISOString();
      setMessages((prev) => [...prev, normalizeMessage({
          sender: currentUsername,
          recipient_id: activeChatUser.id,
          content: input,
          timestamp: timestamp,
          id: "temp-" + Date.now()
      })]);
      
      setInput("");
    } else {
        console.error("No se pudo enviar: Faltan datos (ID de usuario o conexión)");
    }
  };

  // --- BÚSQUEDA ---
  useEffect(() => {
    if (!searchTerm || searchTerm.trim().length < 1) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setServerSearchResults([]);
        return;
    }
    const timer = setTimeout(() => {
        // Asumiendo que el endpoint devuelve array de objetos [{id, username, ...}]
        fetch(`http://localhost:8080/users/search?q=${searchTerm}`)
            .then(res => res.json())
            .then(data => setServerSearchResults(data || []))
            .catch(err => console.error(err));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Combinar lista sidebar y búsqueda.
  // Ahora displayList es una lista de OBJETOS, no strings.
  let displayList = searchTerm ? serverSearchResults : sidebarUsers;

  // ESTILOS
  const t = isDarkMode ? {
        bgApp: "#0a0a0a", bgSidebar: "#121212", bgNarrow: "#000000",
        textPrimary: "#ffffff", textSecondary: "#888888", accent: "#FFD700",          
        inputBg: "#1f1f1f", border: "#333333",
        msgSentBg: "#3d3500", msgSentText: "#FFD700",
        msgRecvBg: "#1f1f1f", msgRecvText: "#ffffff",
    } : {
        bgApp: "#f0f2f5", bgSidebar: "#ffffff", bgNarrow: "#f7f7f7",
        textPrimary: "#111b21", textSecondary: "#667781", accent: "#F4B400",
        inputBg: "#ffffff", border: "#e9edef",
        msgSentBg: "#fff9c4", msgSentText: "#111b21",
        msgRecvBg: "#ffffff", msgRecvText: "#111b21",
    };

  const styles = {
    container: { display: "flex", height: "100vh", width: "100vw", backgroundColor: t.bgApp, color: t.textPrimary, fontFamily: "'Segoe UI', sans-serif", overflow: "hidden" },
    narrowSidebar: { width: "60px", backgroundColor: t.bgNarrow, display: "flex", flexDirection: "column", alignItems: "center", padding: "15px 0", borderRight: `1px solid ${t.border}`, zIndex: 2 },
    iconButton: { color: t.textSecondary, padding: "12px", cursor: "pointer", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" },
    chatListSidebar: { width: "380px", display: "flex", flexDirection: "column", backgroundColor: t.bgSidebar, borderRight: `1px solid ${t.border}` },
    header: { padding: "15px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `1px solid ${t.border}` },
    searchContainer: { padding: "10px 15px", borderBottom: `1px solid ${t.border}`, display: "flex", alignItems: "center", gap: "8px" },
    searchInput: { width: "100%", padding: "10px", borderRadius: "8px", border: isDarkMode ? "none" : `1px solid ${t.border}`, backgroundColor: t.inputBg, color: t.textPrimary, outline: "none", fontSize: "14px" },
    userItem: { padding: "15px", display: "flex", alignItems: "center", cursor: "pointer", borderBottom: `1px solid ${t.border}`, transition: "background 0.2s" },
    chatArea: { flex: 1, display: "flex", flexDirection: "column", backgroundColor: t.bgApp, position: "relative" },
    messageRow: { display: "flex", width: "100%", marginBottom: "4px" },
    messageBubble: { 
        maxWidth: "65%", width: "fit-content", padding: "8px 12px", 
        borderRadius: "12px", fontSize: "14.5px", lineHeight: "1.4", 
        boxShadow: "0 1px 2px rgba(0,0,0,0.1)", position: "relative",
        wordBreak: "break-word", display: "flex", flexDirection: "column"
    },
  };

  if (!currentUser) return <div style={{padding: 20, color: t.textPrimary}}>Cargando...</div>;

  return (
    <div style={styles.container}>
      
      {/* 1. SIDEBAR ESTRECHA */}
      <div style={styles.narrowSidebar}>
          <div style={{display:'flex', flexDirection:'column', alignItems:'center', gap: '10px'}}>
            <div style={{marginBottom: "20px"}}><Zap size={28} color={t.accent} fill={t.accent} /></div>
            <div style={styles.iconButton}><MessageSquare size={24} /></div>
          </div>
          <div style={{marginTop:'auto', display:'flex', flexDirection:'column', gap:'10px'}}>
             <div style={styles.iconButton} onClick={toggleTheme}>{isDarkMode ? <Sun size={24} /> : <Moon size={24} />}</div>
             <button style={{color: "#d32f2f", background:"none", border:"none", cursor:"pointer", padding: "12px"}} onClick={() => window.location.reload()}><LogOut size={24} /></button>
          </div>
      </div>

      {/* 2. LISTA DE CHATS */}
      <div style={styles.chatListSidebar}>
        <div style={styles.header}>
           <div style={{display:'flex', alignItems:'center', gap:'10px'}}>
             <img src={`https://ui-avatars.com/api/?name=${currentUsername}&background=FFD700&color=000`} style={{ width: "40px", height: "40px", borderRadius: "50%" }} alt="Avatar"/>
             <span style={{fontWeight:'bold', fontSize:'16px'}}>{currentUsername}</span>
           </div>
           <div style={{color: t.accent, cursor:'pointer'}}><Plus size={24} /></div>
        </div>

        <div style={styles.searchContainer}>
            <Search size={18} color={t.textSecondary} />
            <input 
                type="text" placeholder="Buscar usuario..." 
                value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                style={styles.searchInput}
            />
        </div>

        <div style={{flex: 1, overflowY: "auto"}}>
          {displayList.length === 0 && (
              <div style={{padding:"20px", color: t.textSecondary, textAlign:"center", fontSize:"13px"}}>
                  {searchTerm ? "No se encontraron usuarios." : "No tienes chats recientes."}
              </div>
          )}
          
          {displayList.map((user, idx) => (
            <div key={user.id || idx} 
                 onClick={() => {
                     setActiveChatUser(user); // Guardamos el OBJETO completo
                     setSearchTerm("");
                     // Agregar a sidebar si no existe
                     if (!sidebarUsers.some(u => u.id === user.id)) {
                         setSidebarUsers([user, ...sidebarUsers]);
                     }
                 }}
                 style={{ 
                    ...styles.userItem, 
                    backgroundColor: activeChatUser?.id === user.id ? (isDarkMode ? "#2a2a2a" : "#e6e6e6") : "transparent",
                    borderLeft: activeChatUser?.id === user.id ? `4px solid ${t.accent}` : "4px solid transparent"
                }}
            >
                <div style={{width: "45px", height: "45px", borderRadius: "50%", background: isDarkMode ? "#333" : "#ddd", color: isDarkMode ? "#fff" : "#000", display:'flex', alignItems:'center', justifyContent:'center', marginRight: "15px", fontSize:'18px', fontWeight:'bold'}}>
                    {user.username ? user.username.charAt(0).toUpperCase() : "?"}
                </div>
                <div style={{flex: 1}}>
                    <span style={{color: t.textPrimary, fontWeight: "500"}}>{user.username}</span>
                </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. ÁREA DE CHAT */}
      <div style={styles.chatArea}>
        {activeChatUser ? (
          <>
            <div style={{...styles.header, backgroundColor: t.bgSidebar, zIndex: 2}}>
                <div style={{display:'flex', alignItems:'center'}}>
                    <div style={{width: 35, height: 35, borderRadius: '50%', background: t.accent, color:'black', display:'flex', alignItems:'center', justifyContent:'center', marginRight: 10, fontWeight:'bold'}}>
                        {activeChatUser.username.charAt(0)}
                    </div>
                    <h3 style={{margin: 0, fontSize: 16, color: t.textPrimary}}>{activeChatUser.username}</h3>
                </div>
            </div>

            <div style={{flex: 1, overflowY: "auto", padding: "20px 30px", display: "flex", flexDirection: "column", zIndex: 2}}>
               {messages.map((msg, index) => {
                  const isMe = msg.sender === currentUsername;
                  return (
                    <div key={index} style={{ ...styles.messageRow, justifyContent: isMe ? "flex-end" : "flex-start" }}>
                        <div style={{
                            ...styles.messageBubble,
                            backgroundColor: isMe ? t.msgSentBg : t.msgRecvBg,
                            color: isMe ? t.msgSentText : t.msgRecvText,
                            borderTopRightRadius: isMe ? 0 : 12,
                            borderTopLeftRadius: isMe ? 12 : 0,
                            border: `1px solid ${isDarkMode ? '#333' : '#ddd'}`,
                        }}>
                            <span style={{marginBottom: isMe ? '4px' : '0'}}>{msg.content}</span>
                            {isMe && <div style={{alignSelf: 'flex-end', opacity: 0.7, marginTop: '2px', lineHeight: 0}}><Check size={12} /></div>}
                        </div>
                    </div>
                  );
               })}
               <div ref={messagesEndRef} />
            </div>

            <div style={{padding: "15px", backgroundColor: t.bgSidebar, display: "flex", alignItems: "center", gap: "10px", zIndex: 2}}>
                <input 
                    type="text" value={input} onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                    placeholder="Escribe un mensaje..."
                    style={{flex: 1, padding: "12px 20px", borderRadius: "30px", border: isDarkMode ? `1px solid ${t.border}` : `1px solid #ccc`, background: t.inputBg, color: t.textPrimary, outline: "none"}}
                />
                <button onClick={sendMessage} style={{width:'45px', height:'45px', borderRadius:'50%', background: t.accent, border:'none', color: 'black', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center'}}>
                    <Send size={20} />
                </button>
            </div>
          </>
        ) : (
          <div style={{flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: t.textSecondary}}>
              <Zap size={80} fill={t.accent} />
              <h1 style={{fontSize: "42px", color: t.textPrimary, margin: 0}}>THOMAS</h1>
              <p>Selecciona un chat para comenzar</p>
          </div>
        )}
      </div>
    </div>
  );
}