import { Router } from 'express';
import {
  fetchSettings,
  saveSettings,
  fetchLogs,
  removeLogs,
  clearCountryCache,
} from '../controllers/adminController';
import { authenticateAdmin } from '../middleware/adminSession';

const router = Router();

router.use(authenticateAdmin);

router.get('/settings', fetchSettings);
router.put('/settings', saveSettings);

router.get('/logs', fetchLogs);
router.delete('/logs', removeLogs);

router.post('/cache/countries/clear', clearCountryCache);

export default router;
