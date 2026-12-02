import { logger } from '../libs/logger.js';
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Participant from "../models/Participant.js";
import {
    persistMessageToConversation,
    emitNewMessage,
    sanitizeConversationForUser,
} from "../utils/messageHelper.js";
import { io } from "../socket/index.js";
import { uploadMessageFileFromBuffer, deleteCloudinaryFile } from "../middlewares/uploadMiddleware.js";
import {
    getOrCreatePrivateConversation,
    assertPrivatePair,
    reactivatePrivateParticipants,
} from "../services/conversationService.js";
import { isObjectId } from "../utils/validate.js";

const ALLOWED_TYPES = new Set(["text", "image", "file", "video", "audio"]);
const MAX_MESSAGE_CONTENT_LENGTH = 4000;

const resolveMessageTypeFromMime = (mimeType = "") => {
    if (mimeType.startsWith("image/")) {
        return "image";
    }

    if (mimeType.startsWith("video/")) {
        return "video";
    }

    return "file";
};

const resolveResourceType = (mimeType = "") => {
    if (mimeType.startsWith("video/")) {
        return "video";
    }
    if (mimeType.startsWith("image/")) {
        return "image";
    }
    return "raw";
};

const uploadFileForMessage = async (file) => {
    const uploaded = await uploadMessageFileFromBuffer(file.buffer);

    return {
        fileUrl: uploaded?.secure_url ?? null,
        fileId: uploaded?.public_id ?? null,
        mimeType: file.mimetype,
        messageType: resolveMessageTypeFromMime(file.mimetype),
    };
};

const createMessageWithCleanup = async (data, fileData) => {
    try {
        return await Message.create({ ...data, ...fileData });
    } catch (error) {
        if (fileData?.fileId) {
            await deleteCloudinaryFile(fileData.fileId, resolveResourceType(fileData.mimeType));
        }
        throw error;
    }
};

