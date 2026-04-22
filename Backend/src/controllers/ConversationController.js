import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Participant from "../models/Participant.js";
import {io} from "../socket/index.js";

export const createConversation = async (req, res) => {
    try {
        const {type, name, memberIds} = req.body;
        const userId = req.user._id;

        if(!type || (type === "group" && !name) || !memberIds || memberIds.length === 0 || !Array.isArray(memberIds)) {
            return res.status(400).json({ message: "Tên nhóm và danh sách thành viên là bắt buộc!" });
        }

        let conversation;

        if(type === "private"){
            const participantId = memberIds[0];
            // Bước 1: Lấy tất cả ID cuộc hội thoại mà senderId tham gia
            const senderConversationIds = await Participant.find({ user: userId }).distinct('conversation');

            // Bước 2: Tìm trong các ID đó, có cái nào mà receiverId cũng tham gia và là private không
            const match = await Participant.findOne({
                conversation: { $in: senderConversationIds },
                user: participantId
            }).populate({
                path: 'conversation',
                match: { type: 'private' }
            });

            conversation = match?.conversation;
            if(!conversation) {
                conversation =  new Conversation({
                    type: 'private',
                    lastMessageAt: new Date(),
                });

                await Promise.all([
                    Participant.create({ user: userId, conversation: conversation._id }),
                    Participant.create({ user: participantId, conversation: conversation._id }),
                ]);

                await conversation.save();
            }
        }

        else if(type === "group") {
            conversation = new Conversation({
                type: 'group',
                group: {
                    name,
                    createdBy: userId,
                },
                lastMessageAt: new Date(),
            });
            await Promise.all([
                Participant.create({ user: userId, conversation: conversation._id }),
                ...memberIds.map((memberId) => Participant.create({ user: memberId, conversation: conversation._id })),
            ]);

            await conversation.save();
        }

        else if(!conversation) {
            return res.status(400).json({ message: "Loại cuộc hội thoại không hợp lệ!" });
        }

        const participants = await Participant.find({ conversation: conversation._id })
            .populate({ path: 'user', select: 'displayName avatarUrl bio username email phone' });

        await conversation.populate([
            {
                path: 'seenby',
                select: 'displayName avatarUrl',
            },
            {
                path: 'lastMessage.senderId',
                select: 'displayName avatarUrl',
            }
        ]);

        const conversationData = conversation.toObject({ flattenMaps: true });
        conversationData.participants = participants;

        if(type === "private") {
            io.to(userId).emit("new-group", conversationData);
            // io.to(memberIds[0]).emit("new-group", conversationData);
        }

        if(type === "group") {
            memberIds.forEach((userId) => {
                io.to(userId).emit("new-group", conversationData);
            });
        }

        return res.status(201).json({ conversation: conversationData });
    } catch (error) {
        console.error("Lỗi khi tạo cuộc hội thoại",error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const getConversations = async (req, res) => {
    try {
        const userId = req.user._id;
        // Lấy danh sách cuộc hội thoại user tham gia cùng dữ liệu liên quan
        const participantDocs = await Participant.find({ user: userId })
            .populate({
                path: 'conversation',
                populate: [
                    { path: 'lastMessage.senderId', select: 'displayName avatarUrl' },
                    { path: 'seenby', select: 'displayName avatarUrl' },
                ],
            })
            .sort({ 'conversation.lastMessageAt': -1, 'conversation.createdAt': -1 });

        const conversationIds = participantDocs
            .map((doc) => doc.conversation?._id)
            .filter(Boolean);

        const participantsByConversation = new Map();
        if (conversationIds.length > 0) {
            const participants = await Participant.find({ conversation: { $in: conversationIds } })
                .populate({ path: 'user', select: 'displayName avatarUrl bio username email phone' });

            participants.forEach((participant) => {
                const key = participant.conversation.toString();
                if (!participantsByConversation.has(key)) {
                    participantsByConversation.set(key, []);
                }
                participantsByConversation.get(key).push(participant);
            });
        }

        const formatted = participantDocs
            .filter((doc) => Boolean(doc.conversation))
            .map((doc) => {
                const conversation = doc.conversation;
                const deletedAt = doc.deletedAt ? new Date(doc.deletedAt) : null;

                if (
                    deletedAt &&
                    (!conversation.lastMessageAt ||
                        new Date(conversation.lastMessageAt) <= deletedAt)
                ) {
                    return null;
                }
                const key = conversation._id.toString();
                const participants = participantsByConversation.get(key) || [];

                // Chuyển đổi conversation sang object thuần túy
                const convObj = conversation.toObject({ flattenMaps: true });

                return {
                    ...convObj,
                    participants,
                };
            })
            .filter(Boolean);

        return res.status(200).json({ conversations: formatted });
    } catch (error) {
        console.error("Lỗi khi lấy danh sách cuộc hội thoại", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const getMessages = async (req, res) => {
    try {
        const {conversationId} = req.params;
        const {limit = 50, cursor} = req.query;
        const userId = req.user._id;

        const participant = await Participant.findOne({ conversation: conversationId, user: userId })
            .select("deletedAt");

        if (!participant) {
            return res.status(403).json({ message: "Bạn không có quyền truy cập cuộc hội thoại" });
        }

        const query = { conversationId };

        if (participant.deletedAt) {
            query.createdAt = {
                $gt: new Date(participant.deletedAt),
            };
        }

        if (cursor) {
            query.createdAt = {
                ...(query.createdAt ?? {}),
                $lt: new Date(cursor),
            };
        }

        let messages = await Message.find(query).sort({ createdAt: -1 }).limit(Number(limit) + 1);

        let nextCursor = null;

        if (messages.length > Number(limit)) {
            const nextMessage = messages[messages.length - 1];
            nextCursor = nextMessage.createdAt.toISOString();
            messages.pop();
        }

        messages = messages.reverse();

        return res.status(200).json({ messages, nextCursor });
    } catch (error) {
        console.error("Lỗi khi lấy tin nhắn", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const deleteConversationForMe = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const userId = req.user._id;

        const participant = await Participant.findOne({ conversation: conversationId, user: userId });
        if (!participant) {
            return res.status(404).json({ message: "Cuộc hội thoại không tồn tại" });
        }

        const deletedAt = new Date();
        participant.deletedAt = deletedAt;
        await participant.save();

        await Conversation.findByIdAndUpdate(
            conversationId,
            {
                $pull: { seenby: userId },
                $set: { [`unreadCount.${userId}`]: 0 },
            },
            { new: true }
        );

        return res.status(200).json({ conversationId, deletedAt });
    } catch (error) {
        console.error("Lỗi khi xóa cuộc hội thoại", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const getUserConversationsForSocketIO = async (userId) => {
    try {
        const conversations = await Participant.find({ user: userId },{ conversation: 1});
        return conversations.map((c) => c.conversation.toString());
    } catch (error) {
        console.error("Lỗi khi lấy danh sách cuộc hội thoại cho socket", error);
        return []; 
    }
};

export const markAsSeen = async (req, res) => {
    try {
        const {conversationId} = req.params;
        const userId = req.user._id.toString();

        const conversation = await Conversation.findById(conversationId).lean();

        if(!conversation) {
            return res.status(404).json({ message: "Cuộc hội thoại không tồn tại" });
        }
        
        const last = conversation.lastMessage;
        if(!last){
            return res.status(200).json({ message: "Không có tin nhắn nào để đánh dấu đã xem" });
        }

        if(last.senderId.toString() === userId) {
            return res.status(200).json({ message: "Bạn không thể đánh dấu tin nhắn của chính mình là đã xem" });
        }

        const updated = await Conversation.findByIdAndUpdate(conversationId, {
            $addToSet: { seenby: userId },
            $set: { [`unreadCount.${userId}`]: 0 },
        }, { new: true });

        io.to(conversationId).emit("read-message", {
            conversation: updated,
            lastMessage: {
                _id: updated?.lastMessage._id,
                content: updated?.lastMessage.content,
                createdAt: updated?.lastMessage.createdAt,
                senderId: updated?.lastMessage.senderId,
            }
        });

        return res.status(200).json({ message: "Đã đánh dấu tin nhắn là đã xem",
            seenby: updated?.seenby || [],
            myUnreadCount: updated?.unreadCount?.[userId] || 0,
         });

    } catch (error) {
        console.error("Lỗi khi đánh dấu tin nhắn là đã xem", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const addGroupMembers = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { memberIds } = req.body;
        const userId = req.user._id;

        if (!Array.isArray(memberIds) || memberIds.length === 0) {
            return res.status(400).json({ message: "Danh sách thành viên là bắt buộc" });
        }

        const conversation = await Conversation.findById(conversationId);
        if (!conversation || conversation.type !== "group") {
            return res.status(404).json({ message: "Cuộc hội thoại nhóm không tồn tại" });
        }

        const requester = await Participant.findOne({ conversation: conversationId, user: userId });
        if (!requester) {
            return res.status(403).json({ message: "Bạn không phải là thành viên của nhóm" });
        }

        const uniqueMemberIds = Array.from(new Set(memberIds.map((id) => id.toString())));
        const existingParticipants = await Participant.find({
            conversation: conversationId,
            user: { $in: uniqueMemberIds },
        }).select("user");

        const existingIds = new Set(existingParticipants.map((p) => p.user.toString()));
        const newMemberIds = uniqueMemberIds.filter(
            (id) => !existingIds.has(id) && id.toString() !== userId.toString()
        );

        if (newMemberIds.length > 0) {
            await Promise.all(
                newMemberIds.map((memberId) =>
                    Participant.create({ user: memberId, conversation: conversationId })
                )
            );
        }

        const participants = await Participant.find({ conversation: conversationId })
            .populate({ path: "user", select: "displayName avatarUrl bio username email phone" });

        await conversation.populate([
            {
                path: "seenby",
                select: "displayName avatarUrl",
            },
            {
                path: "lastMessage.senderId",
                select: "displayName avatarUrl",
            }
        ]);

        const conversationData = conversation.toObject({ flattenMaps: true });
        conversationData.participants = participants;

        if (newMemberIds.length > 0) {
            newMemberIds.forEach((id) => {
                io.to(id).emit("new-group", conversationData);
            });
        }

        io.to(conversationId).emit("group-members-updated", conversationData);

        return res.status(200).json({
            message: newMemberIds.length > 0 ? "Đã thêm thành viên vào nhóm" : "Không có thành viên mới",
            conversation: conversationData,
            addedMemberIds: newMemberIds,
        });
    } catch (error) {
        console.error("Lỗi khi thêm thành viên vào nhóm", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const leaveGroup = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const userId = req.user._id;

        const conversation = await Conversation.findById(conversationId);
        if (!conversation || conversation.type !== "group") {
            return res.status(404).json({ message: "Cuộc hội thoại nhóm không tồn tại" });
        }

        const participant = await Participant.findOne({ conversation: conversationId, user: userId });
        if (!participant) {
            return res.status(403).json({ message: "Bạn không phải là thành viên của nhóm" });
        }

        await Participant.deleteOne({ _id: participant._id });

        const remainingCount = await Participant.countDocuments({ conversation: conversationId });

        if (remainingCount <= 1) {
            const remainingParticipant = await Participant.findOne({ conversation: conversationId }).select("user");
            await Promise.all([
                Message.deleteMany({ conversationId }),
                Participant.deleteMany({ conversation: conversationId }),
                Conversation.findByIdAndDelete(conversationId),
            ]);

            io.to(conversationId).emit("group-deleted", { conversationId });
            if (remainingParticipant?.user) {
                io.to(remainingParticipant.user.toString()).emit("group-deleted", { conversationId });
            }
            io.to(userId.toString()).emit("group-left", { conversationId });

            return res.status(200).json({ message: "Nhóm đã bị giải tán", deleted: true, conversationId });
        }

        let updatedConversation = await Conversation.findByIdAndUpdate(
            conversationId,
            {
                $pull: { seenby: userId },
                $unset: { [`unreadCount.${userId}`]: "" },
            },
            { new: true }
        );

        if (conversation.group?.createdBy?.toString() === userId.toString()) {
            const newestParticipant = await Participant.find({ conversation: conversationId })
                .sort({ createdAt: -1 })
                .limit(1);

            const nextOwnerId = newestParticipant[0]?.user;
            if (nextOwnerId) {
                updatedConversation = await Conversation.findByIdAndUpdate(
                    conversationId,
                    { "group.createdBy": nextOwnerId },
                    { new: true }
                );
            }
        }

        const participants = await Participant.find({ conversation: conversationId })
            .populate({ path: "user", select: "displayName avatarUrl bio username email phone" });

        await updatedConversation.populate([
            {
                path: "seenby",
                select: "displayName avatarUrl",
            },
            {
                path: "lastMessage.senderId",
                select: "displayName avatarUrl",
            }
        ]);

        const conversationData = updatedConversation.toObject({ flattenMaps: true });
        conversationData.participants = participants;

        io.to(conversationId).emit("group-members-updated", conversationData);
        io.to(userId.toString()).emit("group-left", { conversationId });

        return res.status(200).json({
            message: "Đã rời nhóm",
            conversationId,
            deleted: false,
        });
    } catch (error) {
        console.error("Lỗi khi rời nhóm", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};