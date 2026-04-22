import express from 'express';
import { addGroupMembers, createConversation, deleteConversationForMe, getConversations, getMessages, leaveGroup, markAsSeen } from '../controllers/ConversationController.js';
import { checkFriendship } from '../middlewares/friendMiddleware.js';

const router = express.Router();

router.post('/', checkFriendship, createConversation);
router.get('/', getConversations);
router.get('/:conversationId/messages', getMessages);
router.patch('/:conversationId/seen', markAsSeen);
router.patch('/:conversationId/members', checkFriendship, addGroupMembers);
router.patch('/:conversationId/leave', leaveGroup);
router.patch('/:conversationId/delete', deleteConversationForMe);

export default router;
