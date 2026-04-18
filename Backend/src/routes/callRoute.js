import express from "express";
import {
    startCall,
    joinCall,
    leaveCall,
    rejectCall,
    endCall,
    getCallHistory,
    getCallDetail,
} from "../controllers/callController.js";

const router = express.Router();

router.post("/start", startCall);
router.post("/:callId/join", joinCall);
router.post("/:callId/leave", leaveCall);
router.post("/:callId/reject", rejectCall);
router.post("/:callId/end", endCall);
router.get("/conversation/:conversationId", getCallHistory);
router.get("/:callId", getCallDetail);

export default router;
