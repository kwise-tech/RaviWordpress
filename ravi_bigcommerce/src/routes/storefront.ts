import { Router } from 'express';
import {
  sendOtpHandler,
  resendOtpHandler,
  verifyOtpHandler,
  getCountriesHandler,
} from '../controllers/storefrontController';

const router = Router({ mergeParams: true });

router.post('/:storeHash/otp/send', sendOtpHandler);
router.post('/:storeHash/otp/resend', resendOtpHandler);
router.post('/:storeHash/otp/verify', verifyOtpHandler);
router.get('/:storeHash/countries', getCountriesHandler);

export default router;
