import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Participant from '../models/Participant.js';
import { updateConversationAfterCreateMessage, emitNewMessage } from '../utils/messageHelper.js';
import {io} from "../socket/index.js";

export const sendPrivateMessage = async (req, res) => {
    try {
        const { receiverId, content } = req.body;
        const senderId = req.user._id;

        let conversation;
        let senderParticipant;
        let receiverParticipant;    

        // Bước 1: Lấy tất cả ID cuộc hội thoại mà senderId tham gia
        const senderConversationIds = await Participant.find({ user: senderId }).distinct('conversation');

        // Bước 2: Tìm trong các ID đó, có cái nào mà receiverId cũng tham gia và là private không
        const match = await Participant.findOne({
            conversation: { $in: senderConversationIds },
            user: receiverId
        }).populate({
            path: 'conversation',
            match: { type: 'private' }
        });

        if(match && match.conversation) {
            const participants = await Participant.find({ conversation: match.conversation._id, user: { $in: [senderId, receiverId] } });
            senderParticipant = participants.find((participant) => participant.user.toString() === senderId.toString());
            receiverParticipant = participants.find((participant) => participant.user.toString() === receiverId.toString());
            conversation = match.conversation;
        }

        if(!content) {
            return res.status(400).json({ message: "Nội dung tin nhắn không được để trống" });
        }
        
        if(!match) {
            conversation = await Conversation.create({
                type: "private",
                lastMessageAt: new Date(),
                unreadCount: new Map(),
            });

            [senderParticipant, receiverParticipant] = await Promise.all([
                Participant.create({ user: senderId, conversation: conversation._id }),
                Participant.create({ user: receiverId, conversation: conversation._id }),
            ]);
        }
        // console.log(conversation._id);
        const message = await Message.create({
            conversationId: conversation._id,
            senderId,
            content,
        });

        await updateConversationAfterCreateMessage(conversation, message, senderId, [senderParticipant, receiverParticipant]);
        
        await conversation.save();

        emitNewMessage(io, conversation, message);

        return res.status(201).json({ message });
        // return res.status(200).json({ message: "Tin nhắn đã được gửi" });
        
    } catch (error) {
        console.error("Lỗi xảy ra khi gửi tin nhắn", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const sendGroupMessage = async (req, res) => {
    try {
        const {conversationId, content} = req.body;
        const senderId = req.user._id;
        const conversation = req.conversation;
        //Ép về kiểu mảng để dễ xử lý sau này
        const members = req.members.map((member) => ({ user: member.user._id, displayName: member.user.displayName, avatarUrl: member.user.avatarUrl }));

        if(!content){
            return res.status(400).json({ message: "Nội dung tin nhắn không được để trống" });
        }

        const message = await Message.create({
            conversationId,
            senderId,
            content,
        });

        updateConversationAfterCreateMessage(conversation, message, senderId, members);

        await conversation.save();
        emitNewMessage(io, conversation, message);

        return res.status(201).json({ message });
    } catch (error) {
        console.error("Lỗi xảy ra khi gửi tin nhắn nhóm", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};