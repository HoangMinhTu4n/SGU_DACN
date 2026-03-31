import express from 'express';
import { sendFriendRequest, acceptFriendRequest, rejectFriendRequest, getFriendsList, getFriendRequests } from '../controllers/friendController.js';

const router = express.Router();

// Gửi yêu cầu kết bạn
router.post('/requests', sendFriendRequest);

// Chấp nhận yêu cầu kết bạn
router.post('/requests/:requestId/accept', acceptFriendRequest);

// Từ chối yêu cầu kết bạn
router.post('/requests/:requestId/reject', rejectFriendRequest);

// Lấy danh sách bạn bè
router.get('/', getFriendsList);
    
// Lấy danh sách yêu cầu kết bạn
router.get('/requests', getFriendRequests);

export default router;