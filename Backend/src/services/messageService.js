// Message service: tạo + thu hồi message (không emit socket, không HTTP).
import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";
import Participant from "../models/Participant.js";
import { deleteCloudinaryFile } from "../middlewares/uploadMiddleware.js";
import { AppError } from "../libs/errors.js";
import { isObjectId } from "../utils/validate.js";

const RECALLED_CONTENT = "Tin nhắn đã bị thu hồi";

const resolveResourceType = (mimeType = "") => {
    if (mimeType.startsWith("video/")) return "video";
    if (mimeType.startsWith("image/")) return "image";
    return "raw";
};

const isCallSummaryMessage = (message) => {
    if (!message || message.fileUrl) return false;
    if (!["audio", "video"].includes(message.type)) return false;
    return (message.content ?? "").toLowerCase().includes("cuộc gọi");
};

export const createMessageWithCleanup = async (data, fileData) => {
    try {
        return await Message.create({ ...data, ...fileData });
    } catch (error) {
        if (fileData?.fileId) {
            await deleteCloudinaryFile(fileData.fileId, resolveResourceType(fileData.mimeType));
        }
        throw error;
    }
};

export const recallMessage = async ({ messageId, userId }) => {
    if (!isObjectId(messageId)) throw AppError.badRequest("messageId không hợp lệ");

    const message = await Message.findById(messageId);
    if (!message) throw AppError.notFound("Tin nhắn không tồn tại");

    const isMember = await Participant.exists({
        conversation: message.conversationId,
        user: userId,
        deletedAt: null,
    });
    if (!isMember) throw AppError.forbidden("Bạn không có quyền với tin nhắn này");
    if (message.senderId.toString() !== userId.toString()) throw AppError.forbidden("Bạn chỉ có thể thu hồi tin nhắn của chính mình");
    if (message.isRecalled) throw AppError.badRequest("Tin nhắn đã được thu hồi trước đó");
    if (isCallSummaryMessage(message)) throw AppError.badRequest("Không thể thu hồi tin nhắn thông tin cuộc gọi");

    const previousFileId = message.fileId;
    const previousMimeType = message.mimeType;

    // Atomic: chỉ thu hồi khi isRecalled=false → chống double recall concurrent.
    const updatedMessage = await Message.findOneAndUpdate(
        { _id: messageId, isRecalled: false },
        { $set: { content: RECALLED_CONTENT, isRecalled: true, recalledAt: new Date(), fileUrl: null, fileName: null, fileSize: null, fileId: null, mimeType: null, type: "text" } },
        { returnDocument: "after" },
    );
    if (!updatedMessage) throw AppError.badRequest("Tin nhắn đã được thu hồi trước đó");

    if (previousFileId) {
        await deleteCloudinaryFile(previousFileId, resolveResourceType(previousMimeType));
    }

    let conversationPayload = null;
    const updatedConversation = await Conversation.findOneAndUpdate(
        { _id: message.conversationId, "lastMessage._id": message._id },
        { $set: { "lastMessage.content": RECALLED_CONTENT } },
        { returnDocument: "after" },
    );
    if (updatedConversation) {
        conversationPayload = { _id: updatedConversation._id, lastMessageAt: updatedConversation.lastMessageAt };
    }

    return { message: updatedMessage, conversation: conversationPayload, conversationId: message.conversationId };
};
