import {
  adminConfigured,
  authenticateAdmin,
  currentAdmin,
  sessionCookie,
} from '../admin-auth';
import { databaseAccessStore } from '../storefront-access-database';
import { storefrontAccessHandler } from '../storefront-access-handlers';

export default storefrontAccessHandler(databaseAccessStore, {
  current: currentAdmin,
  async login(password, ip) {
    if (!adminConfigured()) throw new Error('admin_not_configured');
    return authenticateAdmin(password, ip);
  },
  cookie: sessionCookie,
});
