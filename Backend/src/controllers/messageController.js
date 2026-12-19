import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Participant from "../models/Participant.js";
import {
    persistMessageToConversation,
    emitNewMessage,
    sanitizeConversationForUser,
} from "../utils/messageHelper.js";
import { io } from "../libs/runtime.js";
import { uploadMessageFileFromBuffer, deleteCloudinaryFile } from "../middlewares/uploadMiddleware.js";
import {
    getOrCreatePrivateConversation,
    assertPrivatePair,
    reactivatePrivateParticipants,
} from "../services/conversationService.js";
import { isObjectId } from "../utils/validate.js";
import { AppError } from "../libs/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { createMessageWithCleanup, recallMessage as recallMessageService } from "../services/messageService.js";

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

const uploadFileForMessage = async (file) => {
    const uploaded = await uploadMessageFileFromBuffer(file.buffer);

    return {
        fileUrl: uploaded?.secure_url ?? null,
        fileId: uploaded?.public_id ?? null,
        mimeType: file.mimetype,
        messageType: resolveMessageTypeFromMime(file.mimetype),
    };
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

// Multipart headers from browsers contain UTF-8 bytes, parsed as latin1 by Busboy.
const originalFileName = (file) => {
    const name = String(file.originalname ?? "");
    if ([...name].some((char) => char.charCodeAt(0) > 255)) return name;
    const decoded = Buffer.from(name, "latin1").toString("utf8");
    return decoded.includes("\uFFFD") ? name : decoded;
};

const buildMessageData = ({ conversationId, senderId, trimmedContent, file, type, fileData }) => ({
    conversationId,
    senderId,
    content: trimmedContent || (file ? originalFileName(file).slice(0, MAX_MESSAGE_CONTENT_LENGTH) || null : null),
    type: fileData?.messageType ?? type ?? "text",
    fileName: file ? originalFileName(file) : null,
    fileSize: file ? file.size : null,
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
        const payloadForReceiver = await sanitizeConversationForUser(conversationData, receiverId);
        io.to(receiverId.toString()).emit("new-group", payloadForReceiver);
    }

    await emitNewMessage(io, savedConversation, message, recipientIds);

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
    await emitNewMessage(io, savedConversation, message, members.map((member) => member.user.toString()));

    return res.status(201).json({ message });
});

export const recallMessage = asyncHandler(async (req, res) => {
    const { messageId } = req.params;
    const userId = req.user._id;

    const { message, conversation, conversationId } = await recallMessageService({ messageId, userId });

    io.to(conversationId.toString()).emit("message-recalled", {
        message,
        conversation,
    });

    return res.status(200).json({ message, conversation });
});
