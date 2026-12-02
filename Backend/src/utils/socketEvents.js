// Gom các emit liên quan đến kết thúc cuộc gọi về một chỗ.
// Ngoài việc báo `call:ended` cho conversation, ta còn báo room để mọi socket
// trong room (kể cả các instance khác khi có Redis adapter) xóa cache quyền.
export const emitCallEnded = (io, call, payload) => {
    if (!call) {
        return;
    }

    const conversationId = call.conversationId ?? call.ConversationId;
    if (conversationId) {
        io.to(conversationId.toString()).emit("call:ended", payload);
    }

    if (call.roomId) {
        io.to(call.roomId).emit("call:room-closed", { roomId: call.roomId });
    }
};
