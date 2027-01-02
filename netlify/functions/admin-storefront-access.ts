import { authenticateAdmin, currentAdmin, sessionCookie } from '../admin-auth';
import { databaseAccessStore } from '../storefront-access-database';
import { adminStorefrontAccessHandler } from '../storefront-access-handlers';

export default adminStorefrontAccessHandler(databaseAccessStore, {
  current: currentAdmin,
  login: authenticateAdmin,
  cookie: sessionCookie,
});
