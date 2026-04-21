import express from 'express';
import { sendPrivateMessage, sendGroupMessage, recallMessage } from '../controllers/messageController.js';
import { checkFriendship, checkGroupMembership } from '../middlewares/friendMiddleware.js';
import { uploadMessageFile } from '../middlewares/uploadMiddleware.js';

const router = express.Router();

router.post('/private', uploadMessageFile, checkFriendship, sendPrivateMessage);
router.post('/group', uploadMessageFile, checkGroupMembership, sendGroupMessage);
router.patch('/:messageId/recall', recallMessage);

export default router;