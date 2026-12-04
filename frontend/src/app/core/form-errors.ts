import { FormGroup } from '@angular/forms';
import { ApiError } from './models';

/** Puts the server's field messages on the matching form controls. Returns true when at least one was applied. */
export function applyServerErrors(form: FormGroup, error: ApiError): boolean {
  let applied = false;
  for (const [field, message] of Object.entries(error.details ?? {})) {
    // The backend names list items like `links[0]`; Angular form paths use `links.0`.
    const control = form.get(field.replace(/\[(\d+)\]/g, '.$1'));
    if (control) {
      control.setErrors({ server: message });
      control.markAsTouched();
      applied = true;
    }
  }
  return applied;
}
