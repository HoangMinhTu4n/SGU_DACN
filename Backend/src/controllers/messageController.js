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
import { AppError } from "../libs/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const ALLOWED_TYPES = new Set(["text", "image", "file", "video", "audio"]);
const MAX_MESSAGE_CONTENT_LENGTH = 4000;
const RECALLED_CONTENT = "Tin nhắn đã bị thu hồi";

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

const validateMessagePayload = ({ trimmedContent, file, type }) => {
    if (!trimmedContent && !file) {
        throw AppError.badRequest("Nội dung tin nhắn hoặc file không được để trống");
    }

    if (trimmedContent.length > MAX_MESSAGE_CONTENT_LENGTH) {
        throw AppError.badRequest(`Nội dung tin nhắn tối đa ${MAX_MESSAGE_CONTENT_LENGTH} ký tự`);
    }

    if (type && !ALLOWED_TYPES.has(type)) {
        throw AppError.badRequest("Loại tin nhắn không hợp lệ");
    }
};

const buildMessageData = ({ conversationId, senderId, trimmedContent, file, type, fileData }) => ({
    conversationId,
    senderId,
    content: trimmedContent || (file ? String(file.originalname ?? "").slice(0, MAX_MESSAGE_CONTENT_LENGTH) || null : null),
    type: fileData?.messageType ?? type ?? "text",
    fileUrl: fileData?.fileUrl ?? null,
    fileId: fileData?.fileId ?? null,
    mimeType: fileData?.mimeType ?? null,
});

export const sendPrivateMessage = asyncHandler(async (req, res) => {
    const { receiverId, content, conversationId, type } = req.body;
    const file = req.file;
    const senderId = req.user._id;
    const trimmedContent = typeof content === "string" ? content.trim() : "";

    if (!isObjectId(receiverId) || receiverId.toString() === senderId.toString()) {
        throw AppError.badRequest("receiverId không hợp lệ");
    }

    validateMessagePayload({ trimmedContent, file, type });

    let conversation;
    let isNewConversation = false;

    if (conversationId) {
        if (!isObjectId(conversationId)) {
            throw AppError.badRequest("conversationId không hợp lệ");
        }

        conversation = await Conversation.findOne({
            _id: conversationId,
            type: "private",
            deletedAt: null,
        });

        if (!conversation) {
            throw AppError.notFound("Cuộc hội thoại không tồn tại");
        }

        // Chỉ sender + receiver được phép ghi vào conversation này.
        if (!(await assertPrivatePair(conversationId, senderId, receiverId))) {
            throw AppError.forbidden("Bạn không có quyền gửi tin nhắn vào cuộc hội thoại này");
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

    const message = await createMessageWithCleanup(
        buildMessageData({ conversationId: conversation._id, senderId, trimmedContent, file, type, fileData }),
        fileData,
    );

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
});

export const sendGroupMessage = asyncHandler(async (req, res) => {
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

    validateMessagePayload({ trimmedContent, file, type });

    let fileData = null;
    if (file) {
        fileData = await uploadFileForMessage(file);
    }

    const message = await createMessageWithCleanup(
        buildMessageData({ conversationId: conversation._id, senderId, trimmedContent, file, type, fileData }),
        fileData,
    );

    const savedConversation = await persistMessageToConversation(conversation, message, senderId, members);
    emitNewMessage(io, savedConversation, message, members.map((member) => member.user.toString()));

    return res.status(201).json({ message });
});

const isCallSummaryMessage = (message) => {
    if (!message || message.fileUrl) {
        return false;
    }

    if (!["audio", "video"].includes(message.type)) {
        return false;
    }

    return (message.content ?? "").toLowerCase().includes("cuộc gọi");
};

export const recallMessage = asyncHandler(async (req, res) => {
    const { messageId } = req.params;
    if (!isObjectId(messageId)) {
        throw AppError.badRequest("messageId không hợp lệ");
    }

    const userId = req.user._id;
    const message = await Message.findById(messageId);

    if (!message) {
        throw AppError.notFound("Tin nhắn không tồn tại");
    }

    const isMember = await Participant.exists({
        conversation: message.conversationId,
        user: userId,
        deletedAt: null,
    });
    if (!isMember) {
        throw AppError.forbidden("Bạn không có quyền với tin nhắn này");
    }

    if (message.senderId.toString() !== userId.toString()) {
        throw AppError.forbidden("Bạn chỉ có thể thu hồi tin nhắn của chính mình");
    }

    if (message.isRecalled) {
        throw AppError.badRequest("Tin nhắn đã được thu hồi trước đó");
    }

    if (isCallSummaryMessage(message)) {
        throw AppError.badRequest("Không thể thu hồi tin nhắn thông tin cuộc gọi");
    }

    const previousFileId = message.fileId;
    const previousMimeType = message.mimeType;

    // Atomic: chỉ thu hồi khi isRecalled=false → chống double recall concurrent.
    const updatedMessage = await Message.findOneAndUpdate(
        { _id: messageId, isRecalled: false },
        {
            $set: {
                content: RECALLED_CONTENT,
                isRecalled: true,
                recalledAt: new Date(),
                fileUrl: null,
                fileId: null,
                mimeType: null,
                type: "text",
            },
        },
        { returnDocument: "after" },
    );

    if (!updatedMessage) {
        throw AppError.badRequest("Tin nhắn đã được thu hồi trước đó");
    }

    if (previousFileId) {
        await deleteCloudinaryFile(previousFileId, resolveResourceType(previousMimeType));
    }

    // Atomic lastMessage content khi đang là tin cuối.
    let conversationPayload = null;
    const updatedConversation = await Conversation.findOneAndUpdate(
        { _id: message.conversationId, "lastMessage._id": message._id },
        { $set: { "lastMessage.content": RECALLED_CONTENT } },
        { returnDocument: "after" },
    );

    if (updatedConversation) {
        conversationPayload = {
            _id: updatedConversation._id,
            lastMessageAt: updatedConversation.lastMessageAt,
        };
    }

    io.to(message.conversationId.toString()).emit("message-recalled", {
        message: updatedMessage,
        conversation: conversationPayload,
    });

    return res.status(200).json({ message: updatedMessage, conversation: conversationPayload });
});
