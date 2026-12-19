import Conversation from "../models/Conversation.js";
import Participant from "../models/Participant.js";
import { pairKey } from "../utils/validate.js";

export const privateConversationKey = (a, b) => pairKey(a, b);

// Tạo/lấy conversation 1-1 bằng khóa deterministic. Upsert + unique index
// giúp hai request đồng thời không tạo ra hai conversation trùng.
export const getOrCreatePrivateConversation = async (userId, otherUserId) => {
    const key = privateConversationKey(userId, otherUserId);

    let conversation;
    try {
        conversation = await Conversation.findOneAndUpdate(
            { key },
            { $setOnInsert: { type: "private", key, lastMessageAt: new Date() } },
            { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
        );
    } catch (error) {
        if (error?.code !== 11000) {
            throw error;
        }
        conversation = await Conversation.findOne({ key });
    }

    if (!conversation) {
        throw new Error("Không thể tạo cuộc hội thoại");
    }

    await Promise.all([userId, otherUserId].map((id) => Participant.updateOne(
        { user: id, conversation: conversation._id },
        {
            $setOnInsert: { user: id, conversation: conversation._id },
            $set: { deletedAt: null },
        },
        { upsert: true },
    )));

    return conversation;
};

// Kiểm tra đúng cặp participant của một private conversation.
// Bao gồm cả record đã xóa mềm: gửi tin mới sẽ mở lại hội thoại.
export const assertPrivatePair = async (conversationId, userId, otherUserId) => {
    const participants = await Participant.find({ conversation: conversationId }).select("user");

    const actual = participants.map((p) => p.user.toString()).sort().join(":");
    const expected = privateConversationKey(userId, otherUserId);

    return participants.length === 2 && actual === expected;
};

export const reactivatePrivateParticipants = async (conversationId, userId, otherUserId) => {
    await Participant.updateMany(
        { conversation: conversationId, user: { $in: [userId, otherUserId] } },
        { $set: { deletedAt: null } },
    );
};

const PUBLIC_USER_FIELDS = "displayName avatarUrl bio username";

export const getActiveParticipants = async (conversationId) => {
    return Participant.find({ conversation: conversationId, deletedAt: null })
        .populate({ path: "user", select: PUBLIC_USER_FIELDS });
};

export const buildConversationData = async (conversation) => {
    const participants = await getActiveParticipants(conversation._id);

    await conversation.populate([
        { path: "seenby", select: "displayName avatarUrl" },
        { path: "lastMessage.senderId", select: "displayName avatarUrl" },
    ]);

    return {
        ...conversation.toObject({ flattenMaps: true }),
        participants,
    };
};
