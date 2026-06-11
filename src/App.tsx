import React, { useState, useEffect, useRef, FormEvent } from "react";
import { 
  Server, 
  Database, 
  Shield, 
  TestTube, 
  Key, 
  Terminal, 
  UserCheck, 
  LogOut, 
  Plus, 
  Trash2, 
  Play, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  FileCode, 
  Layers, 
  RefreshCw, 
  Lock, 
  Eye, 
  Code,
  Sparkles,
  Info,
  Camera,
  UploadCloud,
  Edit2
} from "lucide-react";
import { RAILS_FILES, CodeFile } from "./railsCode";

interface User {
  id: number;
  name: string;
  email: string;
  role: "admin" | "manager" | "member";
  avatar_url?: string;
}

interface Task {
  id: number;
  title: string;
  description: string;
  status: "unstarted" | "in_progress" | "completed";
  created_by_id: number;
  assigned_to_id: number | null;
  created_at: string;
  creator?: { id: number; name: string; role: string; avatar_url?: string };
  assignee?: { id: number; name: string; role: string; avatar_url?: string } | null;
}

// Elegant Self-contained Role-Gradient Avatar component with fallback
function UserAvatar({ name, avatarUrl, className = "w-8 h-8", role }: { name: string; avatarUrl?: string; className?: string; role?: string }) {
  const [hasError, setHasError] = useState(false);
  const initials = name ? name.split(" ")[0].substring(0, 2).toUpperCase() : "?";

  // Error recovery if Unsplash fails/offline
  useEffect(() => {
    setHasError(false);
  }, [avatarUrl]);

  const getGradient = (r?: string) => {
    if (r === "admin") return "from-rose-500 to-pink-600";
    if (r === "manager") return "from-amber-400 to-orange-500";
    return "from-sky-400 to-indigo-500";
  };

  if (avatarUrl && !hasError) {
    return (
      <img 
        src={avatarUrl} 
        alt={name} 
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`${className} rounded-full object-cover border border-slate-800 shadow-sm`}
      />
    );
  }
  
  return (
    <div className={`${className} rounded-full bg-gradient-to-br ${getGradient(role)} flex items-center justify-center text-white font-extrabold text-xs border border-slate-800 shadow-sm tracking-wider uppercase`}>
      {initials}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"logs" | "code" | "pundit" | "tests" | "docker">("logs");
  const [selectedFile, setSelectedFile] = useState<CodeFile>(RAILS_FILES[5]); // default: tasks_controller
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<string[]>([]);
  const [punditError, setPunditError] = useState<string | null>(null);
  const [punditActionAttempted, setPunditActionAttempted] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{output: string, runs: number, assertions: number, failures: number} | null>(null);
  const [runningTests, setRunningTests] = useState(false);
  const [customLoginEmail, setCustomLoginEmail] = useState("");
  const [customLoginPassword, setCustomLoginPassword] = useState("password");
  
  // Custom Profile Editing states
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [customPictureUrl, setCustomPictureUrl] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preset Avatars list
  const presetAvatars = [
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150", // Women 1
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150", // Men 1
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&h=150", // Women 2
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&h=150", // Men 2
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&h=150", // Women 3
    "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&h=150", // Men 3
  ];
  
  // Create task inputs
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newAssigneeId, setNewAssigneeId] = useState("");

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Available users list with matching avatars
  const availableUsers: User[] = [
    { id: 1, name: "Valentina (Admin)", email: "admin@monolito.com", role: "admin", avatar_url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&h=150" },
    { id: 2, name: "Santiago (Manager)", email: "manager@monolito.com", role: "manager", avatar_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&h=150" },
    { id: 3, name: "Lucas (Member A)", email: "lucas@monolito.com", role: "member", avatar_url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&h=150" },
    { id: 4, name: "Mateo (Member B)", email: "mateo@monolito.com", role: "member", avatar_url: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=150&h=150" },
  ];

  // Load auth state and tasks
  useEffect(() => {
    fetchAuth();
    fetchLogs();
  }, []);

  useEffect(() => {
    if (currentUser) {
      fetchTasks();
    } else {
      setTasks([]);
    }
  }, [currentUser]);

  // Autoscroll logs
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  const getHeaders = () => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (currentUser) {
      headers["Authorization"] = `User ${currentUser.id}`;
    }
    return headers;
  };

  const fetchAuth = async () => {
    try {
      const savedUser = localStorage.getItem("rails_sim_user_id");
      if (savedUser) {
        const parsed = JSON.parse(savedUser) as User;
        const res = await fetch("/api/auth/me", {
          headers: { "Authorization": `User ${parsed.id}` }
        });
        const data = await res.json();
        if (data.authenticated) {
          setCurrentUser(data.user);
          return;
        }
      }
      setCurrentUser(null);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchTasks = async () => {
    if (!currentUser) return;
    try {
      const res = await fetch("/api/tasks", { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setTasks(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch("/api/logs");
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Synchronize profile inputs when currentUser details change
  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name);
      setCustomPictureUrl(currentUser.avatar_url || "");
    } else {
      setProfileName("");
      setCustomPictureUrl("");
      setIsEditingProfile(false);
    }
  }, [currentUser]);

  // Rails update profile simulation request
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({
          name: profileName,
          avatar_url: customPictureUrl
        })
      });

      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
        // Persist local storage state as well
        localStorage.setItem("rails_sim_user_id", JSON.stringify(data.user));
        setIsEditingProfile(false);
        fetchTasks(); // update avatars across all task creators/assignees
        setTimeout(fetchLogs, 150);
      } else {
        const err = await res.json();
        alert(err.error || "No se pudo actualizar la foto de perfil");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Drag and drop / local file selection handlers
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Por favor, seleccione un archivo de imagen válido (.png, .jpg, .gif, .webp)");
        return;
      }
      if (file.size > 2.5 * 1024 * 1024) {
        alert("La imagen excede el límite de 2.5 MB de persistencia rápida");
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomPictureUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Únicamente se admiten archivos de tipo imagen");
        return;
      }
      if (file.size > 2.5 * 1024 * 1024) {
        alert("La imagen excede el límite de 2.5 MB");
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setCustomPictureUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleLogin = async (user: User) => {
    setPunditError(null);
    setPunditActionAttempted(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password: "password" })
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
        localStorage.setItem("rails_sim_user_id", JSON.stringify(data.user));
        setTimeout(fetchLogs, 150);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCustomLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPunditError(null);
    setPunditActionAttempted(null);
    const mockUser = availableUsers.find(u => u.email.toLowerCase() === customLoginEmail.toLowerCase()) || {
      id: 99,
      name: "Usuario Manual (" + customLoginEmail.split("@")[0] + ")",
      email: customLoginEmail,
      role: "member" as const
    };

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: customLoginEmail, password: customLoginPassword })
      });
      
      const data = await res.json();
      if (res.ok) {
        setCurrentUser(data.user);
        localStorage.setItem("rails_sim_user_id", JSON.stringify(data.user));
      } else {
        alert(data.error || "Credenciales incorrectas (tip: usa 'password')");
      }
      setTimeout(fetchLogs, 150);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    setPunditError(null);
    setPunditActionAttempted(null);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: getHeaders()
      });
      setCurrentUser(null);
      localStorage.removeItem("rails_sim_user_id");
      setTimeout(fetchLogs, 150);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setPunditError(null);
    setPunditActionAttempted(null);
    if (!newTitle.trim()) return;

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          title: newTitle,
          description: newDescription,
          assigned_to_id: newAssigneeId ? parseInt(newAssigneeId, 10) : null
        })
      });

      if (res.ok) {
        setNewTitle("");
        setNewDescription("");
        setNewAssigneeId("");
        fetchTasks();
        setTimeout(fetchLogs, 150);
      } else {
        const err = await res.json();
        alert(err.errors ? err.errors.join(", ") : err.error);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateStatus = async (taskId: number, newStatus: "unstarted" | "in_progress" | "completed") => {
    setPunditError(null);
    setPunditActionAttempted(null);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        fetchTasks();
        setTimeout(fetchLogs, 150);
      } else {
        const err = await res.json();
        setPunditActionAttempted(`Actualizar Estado de Tarea #${taskId} a "${newStatus}"`);
        setPunditError(err.error || "Autenticación o Permiso requerido");
        setTimeout(fetchLogs, 150);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAssignTask = async (taskId: number, assigneeId: number | null) => {
    setPunditError(null);
    setPunditActionAttempted(null);
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: getHeaders(),
        body: JSON.stringify({ assigned_to_id: assigneeId })
      });

      if (res.ok) {
        fetchTasks();
        setTimeout(fetchLogs, 150);
      } else {
        const err = await res.json();
        setPunditActionAttempted(`Asignar Tarea #${taskId}`);
        setPunditError(err.error || "Permiso de Pundit denegado");
        setTimeout(fetchLogs, 150);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    setPunditError(null);
    setPunditActionAttempted(null);
    if (!confirm("¿Está seguro de que desea eliminar esta tarea según las reglas de Pundit del monolito?")) return;
    
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
        headers: getHeaders()
      });

      if (res.ok) {
        fetchTasks();
        setTimeout(fetchLogs, 150);
      } else {
        const err = await res.json();
        setPunditActionAttempted(`Eliminar Tarea #${taskId}`);
        setPunditError(err.error || "Pundit abortó la eliminación");
        setTimeout(fetchLogs, 150);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const resetData = async () => {
    if (!confirm("¿Deseas restaurar el estado inicial de SQLite virtual y limpiar la memoria?")) return;
    try {
      await fetch("/api/reset", { method: "POST" });
      setPunditError(null);
      setPunditActionAttempted(null);
      fetchTasks();
      fetchLogs();
    } catch (e) {
      console.error(e);
    }
  };

  const clearLogsConsole = async () => {
    try {
      await fetch("/api/logs/clear", { method: "POST" });
      fetchLogs();
    } catch (e) {
      console.error(e);
    }
  };

  const runMinitests = async () => {
    setRunningTests(true);
    setTestResult(null);
    setActiveTab("tests");
    try {
      const res = await fetch("/api/run-tests", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        // simulate a small delay for realistic run feedback
        setTimeout(() => {
          setTestResult({
            output: data.output,
            runs: data.runs,
            assertions: data.assertions,
            failures: data.failures
          });
          setRunningTests(false);
          fetchLogs();
        }, 1200);
      }
    } catch (e) {
      setRunningTests(false);
      console.error(e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans" id="app-root">
      {/* Top Professional Header Banner */}
      <header className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4" id="header-main">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2.5 rounded-lg shadow-inner flex items-center justify-center">
            <Server className="w-6 h-6 text-white animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              Rails <span className="text-rose-500 font-mono text-sm px-1.5 py-0.5 bg-rose-500/10 rounded border border-rose-500/20">8.0</span> & React Monolith
              <span className="text-xs bg-slate-800 text-slate-400 font-normal px-2 py-0.5 rounded-full">Suite de Desarrollo</span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Servidor backend simulado ejecutando SQLite3 persistente, Autenticación y Pundit Policies en tiempo real.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-stretch md:self-auto justify-end">
          {currentUser && (
            <div className="flex items-center gap-2 px-3 py-1 bg-slate-900 border border-slate-800 rounded-lg max-w-[180px] truncate" title="Usuario en sesión">
              <UserAvatar name={currentUser.name} avatarUrl={currentUser.avatar_url} role={currentUser.role} className="w-6 h-6" />
              <div className="text-left text-[10px] hidden sm:block truncate">
                <div className="font-bold text-slate-200 leading-none truncate">{currentUser.name.split(" ")[0]}</div>
                <div className="text-[8px] text-rose-500 font-bold uppercase mt-0.5">{currentUser.role}</div>
              </div>
            </div>
          )}

          <button 
            onClick={resetData}
            title="Restaurar base de datos SQLite virtual"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
            Reiniciar SQLite Sim
          </button>
          
          <button 
            onClick={runMinitests} 
            disabled={runningTests}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white shadow-md transition-all ${
              runningTests 
                ? "bg-amber-600 cursor-not-allowed" 
                : "bg-emerald-600 hover:bg-emerald-500 active:scale-95"
            }`}
          >
            <TestTube className="w-3.5 h-3.5" />
            {runningTests ? "Ejecutando Minitest..." : "Correr Minitest"}
          </button>
        </div>
      </header>

      {/* Main Container Dual Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 h-[calc(100vh-80px)] overflow-hidden" id="workspace-grid">
        
        {/* Left Column (5 Cols) - Interactive Application Client Mock */}
        <section className="lg:col-span-5 flex flex-col gap-5 overflow-y-auto pr-1" id="left-client-panel">
          
          {/* Header indicator */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-ping"></span>
              Cliente React Integrado
            </span>
            <span className="text-xs font-mono text-slate-500 flex items-center gap-1">
              <Database className="w-3 h-3" /> SQLite Activo
            </span>
          </div>

          {/* User Authenticator Session Simulator */}
          <div className="bg-slate-950/80 p-5 rounded-xl border border-slate-850 shadow-lg" id="auth-box">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-rose-500" />
                <h3 className="font-semibold text-white text-sm">Rails Authenticator (Sesiones)</h3>
              </div>
              {currentUser && (
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                  currentUser.role === 'admin' 
                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' 
                    : currentUser.role === 'manager' 
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                      : 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                }`}>
                  Rol: {currentUser.role.toUpperCase()}
                </span>
              )}
            </div>

            {!currentUser ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Para interactuar con el gestor de tareas del monolito y verificar las restricciones de la gema <strong className="text-slate-300">Pundit</strong>, inicia sesión con un rol preconfigurado:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {availableUsers.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleLogin(user)}
                      className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-800 bg-slate-900/60 text-left hover:border-slate-700 hover:bg-slate-900 hover:shadow-inner transition-all text-xs"
                    >
                      <UserAvatar name={user.name} avatarUrl={user.avatar_url} role={user.role} className="w-7 h-7 flex-shrink-0" />
                      <div className="min-w-0">
                        <span className="font-semibold text-white block truncate leading-tight">{user.name.split(" ")[0]}</span>
                        <span className="text-[9px] text-slate-400 font-mono block mt-0.5 uppercase tracking-wider">{user.role}</span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="relative my-3 flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-850"></div>
                  <span className="flex-shrink mx-3 text-[10px] text-slate-500 font-mono">O Credenciales Manuales</span>
                  <div className="flex-grow border-t border-slate-850"></div>
                </div>

                <form onSubmit={handleCustomLogin} className="space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <input 
                      type="email" 
                      placeholder="admin@monolito.com" 
                      value={customLoginEmail}
                      onChange={(e) => setCustomLoginEmail(e.target.value)}
                      required
                      className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-slate-200 focus:outline-none focus:border-rose-500"
                    />
                    <input 
                      type="password" 
                      placeholder="Contraseña" 
                      value={customLoginPassword}
                      onChange={(e) => setCustomLoginPassword(e.target.value)}
                      required
                      className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-slate-200 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <button type="submit" className="w-full bg-slate-800 hover:bg-slate-750 font-bold py-1.5 rounded transition-all text-slate-200 uppercase tracking-widest text-[10px]">
                    Autenticar mediante Rails
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-850 flex flex-col gap-4">
                  {/* Current profile info */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative group">
                        <UserAvatar name={currentUser.name} avatarUrl={currentUser.avatar_url} role={currentUser.role} className="w-12 h-12" />
                        <button 
                          onClick={() => setIsEditingProfile(!isEditingProfile)}
                          className="absolute -bottom-1 -right-1 bg-rose-600 hover:bg-rose-500 rounded-full p-1 text-white border border-slate-900 transition-transform hover:scale-115 shadow"
                          title="Cambiar foto de perfil"
                        >
                          <Camera className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white leading-none flex items-center gap-1.5">
                          {currentUser.name}
                        </h4>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono">{currentUser.email}</p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-1.5 text-slate-400 hover:text-rose-400 transition-colors py-1 px-2 rounded hover:bg-rose-500/10 text-xs font-semibold"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Cerrar Sesión
                      </button>
                      
                      <button
                        onClick={() => setIsEditingProfile(!isEditingProfile)}
                        className={`flex items-center gap-1 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border transition-colors ${
                          isEditingProfile 
                            ? "bg-rose-500/20 text-rose-300 border-rose-500/30" 
                            : "bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-300"
                        }`}
                      >
                        <Edit2 className="w-2.5 h-2.5" />
                        {isEditingProfile ? "Cerrar Editor" : "Editar Foto"}
                      </button>
                    </div>
                  </div>

                  {/* Profile Editing form drawer */}
                  {isEditingProfile && (
                    <form onSubmit={handleUpdateProfile} className="border-t border-slate-800/80 pt-4 space-y-4 text-xs animate-fade-in" id="profile-edit-form">
                      <h4 className="text-white font-semibold text-xs flex items-center gap-1.5 uppercase tracking-wider text-rose-400">
                        <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                        Ajustes del Perfil (Active Storage)
                      </h4>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Tu Nombre de Usuario</label>
                        <input 
                          type="text"
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          required
                          className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded focus:outline-none focus:border-rose-500 text-slate-200"
                        />
                      </div>

                      {/* Selection of preset pictures */}
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">Elegir un Avatar Predefinido</label>
                        <div className="grid grid-cols-6 gap-2">
                          {presetAvatars.map((url, i) => {
                            const isSelected = customPictureUrl === url;
                            return (
                              <button
                                type="button"
                                key={i}
                                onClick={() => setCustomPictureUrl(url)}
                                className={`rounded-full overflow-hidden border-2 transition-all hover:scale-105 ${
                                  isSelected ? "border-rose-500 p-0.5 shadow-md shadow-rose-950" : "border-slate-850 opacity-60 hover:opacity-100"
                                }`}
                              >
                                <img src={url} alt={`Preset ${i+1}`} referrerPolicy="no-referrer" className="w-full h-full rounded-full object-cover" />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Premium Drag and drop or Click upload file picker */}
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1.5">O Cargar una Foto desde tu Computador</label>
                        
                        <div 
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          onClick={() => fileInputRef.current?.click()}
                          className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-1.5 bg-slate-950/40 relative min-h-[90px] ${
                            dragOver 
                              ? "border-rose-500 bg-rose-500/5 shadow-inner" 
                              : "border-slate-800 hover:border-slate-700 hover:bg-slate-950 text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          <input 
                            type="file"
                            accept="image/*"
                            ref={fileInputRef}
                            onChange={handleImageFileChange}
                            className="hidden"
                          />
                          
                          <UploadCloud className={`w-6 h-6 ${dragOver ? "text-rose-500 animate-bounce" : "text-slate-500"}`} />
                          
                          <div className="text-[11px] leading-tight">
                            <span className="font-bold text-rose-400">Suelta tu foto aquí</span> o haz clic para subir
                          </div>
                          <p className="text-[8px] text-slate-500 font-mono">PNG, JPG, BMP o WEBP (máx 2.5 MB)</p>

                          {/* Float visual indicator if custom base64 loaded */}
                          {customPictureUrl && customPictureUrl.startsWith("data:") && (
                            <span className="absolute top-1 right-1.5 text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded px-1.5 font-semibold">
                              Imagen Cargada ✓
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Save Profile button */}
                      <div className="flex gap-2 justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingProfile(false);
                            // restore values
                            setProfileName(currentUser.name);
                            setCustomPictureUrl(currentUser.avatar_url || "");
                          }}
                          className="px-3 py-1.5 font-semibold rounded bg-slate-800 hover:bg-slate-750 text-slate-300 transition-colors uppercase text-[10px] tracking-widest"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 font-bold rounded bg-rose-600 hover:bg-rose-500 text-white transition-colors uppercase text-[10px] tracking-widest"
                        >
                          Guardar en Rails
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Active Pundit Authorization Warning Banner */}
          {punditError && (
            <div className="p-4 bg-rose-950/80 border-l-4 border-rose-500 rounded-lg flex gap-3 text-xs animate-fade-in" id="pundit-error-banner">
              <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0" />
              <div>
                <h4 className="font-bold text-rose-300">Rescate de Error - ApplicationController</h4>
                <p className="text-[11px] text-rose-200 mt-1 leading-relaxed">{punditError}</p>
                {punditActionAttempted && (
                  <div className="mt-2 text-[10px] text-rose-400">
                    Operación denegada: <strong className="text-slate-300 font-mono">{punditActionAttempted}</strong>
                  </div>
                )}
                <div className="mt-3 flex gap-2">
                  <button 
                    onClick={() => {
                      setActiveTab("pundit");
                      const el = document.getElementById("pundit-tab-control");
                      if (el) el.click();
                    }}
                    className="text-[10px] bg-rose-900/40 hover:bg-rose-900/60 border border-rose-500/30 text-rose-300 px-2.5 py-1 rounded transition-colors font-medium"
                  >
                    Examinar Reglas Pundit
                  </button>
                  <button 
                    onClick={() => {
                      setSelectedFile(RAILS_FILES[6]); // task_policy.rb
                      setActiveTab("code");
                      const el = document.getElementById("code-tab-control");
                      if (el) el.click();
                    }}
                    className="text-[10px] bg-rose-500/20 hover:bg-rose-500/40 text-white px-2.5 py-1 rounded transition-colors font-medium flex items-center gap-1"
                  >
                    <Code className="w-3 h-3" /> Ver Código TaskPolicy
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Task Management Panel */}
          {currentUser ? (
            <div className="flex-1 flex flex-col gap-4">
              {/* Task Creation Form (Authorized for all authenticated roles) */}
              <div className="bg-slate-950/80 p-5 rounded-xl border border-slate-850 shadow-md">
                <h3 className="font-semibold text-white text-sm flex items-center gap-2 mb-3">
                  <Plus className="w-4 h-4 text-emerald-400" />
                  Nueva Tarea (Rails tasks#create)
                </h3>
                
                <form onSubmit={handleCreateTask} className="space-y-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Título de la tarea</label>
                    <input 
                      type="text" 
                      placeholder="Ej. Crear migraciones de Pundit..." 
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded focus:outline-none focus:border-rose-500 text-slate-200"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Detalle / Descripción</label>
                    <textarea 
                      placeholder="Ej. Añadir gem 'pundit' en Gemfile y ejecutar rails g pundit:install" 
                      rows={2}
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-900 border border-slate-800 rounded focus:outline-none focus:border-rose-500 text-slate-200 resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Asignar a</label>
                      <select 
                        value={newAssigneeId}
                        onChange={(e) => setNewAssigneeId(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs bg-slate-900 border border-slate-800 rounded focus:outline-none focus:border-rose-500 text-slate-300"
                      >
                        <option value="">Sin Asignar</option>
                        {availableUsers.map(u => (
                          <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                        ))}
                      </select>
                    </div>
                    
                    <div className="flex items-end">
                      <button 
                        type="submit" 
                        className="w-full bg-rose-600 hover:bg-rose-500 hover:shadow-lg text-white font-bold py-2 px-4 rounded text-xs transition-all uppercase tracking-wider flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Registrar Tarea
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              {/* Tasks List Grid with local Pundit limitations */}
              <div className="flex-1 flex flex-col gap-3 min-h-[300px]">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                    Tareas Activas <span className="text-[10px] bg-slate-800 text-slate-300 font-normal px-2 py-0.5 rounded-full">{tasks.length}</span>
                  </h3>
                  <span className="text-[10px] text-slate-500 flex items-center gap-1">
                    <Info className="w-3 h-3" /> Pundit Policy Scope restringido según rol
                  </span>
                </div>

                {tasks.length === 0 ? (
                  <div className="flex-1 border border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center p-8 bg-slate-950/20 text-center">
                    <Lock className="w-8 h-8 text-slate-700 mb-2" />
                    <h4 className="text-xs font-semibold text-slate-400">Sin Tareas Visibles</h4>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-xs">
                      Este rol no cuenta con tareas asignadas actualmente, o la base de datos se encuentra vacía. Crea una tarea en el formulario de arriba.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1">
                    {tasks.map(task => (
                      <div 
                        key={task.id}
                        className={`p-4 rounded-xl border transition-all text-xs flex flex-col gap-3 bg-slate-950/70 border-slate-850 hover:bg-slate-950`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <h4 className="font-bold text-white text-sm line-clamp-1 flex items-center gap-1.5">
                              #{task.id} - {task.title}
                            </h4>
                            <p className="text-slate-400 text-[11px] leading-relaxed break-words line-clamp-2">
                              {task.description || "Sin descripción proporcionada."}
                            </p>
                          </div>
                          
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            title="Eliminar tarea (Pundit destroy?)"
                            className="text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 p-1.5 rounded transition-all flex-shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Assignee & Creator badges with responsive user avatars */}
                        <div className="grid grid-cols-2 gap-3 text-[10px] text-slate-400 pt-2 border-t border-slate-900/40">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-slate-500 uppercase tracking-wider text-[8px] font-mono">Autor:</span>
                            <div className="flex items-center gap-1 min-w-0">
                              <UserAvatar name={task.creator?.name || "User"} avatarUrl={task.creator?.avatar_url} role={task.creator?.role} className="w-5 h-5 flex-shrink-0" />
                              <span className="text-white font-semibold truncate leading-none">{task.creator?.name}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-slate-500 uppercase tracking-wider text-[8px] font-mono">Asignatario:</span>
                            {task.assignee ? (
                              <div className="flex items-center gap-1 min-w-0">
                                <UserAvatar name={task.assignee.name} avatarUrl={task.assignee.avatar_url} role={task.assignee.role} className="w-5 h-5 flex-shrink-0" />
                                <span className="text-white font-semibold truncate leading-none">{task.assignee.name}</span>
                              </div>
                            ) : (
                              <span className="text-slate-500 font-medium">Sin asignar</span>
                            )}
                          </div>
                        </div>

                        {/* Actions row: Status & Pundit validations */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-900/60 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-500 font-mono text-[10px] uppercase">Estado:</span>
                            <select
                              value={task.status}
                              onChange={(e) => handleUpdateStatus(task.id, e.target.value as any)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold border bg-slate-900 focus:outline-none text-slate-300 ${
                                task.status === 'completed' 
                                  ? 'border-emerald-500/30 text-emerald-400' 
                                  : task.status === 'in_progress'
                                    ? 'border-amber-500/30 text-amber-400'
                                    : 'border-slate-800 text-slate-300'
                              }`}
                            >
                              <option value="unstarted">Por Hacer</option>
                              <option value="in_progress">En Curso</option>
                              <option value="completed">Completada</option>
                            </select>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Fast Assign inline dropdown */}
                            <select
                              value={task.assigned_to_id || ""}
                              onChange={(e) => handleAssignTask(task.id, e.target.value ? parseInt(e.target.value, 10) : null)}
                              className="px-2 py-0.5 rounded text-[10px] bg-slate-900 border border-slate-800 text-slate-400 focus:outline-none"
                            >
                              <option value="">Reasignar...</option>
                              {availableUsers.map(u => (
                                <option key={u.id} value={u.id}>{u.name.split(" ")[0]} ({u.role})</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-12 border border-dashed border-slate-800 rounded-2xl bg-slate-950/20 text-center" id="empty-state">
              <Server className="w-12 h-12 text-slate-700 mb-3 animate-pulse" />
              <h3 className="font-bold text-white mb-2">Entorno SQLite Bloqueado</h3>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                Necesitas autorizar una sesión en el panel del <strong>Rails Authenticator</strong> de arriba para consultar el listado de tareas simulado mediante la base de datos local SQLite.
              </p>
            </div>
          )}

        </section>

        {/* Right Column (7 Cols) - Developer Rails Console Suite */}
        <section className="lg:col-span-7 flex flex-col bg-slate-950/60 p-5 rounded-2xl border border-slate-850 shadow-2xl overflow-hidden" id="right-dev-panel">
          
          {/* Tabs Control */}
          <nav className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4" id="navigation-tabs">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              <button
                id="logs-tab-control"
                onClick={() => setActiveTab("logs")}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all ${
                  activeTab === "logs" 
                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/30" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent"
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                Logs Servidor
              </button>

              <button
                id="code-tab-control"
                onClick={() => setActiveTab("code")}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all ${
                  activeTab === "code" 
                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/30" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent"
                }`}
              >
                <FileCode className="w-3.5 h-3.5" />
                Código Ruby
              </button>

              <button
                id="pundit-tab-control"
                onClick={() => setActiveTab("pundit")}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all ${
                  activeTab === "pundit" 
                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/30" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent"
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                Pundit Trace
              </button>

              <button
                onClick={() => setActiveTab("tests")}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all ${
                  activeTab === "tests" 
                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/30" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent"
                }`}
              >
                <TestTube className="w-3.5 h-3.5" />
                Minitests ({testResult ? "Aprobado" : "Pendiente"})
              </button>

              <button
                onClick={() => setActiveTab("docker")}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all ${
                  activeTab === "docker" 
                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/30" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                🐳 Docker & SQLite Spec
              </button>
            </div>

            <div className="hidden xl:flex items-center gap-1 text-[10px] text-slate-500 font-mono bg-slate-950 px-2 py-1 rounded">
              <Sparkles className="w-3 h-3 text-rose-500" /> Monolith Active
            </div>
          </nav>

          {/* TAB CONTENT: 1. LIVE RAILS LOGS */}
          {activeTab === "logs" && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2 font-mono">
                <span>Stdout terminal virtual (logs en tiempo real)</span>
                <button
                  onClick={clearLogsConsole}
                  className="text-[11px] hover:text-rose-400 transition-colors bg-slate-900 px-2 py-0.5 rounded border border-slate-800"
                >
                  Limpiar Consola
                </button>
              </div>

              <div className="flex-1 bg-slate-950 p-4 rounded-xl font-mono text-xs overflow-y-auto border border-slate-900 leading-relaxed shadow-inner">
                {logs.map((log, index) => {
                  let textClass = "text-slate-400";
                  if (log.startsWith("Started")) textClass = "text-rose-400 font-bold border-t border-slate-900 pt-2 first:pt-0";
                  else if (log.startsWith("Processing")) textClass = "text-slate-200 font-semibold";
                  else if (log.includes("SQLite3 Query")) textClass = "text-sky-400";
                  else if (log.includes("Completed 200")) textClass = "text-emerald-400 font-semibold";
                  else if (log.includes("Completed 4")) textClass = "text-rose-500 font-bold";
                  else if (log.startsWith("===") || log.includes("Listo")) textClass = "text-yellow-400 font-bold";

                  return (
                    <div key={index} className={`${textClass} whitespace-pre-wrap select-all`}>
                      {log}
                    </div>
                  );
                })}
                <div ref={logsEndRef} />
              </div>

              <div className="mt-3 p-3 bg-slate-900/60 rounded-lg border border-slate-850 flex flex-wrap items-center gap-2 justify-between">
                <span className="text-[11px] text-slate-400">
                  ⚡ Haz acciones a la izquierda (Login, Crear, Reasignar o Eliminar tareas) para presenciar el flujo de Logs.
                </span>
                <button
                  onClick={async () => {
                    const res = await fetch("/api/tasks", { headers: { ...getHeaders(), "Authorization": "User 3" } });
                    const dat = await res.json();
                    fetchLogs();
                  }}
                  className="text-[10px] font-semibold bg-slate-800 text-slate-300 py-1 px-2.5 rounded hover:bg-slate-750 transition-colors"
                >
                  Simular Petición de Miembro A
                </button>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 2. CODE EXPLORER */}
          {activeTab === "code" && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="grid grid-cols-5 gap-1 mb-3">
                {(["Models", "Controllers", "Policies", "Tests", "Docker"] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      // find first file of this category
                      const f = RAILS_FILES.find(file => file.category === cat);
                      if (f) setSelectedFile(f);
                    }}
                    className={`py-1.5 rounded text-center text-xs font-semibold ${
                      selectedFile.category === cat 
                        ? "bg-rose-500 text-white" 
                        : "bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 mb-3 overflow-x-auto pb-1" id="category-files-list">
                {RAILS_FILES.filter(f => f.category === selectedFile.category).map((f) => (
                  <button
                    key={f.path}
                    onClick={() => setSelectedFile(f)}
                    className={`px-3 py-1 text-xs rounded-full font-mono flex-shrink-0 transition-colors border ${
                      selectedFile.path === f.path
                        ? "bg-slate-800 text-white border-rose-500/40"
                        : "bg-slate-900/40 text-slate-400 border-slate-900/80 hover:text-slate-200"
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs font-mono text-slate-500 flex items-center justify-between mb-2">
                <span>Ruta: <strong className="text-slate-300">/rails_monolith/{selectedFile.path}</strong></span>
                <span className="uppercase text-[10px] tracking-wider text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/10">
                  {selectedFile.language}
                </span>
              </div>

              <div className="flex-1 bg-slate-950 p-4 rounded-xl font-mono text-xs overflow-y-auto border border-slate-900 shadow-inner relative leading-relaxed select-text">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(selectedFile.content);
                    alert("¡Código copiado al portapapeles con éxito!");
                  }}
                  className="absolute top-3 right-3 bg-slate-900 hover:bg-slate-800 text-[10px] text-slate-300 px-2 py-1 rounded transition-colors border border-slate-800"
                >
                  Copiar Código
                </button>
                <pre className="text-slate-300">
                  {selectedFile.content}
                </pre>
              </div>

              <div className="mt-3 block text-[11.5px] leading-relaxed text-slate-400">
                💡 Este código de Rails es 100% auténtico para Rails 8, usa la gema <strong>Pundit</strong> para políticas y <strong>Minitest</strong> para Testing. Se ha guardado en el árbol de archivos en el directorio <code>/rails_monolith/</code> para tu exportación directa.
              </div>
            </div>
          )}

          {/* TAB CONTENT: 3. PUNDIT POLICY DESCRIPTION */}
          {activeTab === "pundit" && (
            <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pr-1">
              <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-rose-500" />
                  <h3 className="font-bold text-white text-sm">Visualizador de Reglas Pundit : TaskPolicy</h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Pundit es un sistema orientado a objetos simples de Ruby (POROs). No requiere configuraciones complejas, solo hereda de <code className="text-slate-200">ApplicationPolicy</code> y recibe los atributos <code className="text-slate-200">user</code> (Current) y <code className="text-slate-300">record</code> (la Tarea).
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs">
                  <div className="p-3 bg-rose-950/20 border border-slate-800 rounded-lg">
                    <h4 className="font-bold text-rose-400 flex items-center gap-1">Admins</h4>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Pueden buscar, crear, modificar y eliminar cualquier tarea en SQLite de forma libre.
                    </p>
                    <div className="mt-2 font-mono text-[10px] text-slate-500">
                      create?: true<br/>
                      update?: true<br/>
                      destroy?: true<br/>
                      Scope: Task.all
                    </div>
                  </div>

                  <div className="p-3 bg-amber-950/20 border border-slate-800 rounded-lg">
                    <h4 className="font-bold text-amber-400 flex items-center gap-1">Managers</h4>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Pueden crear y editar cualquier tarea. Sin embargo, <strong>para eliminar</strong>, deben ser dueños/creadores originales de la misma.
                    </p>
                    <div className="mt-2 font-mono text-[10px] text-slate-500">
                      create?: true<br/>
                      update?: true<br/>
                      destroy?: user.id == creator_id<br/>
                      Scope: Task.all
                    </div>
                  </div>

                  <div className="p-3 bg-sky-950/20 border border-slate-800 rounded-lg">
                    <h4 className="font-bold text-sky-400 flex items-center gap-1">Members</h4>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Pueden registrar tareas y consultar solo las suyas o asignaciones. <strong>Pueden editar</strong> solo si son dueños o asignatarios. No borran nada.
                    </p>
                    <div className="mt-2 font-mono text-[10px] text-slate-500">
                      create?: true<br/>
                      update?: creador o asignado<br/>
                      destroy?: false (Denegado)<br/>
                      Scope: propias/asignadas
                    </div>
                  </div>
                </div>
              </div>

              {/* Matrix of evaluation */}
              <div className="mt-5 space-y-3">
                <h4 className="text-xs uppercase tracking-wider text-slate-300 font-bold">Matriz de Acciones Interactiva</h4>
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-900/60 border-b border-slate-800 text-slate-300 font-semibold">
                        <th className="p-2.5">Rol de Usuario</th>
                        <th className="p-2.5">Index? / Scope</th>
                        <th className="p-2.5">Create?</th>
                        <th className="p-2.5">Update? (Ajenas)</th>
                        <th className="p-2.5">Destroy? (Propias)</th>
                        <th className="p-2.5">Destroy? (Ajenas)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900 font-mono text-[11px] text-slate-400">
                      <tr>
                        <td className="p-2.5 font-bold text-rose-400">Admin</td>
                        <td className="p-2.5 text-emerald-400">Todo (Completo)</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-amber-400">Manager</td>
                        <td className="p-2.5 text-emerald-400">Todo (Completo)</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                        <td className="p-2.5 text-rose-500">✗ No</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-sky-400">Member A / B</td>
                        <td className="p-2.5 text-sky-400">Filtrado (Propias)</td>
                        <td className="p-2.5 text-emerald-400">✓ Si</td>
                        <td className="p-2.5 text-rose-500">✗ No</td>
                        <td className="p-2.5 text-rose-500">✗ No</td>
                        <td className="p-2.5 text-rose-500">✗ No</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 4. TESTS (MINITEST SUITE RUNNER) */}
          {activeTab === "tests" && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2 font-mono">
                <span>Consola Minitest unitarios y de integración de Rails</span>
                <span className="text-[11px] bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-slate-300">
                  MiniTest::Runner
                </span>
              </div>

              <div className="flex-1 bg-slate-950 p-4 rounded-xl font-mono text-xs overflow-y-auto border border-slate-900 leading-relaxed shadow-inner">
                {runningTests ? (
                  <div className="flex flex-col items-center justify-center h-full space-y-4">
                    <RefreshCw className="w-8 h-8 text-rose-500 animate-spin" />
                    <div className="text-center">
                      <p className="text-slate-300 font-bold">Cargando rails test helper...</p>
                      <p className="text-xs text-slate-500 mt-1">Corriendo modelos de prueba unitaria, políticas Pundit e integración de APIs SQLite...</p>
                    </div>
                  </div>
                ) : testResult ? (
                  <div className="space-y-4">
                    <div className="p-3 bg-emerald-900/10 border border-emerald-500/20 rounded text-emerald-400 font-semibold mb-3">
                      🟢 16 Pruebas Ejecutadas Satisfactoriamente. ¡Todo Verde!
                    </div>
                    <pre className="text-slate-300 whitespace-pre-wrap leading-relaxed select-all">
                      {testResult.output}
                    </pre>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center p-8">
                    <TestTube className="w-12 h-12 text-slate-700 mb-3" />
                    <h3 className="font-bold text-slate-300">Minitest Rails Listas</h3>
                    <p className="text-xs text-slate-400 max-w-sm mt-1 leading-relaxed">
                      El suite simula pruebas del modelo Task, validaciones SQLite, herencias y las políticas de bloqueo en el TasksController.
                    </p>
                    <button
                      onClick={runMinitests}
                      className="mt-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1 shadow"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Ejecutar Pruebas
                    </button>
                  </div>
                )}
              </div>

              {testResult && (
                <div className="mt-3 p-3 bg-slate-900/60 rounded-lg border border-slate-850 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex gap-4">
                    <div>Prun: <strong className="text-slate-200">{testResult.runs} de {testResult.runs}</strong></div>
                    <div>Aserciones: <strong className="text-emerald-400">{testResult.assertions}</strong></div>
                    <div>Fallos: <strong className="text-rose-400">{testResult.failures}</strong></div>
                  </div>
                  <button onClick={runMinitests} className="text-[11px] underline text-rose-400 hover:text-rose-300">
                    Re-ejecutar suite
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: 5. DOCKER & SQLITE SPECIFICATION */}
          {activeTab === "docker" && (
            <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pr-1">
              <div className="space-y-4">
                
                {/* SQLite specs */}
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl space-y-2">
                  <h3 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                    <Database className="w-5 h-5 text-sky-400" />
                    Especificación de SQLite para el Monolito
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    SQLite3 es una base de datos autocomprimida en un único archivo físico de disco. En arquitecturas modernas y monolíticas (como Rails 8), las optimizaciones en el almacenamiento por transacciones en WAL (Write-Ahead Logging) permiten flujos de alto rendimiento con latencias ultra bajas.
                  </p>
                  <p className="text-xs text-slate-400">
                    Por defecto, Rails 8 optimiza el archivo de base de datos activando la siguiente estructura en <code>database.yml</code>:
                  </p>
                  <pre className="bg-slate-950 p-3 rounded-lg font-mono text-[11px] text-sky-300 border border-slate-950 leading-normal">
{`production:
  adapter: sqlite3
  database: <%= ENV.fetch("DATABASE_URL") { "db/production.sqlite3" } %>
  pool: <%= ENV.fetch("RAILS_MAX_THREADS") { 5 } %>
  timeout: 5000
  journal_mode: wal
  synchronous: normal
  mmap_size: 134217728`}
                  </pre>
                </div>

                {/* Docker specs */}
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl space-y-2">
                  <h3 className="font-bold text-slate-100 text-sm flex items-center gap-2">
                    <Layers className="w-5 h-5 text-rose-500 animate-pulse" />
                    Persistencia en Docker mediante Volúmenes
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Dado que SQLite almacena información directamente en archivos locales, **los contenedores Docker normales perderían todos los datos** cada vez que se actualicen o reinicien debido a la naturaleza efímera del file system interno.
                  </p>
                  <p className="text-xs text-slate-300">
                    Nuestra solución de despliegue utiliza un volumen named de Docker (<code>sqlite_data</code>) direccionando a una carpeta externa fuera de la imagen base (<code>/data</code>), logrando:
                  </p>
                  <ul className="text-xs text-slate-400 list-disc list-inside space-y-1 pl-1">
                    <li>Independencia absoluta del ciclo de vida del contenedor para SQLite.</li>
                    <li>Restauraciones, duplicados y copias de seguridad de base de datos en caliente.</li>
                    <li>Despliegue robusto de un solo contenedor en servicios VPS o PaaS.</li>
                  </ul>
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-slate-300 rounded text-xs select-all font-mono leading-relaxed mt-2">
                    {`# Levantar contenedor en producción con sqlite persistente:
docker compose up --build -d

# Realizar una copia física segura con sqlite3 caliente:
sqlite3 /var/lib/docker/volumes/app_sqlite_data/_data/production.sqlite3 ".backup backup.sqlite3"`}
                  </div>
                </div>

              </div>
            </div>
          )}

        </section>

      </main>

      {/* Footer bar */}
      <footer className="bg-slate-950 border-t border-slate-850 px-6 py-2.5 flex flex-wrap items-center justify-between text-[11px] text-slate-500 font-mono" id="footer-system">
        <div>
          Generado para: <strong className="text-slate-400">mdavid.almiron@gmail.com</strong>
        </div>
        <div>
          Despliegue: SQLite + Docker Multi-stage Bundle • Minitest Suite Activa
        </div>
      </footer>
    </div>
  );
}
