import Logout from "@/components/auth/Logout";
import { useAuthStore } from "@/stores/useAuthStore";

export const ChatPage = () => {
  const user = useAuthStore((state) => state.user);
  console.log("User in ChatPage:", user); // Debug: Kiểm tra giá trị của user
  return (
    <div>
      <h1>Chat Page {user?.username}</h1>
      <Logout />
    </div>
  );
};