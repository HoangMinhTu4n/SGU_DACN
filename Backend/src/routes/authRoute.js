import express from 'express';
import { signUp, signIn, signOut, refreshToken } from '../controllers/authController.js';

const router = express.Router();

router.post('/sign-up', signUp);
router.post('/sign-in', signIn);
router.post('/sign-out', signOut);
router.post('/refresh', refreshToken);

export default router;