import { HttpContextToken } from '@angular/common/http';

/** Set to true on a request whose errors the calling page shows itself. */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);
