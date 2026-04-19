import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Participant from '../models/Participant.js';
import { updateConversationAfterCreateMessage, emitNewMessage } from '../utils/messageHelper.js';
import {io} from "../socket/index.js";
import { uploadMessageFileFromBuffer } from '../middlewares/uploadMiddleware.js';

const resolveMessageTypeFromMime = (mimeType = '') => {
    if (mimeType.startsWith('image/')) {
        return 'image';
    }

    if (mimeType.startsWith('video/')) {
        return 'video';
    }

    return 'file';
};

export const sendPrivateMessage = async (req, res) => {
    try {
        const { receiverId, content, conversationId, type } = req.body;
        const file = req.file;
        const senderId = req.user._id;
        const trimmedContent = typeof content === 'string' ? content.trim() : '';

        let conversation;
        let senderParticipant;
        let receiverParticipant;    

        if(!trimmedContent && !file) {
            return res.status(400).json({ message: "Nội dung tin nhắn hoặc file không được để trống" });
        }

        if(conversationId) {
            conversation = await Conversation.findOne({ _id: conversationId, type: "private" });
            [senderParticipant, receiverParticipant] = await Promise.all([
                Participant.findOne({ user: senderId, conversation: conversation._id }),
                Participant.findOne({ user: receiverId, conversation: conversation._id }),
            ]);
        }
        
        if(!conversation) {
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
        // formated dữ liệu 
        const participants = await Participant.find({ conversation: conversation._id })
            .populate({ path: 'user', select: 'displayName avatarUrl' });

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


        // Kiểm tra coi có cuộc hội thoại có tin nhắn nào chưa
        const hasMessages = await Message.exists({ conversationId: conversation._id });
        if(!hasMessages) {
            io.to(receiverId.toString()).emit("new-group", conversationData);
        }


        let fileUrl = null;
        let mimeType = null;
        let messageType = type ?? 'text';

        if (file) {
            const uploadedFile = await uploadMessageFileFromBuffer(file.buffer);
            fileUrl = uploadedFile?.secure_url ?? null;
            mimeType = file.mimetype;
            messageType = resolveMessageTypeFromMime(file.mimetype);
        }

        const message = await Message.create({
            conversationId: conversation._id,
            senderId,
            content: trimmedContent || (file ? file.originalname : null),
            type: messageType,
            fileUrl,
            mimeType,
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
        const {conversationId, content, type} = req.body;
        const file = req.file;
        const senderId = req.user._id;
        const conversation = req.conversation;
        const trimmedContent = typeof content === 'string' ? content.trim() : '';
        //Ép về kiểu mảng để dễ xử lý sau này
        const members = req.members.map((member) => ({ user: member.user._id, displayName: member.user.displayName, avatarUrl: member.user.avatarUrl }));

        if(!trimmedContent && !file){
            return res.status(400).json({ message: "Nội dung tin nhắn hoặc file không được để trống" });
        }

        let fileUrl = null;
        let mimeType = null;
        let messageType = type ?? 'text';

        if (file) {
            const uploadedFile = await uploadMessageFileFromBuffer(file.buffer);
            fileUrl = uploadedFile?.secure_url ?? null;
            mimeType = file.mimetype;
            messageType = resolveMessageTypeFromMime(file.mimetype);
        }

        const message = await Message.create({
            conversationId,
            senderId,
            content: trimmedContent || (file ? file.originalname : null),
            type: messageType,
            fileUrl,
            mimeType,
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