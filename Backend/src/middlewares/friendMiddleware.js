import Conversation from "../models/Conversation.js";
import Friend from "../models/Friend.js";
import Block from "../models/Block.js";
import Participant from "../models/Participant.js";

const pair = (a, b) => (a < b ? [a, b] : [b, a])

export const checkFriendship = async (req, res, next) => {
    try {
        const me = req.user._id.toString();
        const receiverId = req.body?.receiverId ?? null;
        const memberIds = req.body?.memberIds ?? [];

        if(!receiverId && memberIds.length === 0 ) {
            return res.status(400).json({ message: "Cần cung cấp receiverId hoặc memberIds" });
        }

        if(receiverId){
            const [userA, userB] = pair(me, receiverId);
            const isFriend = await Friend.findOne({ userA, userB });

            const isBlocked = await Block.findOne({
                $or: [
                    { blocker: me, blocked: receiverId },
                    { blocker: receiverId, blocked: me },
                ],
            });

            if (isBlocked) {
                return res.status(403).json({ message: "Không thể nhắn tin cho người không phải bạn bè" });
            }

            if (!isFriend) {
                return res.status(403).json({ message: "Bạn chỉ có thể gửi tin nhắn cho bạn bè" });
            }

            return next();
        }

        //Chat nhóm
        const friendCheck = memberIds.map( async (memberId) => {
            const [userA, userB] = pair(me, memberId);
            const friend = await Friend.findOne({ userA, userB });
            return friend ? null : memberId; // Trả về null nếu là bạn, ngược lại trả về memberId
        });

        const results = await Promise.all(friendCheck);
        const notFriends = results.filter(Boolean);
        if(notFriends.length > 0) {
            return res.status(403).json({ message: `Bạn chỉ có thể thêm bạn bè vào nhóm. Những người sau không phải là bạn của bạn: ${notFriends.join(", ")}` });
        }

        next();

    } catch (error) { 
        console.error("Lỗi kiểm tra bạn bè: ", error);
        return res.status(500).json({ message: "Lỗi server" });
    }
}


export const checkGroupMembership = async (req, res, next) => {
    try {
        const {conversationId} = req.body;
        const userId = req.user._id;

        const userInGroup = await Participant.findOne({ conversation: conversationId, user: userId }).populate("conversation");
        const members = await Participant.find({ conversation: conversationId }).populate("user", "displayName avatarUrl");
        if(!userInGroup || userInGroup.conversation.type !== "group") {
            return res.status(403).json({ message: "Bạn chỉ có thể gửi tin nhắn trong nhóm mà bạn tham gia hoặc bạn không phải thành viên nhóm này" });
        }

        if(userInGroup) {
            req.conversation = userInGroup.conversation;
            req.members = members;
            next();
        }
    } catch (error) {
        console.error("Lỗi kiểm tra thành viên nhóm: ", error);
        return res.status(500).json({ message: "Lỗi server" });
    }
};