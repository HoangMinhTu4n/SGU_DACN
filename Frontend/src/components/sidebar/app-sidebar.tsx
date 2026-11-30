import * as React from "react"
import { NavUser } from "@/components/sidebar/nav-user"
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
} from "@/components/ui/sidebar"
import { ThemeToggle } from "@/components/ThemeToggle"
import { CreateNewChat } from "../chat/CreateNewChat"
import { NewGroupChatModal } from "../chat/NewGroupChatModal"
import { GroupChatList } from "../chat/GroupChatList"
import { AddFriendModal } from "../addFriend/AddFriendModal"
import { DirectMessageList } from "../chat/DirectMessageList"
import { useAuthStore } from "@/stores/useAuthStore"
import { useFriendStore } from "@/stores/useFriendStore"
import { UnreadCountBadge } from "../chat/UnreadCountBadge"
import { useChatStore } from "@/stores/useChatStore"
import { ConversationSkeleton } from "../skeleton/ConversationSkeleton"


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
