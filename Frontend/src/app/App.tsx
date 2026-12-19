import { NotFoundPage } from '@/app/components/NotFoundPage'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { lazy } from 'react'
import { Toaster } from 'sonner'
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute'
import { ForceLogoutHandler } from '@/features/auth/components/ForceLogoutHandler'
import { useThemeStore } from '@/shared/store/useThemeStore'
import { useEffect } from 'react'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { useSocketStore } from '@/app/store/useSocketStore'

const ChatPage = lazy(() => import('@/features/chat/pages/ChatPage').then((m) => ({ default: m.ChatPage })));
const SignInPage = lazy(() => import('@/features/auth/pages/SignInPage').then((m) => ({ default: m.SignInPage })));
const SignUpPage = lazy(() => import('@/features/auth/pages/SignUpPage').then((m) => ({ default: m.SignUpPage })));
const CallWindowPage = lazy(() => import('@/features/call/pages/CallWindowPage').then((m) => ({ default: m.CallWindowPage })));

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
        <ForceLogoutHandler />
        <Routes>
          {/* public routes */}
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          {/* private protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<ChatPage />} />
            <Route path="/call" element={<CallWindowPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </>
  )
}

export default App
