import Participant from "../models/Participant.js";

// Dùng cho socket: chỉ join room của những cuộc hội thoại còn active với user.
export const getActiveConversationIdsForUser = async (userId) => {
    const docs = await Participant.find({ user: userId, deletedAt: null })
        .select("conversation")
        .lean();

    return docs.map((doc) => doc.conversation.toString());
};
