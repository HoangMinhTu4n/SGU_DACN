import express from 'express';
import { sendFriendRequest, acceptFriendRequest, rejectFriendRequest, cancelFriendRequest, getFriendsList, getFriendRequests, removeFriend, blockUser, unblockUser, getBlockedUsers } from '../controllers/friendController.js';

import { createRateLimiter } from '../utils/rateLimiter.js';
import { config } from '../config/index.js';

const router = express.Router();

// Đặt sau protectedRoute (app.js) → req.user có sẵn, rate limit theo userId.
const friendRequestLimiter = createRateLimiter({
    ...config.rateLimits.friendRequest,
    message: "Gửi lời mời quá nhanh, vui lòng thử lại sau",
});

// Gửi yêu cầu kết bạn
router.post('/requests', friendRequestLimiter, sendFriendRequest);

// Chấp nhận yêu cầu kết bạn
router.post('/requests/:requestId/accept', acceptFriendRequest);

// Từ chối yêu cầu kết bạn
router.post('/requests/:requestId/reject', rejectFriendRequest);
router.post('/requests/:requestId/cancel', cancelFriendRequest);

// Lấy danh sách bạn bè
router.get('/', getFriendsList);

// Hủy kết bạn
router.delete('/:friendId', removeFriend);

// Chặn / bỏ chặn
router.post('/:friendId/block', blockUser);
router.delete('/:friendId/block', unblockUser);

// Danh sách bị chặn
router.get('/blocks/list', getBlockedUsers);
    
// Lấy danh sách yêu cầu kết bạn
router.get('/requests', getFriendRequests);

export default router;