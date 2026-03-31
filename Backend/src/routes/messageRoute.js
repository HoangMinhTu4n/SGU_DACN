import express from 'express';
import { sendPrivateMessage, sendGroupMessage } from '../controllers/messageController.js';
import { checkFriendship, checkGroupMembership } from '../middlewares/friendMiddleware.js';

const router = express.Router();

router.post('/private', checkFriendship, sendPrivateMessage);
router.post('/group', checkGroupMembership, sendGroupMessage);

export default router;