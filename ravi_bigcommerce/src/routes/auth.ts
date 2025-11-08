import { Router } from 'express';
import { handleAuth, handleLoad, handleUninstall } from '../controllers/authController';

const router = Router();

router.get('/auth', handleAuth);
router.get('/load', handleLoad);
router.post('/load', handleLoad);
router.post('/uninstall', handleUninstall);

export default router;