export const sendPrivateMessage = async (req, res) => {
    try {
        const { receiverId, content, conversationId, type } = req.body;
        const file = req.file;
        const senderId = req.user._id;
        const trimmedContent = typeof content === "string" ? content.trim() : "";

        if (!isObjectId(receiverId) || receiverId.toString() === senderId.toString()) {
            return res.status(400).json({ message: "receiverId không hợp lệ" });
        }

        if (!trimmedContent && !file) {
            return res.status(400).json({ message: "Nội dung tin nhắn hoặc file không được để trống" });
        }

        if (trimmedContent.length > MAX_MESSAGE_CONTENT_LENGTH) {
            return res.status(400).json({ message: `Nội dung tin nhắn tối đa ${MAX_MESSAGE_CONTENT_LENGTH} ký tự` });
        }

        if (type && !ALLOWED_TYPES.has(type)) {
            return res.status(400).json({ message: "Loại tin nhắn không hợp lệ" });
        }

        let conversation;
        let isNewConversation = false;

        if (conversationId) {
            if (!isObjectId(conversationId)) {
                return res.status(400).json({ message: "conversationId không hợp lệ" });
            }

            conversation = await Conversation.findOne({
                _id: conversationId,
                type: "private",
                deletedAt: null,
            });

            if (!conversation) {
                return res.status(404).json({ message: "Cuộc hội thoại không tồn tại" });
            }

            // Chỉ sender + receiver được phép ghi vào conversation này.
            if (!(await assertPrivatePair(conversationId, senderId, receiverId))) {
                return res.status(403).json({ message: "Bạn không có quyền gửi tin nhắn vào cuộc hội thoại này" });
            }

            await reactivatePrivateParticipants(conversationId, senderId, receiverId);
        } else {
            conversation = await getOrCreatePrivateConversation(senderId, receiverId);
            isNewConversation = !(await Message.exists({ conversationId: conversation._id }));
        }

        const participants = await Participant.find({
            conversation: conversation._id,
            deletedAt: null,
        }).populate({ path: "user", select: "displayName avatarUrl" });

        const recipientIds = participants.map((participant) => participant.user._id.toString());

        let fileData = null;
        if (file) {
            fileData = await uploadFileForMessage(file);
        }

        const message = await createMessageWithCleanup({
            conversationId: conversation._id,
            senderId,
            content: trimmedContent || (file ? String(file.originalname ?? "").slice(0, MAX_MESSAGE_CONTENT_LENGTH) || null : null),
            type: fileData?.messageType ?? type ?? "text",
            fileUrl: fileData?.fileUrl ?? null,
            fileId: fileData?.fileId ?? null,
            mimeType: fileData?.mimeType ?? null,
        }, fileData);

        const savedConversation = await persistMessageToConversation(conversation, message, senderId, participants);

        if (isNewConversation) {
            const conversationData = {
                ...savedConversation.toObject({ flattenMaps: true }),
                participants,
            };
            io.to(receiverId.toString()).emit(
                "new-group",
                sanitizeConversationForUser(conversationData, receiverId),
            );
        }

        emitNewMessage(io, savedConversation, message, recipientIds);

        return res.status(201).json({ message });
    } catch (error) {
        logger.error("Lỗi xảy ra khi gửi tin nhắn", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const sendGroupMessage = async (req, res) => {
    try {
        const { content, type } = req.body;
        const file = req.file;
        const senderId = req.user._id;
        const conversation = req.conversation;
        const trimmedContent = typeof content === "string" ? content.trim() : "";
        const members = req.members.map((member) => ({
            user: member.user._id,
            displayName: member.user.displayName,
            avatarUrl: member.user.avatarUrl,
        }));

        if (!trimmedContent && !file) {
            return res.status(400).json({ message: "Nội dung tin nhắn hoặc file không được để trống" });
        }

        if (trimmedContent.length > MAX_MESSAGE_CONTENT_LENGTH) {
            return res.status(400).json({ message: `Nội dung tin nhắn tối đa ${MAX_MESSAGE_CONTENT_LENGTH} ký tự` });
        }

        if (type && !ALLOWED_TYPES.has(type)) {
            return res.status(400).json({ message: "Loại tin nhắn không hợp lệ" });
        }

        let fileData = null;
        if (file) {
            fileData = await uploadFileForMessage(file);
        }

        const message = await createMessageWithCleanup({
            conversationId: conversation._id,
            senderId,
            content: trimmedContent || (file ? String(file.originalname ?? "").slice(0, MAX_MESSAGE_CONTENT_LENGTH) || null : null),
            type: fileData?.messageType ?? type ?? "text",
            fileUrl: fileData?.fileUrl ?? null,
            fileId: fileData?.fileId ?? null,
            mimeType: fileData?.mimeType ?? null,
        }, fileData);

        const savedConversation = await persistMessageToConversation(conversation, message, senderId, members);
        emitNewMessage(io, savedConversation, message, members.map((member) => member.user.toString()));

        return res.status(201).json({ message });
    } catch (error) {
        logger.error("Lỗi xảy ra khi gửi tin nhắn nhóm", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

const isCallSummaryMessage = (message) => {
    if (!message || message.fileUrl) {
        return false;
    }

    if (!["audio", "video"].includes(message.type)) {
        return false;
    }

    return (message.content ?? "").toLowerCase().includes("cuộc gọi");
};

export const recallMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        if (!isObjectId(messageId)) {
            return res.status(400).json({ message: "messageId không hợp lệ" });
        }

        const userId = req.user._id;
        const message = await Message.findById(messageId);

        if (!message) {
            return res.status(404).json({ message: "Tin nhắn không tồn tại" });
        }

        const isMember = await Participant.exists({
            conversation: message.conversationId,
            user: userId,
            deletedAt: null,
        });
        if (!isMember) {
            return res.status(403).json({ message: "Bạn không có quyền với tin nhắn này" });
        }

        if (message.senderId.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Bạn chỉ có thể thu hồi tin nhắn của chính mình" });
        }

        if (message.isRecalled) {
            return res.status(400).json({ message: "Tin nhắn đã được thu hồi trước đó" });
        }

        if (isCallSummaryMessage(message)) {
            return res.status(400).json({ message: "Không thể thu hồi tin nhắn thông tin cuộc gọi" });
        }

        const previousFileId = message.fileId;
        const previousMimeType = message.mimeType;

        message.content = "Tin nhắn đã bị thu hồi";
        message.isRecalled = true;
        message.recalledAt = new Date();
        message.fileUrl = null;
        message.fileId = null;
        message.mimeType = null;
        message.type = "text";
        await message.save();

        if (previousFileId) {
            await deleteCloudinaryFile(previousFileId, resolveResourceType(previousMimeType));
        }

        let conversationPayload = null;
        const conversation = await Conversation.findById(message.conversationId);
        if (conversation?.lastMessage?._id?.toString() === message._id.toString()) {
            conversation.lastMessage.content = message.content;
            await conversation.save();

            conversationPayload = {
                _id: conversation._id,
                lastMessageAt: conversation.lastMessageAt,
            };
        }

        io.to(message.conversationId.toString()).emit("message-recalled", {
            message,
            conversation: conversationPayload,
        });

        return res.status(200).json({ message, conversation: conversationPayload });
    } catch (error) {
        logger.error("Lỗi xảy ra khi thu hồi tin nhắn", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};
