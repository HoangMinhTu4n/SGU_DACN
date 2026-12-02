import express from 'express';
import { addGroupMembers, createConversation, deleteConversationForMe, getConversations, getMessages, leaveGroup, markAsSeen } from '../controllers/conversationController.js';
import { checkFriendship, setAllowedFriendIds } from '../middlewares/friendMiddleware.js';

const router = express.Router();

router.post('/', checkFriendship, createConversation);
router.get('/', getConversations);
router.get('/:conversationId/messages', getMessages);
router.patch('/:conversationId/seen', markAsSeen);
router.patch('/:conversationId/members', setAllowedFriendIds, checkFriendship, addGroupMembers);
router.patch('/:conversationId/leave', leaveGroup);
router.patch('/:conversationId/delete', deleteConversationForMe);

export default router;
