import * as React from "react"
import { NavUser } from "@/app/components/NavUser"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/shared/ui/sidebar"
import { ThemeToggle } from "@/shared/components/ThemeToggle"
import { CreateNewChat } from "@/features/chat/components/CreateNewChat"
import { NewGroupChatModal } from "@/features/chat/components/NewGroupChatModal"
import { GroupChatList } from "@/features/chat/components/GroupChatList"
import { AddFriendModal } from "@/features/friends/components/addFriend/AddFriendModal"
import { DirectMessageList } from "@/features/chat/components/DirectMessageList"
import { useAuthStore } from "@/features/auth/store/useAuthStore"
import { useFriendStore } from "@/features/friends/store/useFriendStore"
import { UnreadCountBadge } from "@/features/chat/components/UnreadCountBadge"
import { useChatStore } from "@/features/chat/store/useChatStore"
import { ConversationSkeleton } from "@/shared/components/skeleton/ConversationSkeleton"


export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuthStore();
  const { receivedList } = useFriendStore();
  const { convoLoading } = useChatStore();


  return (
    <Sidebar variant="inset" {...props}>
      {/* Đây là header */}
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<button type="button" />} className="bg-gradient-primary">
              <div className="flex w-full items-center px-2 justify-between">
                <h1 className="text-xl font-bold text-white">JoyChat</h1>
                <ThemeToggle
                  iconClassName="text-white/80"
                  switchClassName="data-[state=checked]:bg-background/80"
                />
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      {/* Đây là phần nội dung chính */}
      <SidebarContent className="beautiful-scrollbar">
        {/* Tạo cuộc hội thoại mới*/}
        <SidebarGroup>
          <SidebarGroupContent>
            <CreateNewChat />
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Nhóm chat */}
        <SidebarGroup>
          <SidebarGroupLabel className="uppercase">
              Nhóm chat
          </SidebarGroupLabel>

          <SidebarGroupAction title="Tạo nhóm" className="cursor-pointer"  >
            <NewGroupChatModal />
          </SidebarGroupAction>

          <SidebarGroupContent>
            {convoLoading ? <ConversationSkeleton /> : <GroupChatList />}
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Danh sách bạn bè */}
        <SidebarGroup>
          <SidebarGroupLabel className="uppercase">
              Bạn bè
          </SidebarGroupLabel>

          <SidebarGroupAction title="Kết bạn" className="cursor-pointer">
              <AddFriendModal />
          </SidebarGroupAction>

          <SidebarGroupContent>
            {convoLoading ? <ConversationSkeleton /> : <DirectMessageList />}
          </SidebarGroupContent>
        </SidebarGroup>

      </SidebarContent>

      {/* Đây là phần chân */}
      <SidebarFooter className="relative">
        {/* <NavUser/> */}
        {user && <NavUser user={user}  />}
        {receivedList.length > 0 && (
          <>
            <UnreadCountBadge unreadCount={receivedList.length} />
          </>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}
