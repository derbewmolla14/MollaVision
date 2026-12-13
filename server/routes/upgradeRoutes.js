import express from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { adminMiddleware } from '../middleware/adminMiddleware.js';
import {
  listMyUpgradeRequests,
  listUpgradeRequests,
  submitUpgradeRequest,
  verifyUpgradeRequest,
} from '../controllers/upgradeController.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/mine', (req, res, next) => {
  if (req.user.role !== 'student') return res.status(403).json({ message: 'Student access required.' });
  return listMyUpgradeRequests(req, res, next);
});
router.post('/requests', (req, res, next) => {
  if (req.user.role !== 'student') return res.status(403).json({ message: 'Student access required.' });
  return submitUpgradeRequest(req, res, next);
});

router.use('/admin', adminMiddleware);
router.get('/admin/requests', listUpgradeRequests);
router.put('/admin/requests/:requestId/verify', verifyUpgradeRequest);

export default router;
