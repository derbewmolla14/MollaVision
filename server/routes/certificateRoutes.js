import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { adminMiddleware } from '../middleware/adminMiddleware.js';
import {
  getCertificateEligibilityForAdmin,
  getMyCertificateEligibility,
  updateCertificateRevocation,
} from '../controllers/certificateController.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/eligibility', getMyCertificateEligibility);
router.get('/admin/eligibility', adminMiddleware, getCertificateEligibilityForAdmin);
router.put('/admin/revocation', adminMiddleware, updateCertificateRevocation);

export default router;
