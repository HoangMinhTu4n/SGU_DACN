import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { lazy } from 'react'
import { Toaster } from 'sonner'
import ProtectedRoute from './components/auth/ProtectedRoute'
import { useThemeStore } from './stores/useThemeStore'
import { useEffect } from 'react'
import { useAuthStore } from './stores/useAuthStore'
import { useSocketStore } from './stores/useSocketStore'

// Tách bundle: cửa sổ gọi (~48KB) và emoji chỉ tải khi cần.
const ChatPage = lazy(() => import('./pages/ChatPage').then((m) => ({ default: m.ChatPage })));
const SignInPage = lazy(() => import('./pages/SignInPage').then((m) => ({ default: m.SignInPage })));
const SignUpPage = lazy(() => import('./pages/SignUpPage').then((m) => ({ default: m.SignUpPage })));
const CallWindowPage = lazy(() => import('./pages/CallWindowPage').then((m) => ({ default: m.CallWindowPage })));

function App() {
  const { isDarkMode, setTheme } = useThemeStore();
  const { accessToken } = useAuthStore();
  const isAuthenticated = Boolean(accessToken);

  useEffect(() => {
    setTheme(isDarkMode);
  }, [isDarkMode, setTheme]);

  // Chỉ connect/disconnect khi trạng thái đăng nhập đổi.
  // Token rotation (refresh) không được disconnect socket: CallWindowPage sẽ
  // chạy cleanupMedia() và dừng track ngay giữa cuộc gọi.
  useEffect(() => {
    if (isAuthenticated) {
      useSocketStore.getState().connectSocket();
    } else {
      useSocketStore.getState().disconnectSocket();
    }
  }, [isAuthenticated]);

  // Sau khi refresh token, cập nhật auth của socket hiện tại thay vì tạo lại kết nối.
  useEffect(() => {
    if (!accessToken) return;

    const socket = useSocketStore.getState().socket;
    if (socket) {
      socket.auth = { ...socket.auth, token: accessToken };
    }
  }, [accessToken]);

  return (
    <>
      <Toaster richColors/>
      <BrowserRouter>
        <Routes>
          {/* public routes */}
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          {/* private protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<ChatPage />} />
            <Route path="/call" element={<CallWindowPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </>
  )
}

export default App
