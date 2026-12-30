import { Router } from 'express';
import { submitContactMessageController } from '../controllers/contact.controller';

const router = Router();

/**
 * @route   POST /api/contact
 * @desc    Receives contact form submissions and sends an email notification
 * @access  Public
 */
router.post('/', submitContactMessageController);

export default router;
